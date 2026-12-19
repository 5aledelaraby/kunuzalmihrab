/**
 * «Correct your recitation» (pages/[locale]/tajweed/check.astro): the reader picks an ayah, recites
 * it, and each word shows what to correct. Everything runs in the browser: the microphone at 16 kHz
 * (public/hifz-capture.js), the model (lib/tajweed-check/hear.ts) and the rule engine
 * (lib/tajweed-check/imam.ts) against the ayah's reference script (public/data/tajweed-ref).
 * The recording is not sent anywhere and is not kept.
 */
import { captureWorklet, micContext, openMic, releaseMic, running } from "../lib/mic-audio";
import { hear, load } from "../lib/tajweed-check/hear";
import {
  listen,
  recited,
  type AyahRefs,
  type Lang,
  type RefMeta,
  type WordResult,
} from "../lib/tajweed-check/imam";

const RATE = 16000;
const MAX_SECONDS = 90;

type Texts = Record<string, string>;
const refsCache = new Map<number, Promise<Record<string, AyahRefs>>>();
let metaP: Promise<RefMeta> | null = null;
const surahRefs = (s: number) => {
  if (!refsCache.has(s))
    refsCache.set(
      s,
      fetch(`/data/tajweed-ref/${s}.json`).then((r) => {
        if (!r.ok) throw new Error(`refs ${r.status}`);
        return r.json() as Promise<Record<string, AyahRefs>>;
      }),
    );
  return refsCache.get(s)!;
};
const meta = () => (metaP ??= fetch("/data/tajweed-ref/meta.json").then((r) => r.json() as Promise<RefMeta>));

/** Microphone → 16 kHz mono samples, through the memorization page's AudioWorklet (or a fallback). */
class Recorder {
  private stream: MediaStream | null = null;
  private parts: Float32Array[] = [];
  private length = 0;
  onLevel?: (seconds: number) => void;

  private nodes: AudioNode[] = [];

  async start() {
    const ctx = micContext();
    if (!ctx) throw new Error("no audio");
    const module = captureWorklet(ctx);
    this.stream = await openMic();
    const source = ctx.createMediaStreamSource(this.stream);
    const take = (b: Float32Array) => {
      this.parts.push(b);
      this.length += b.length;
      this.onLevel?.(this.length / RATE);
    };
    let node: AudioNode;
    if (await module) {
      const w = new AudioWorkletNode(ctx, "hifz-capture");
      w.port.onmessage = (e: MessageEvent<Float32Array>) => take(e.data);
      node = w;
    } else {
      const sp = ctx.createScriptProcessor(4096, 1, 1);
      const ratio = ctx.sampleRate / RATE;
      let acc = 0;
      let sum = 0;
      let count = 0;
      sp.onaudioprocess = (e) => {
        const ch = e.inputBuffer.getChannelData(0);
        const out: number[] = [];
        for (let i = 0; i < ch.length; i++) {
          sum += ch[i]!;
          count++;
          acc += 1;
          if (acc >= ratio) {
            acc -= ratio;
            out.push(sum / count);
            sum = 0;
            count = 0;
          }
        }
        take(Float32Array.from(out));
      };
      node = sp;
    }
    source.connect(node);
    // Into a stream that goes nowhere: never to the speakers.
    const sink = ctx.createMediaStreamDestination();
    node.connect(sink);
    this.nodes = [source, node, sink];
    await running(ctx);
  }

  async stop(): Promise<Float32Array> {
    releaseMic(this.stream, this.nodes);
    this.nodes = [];
    this.stream = null;
    const out = new Float32Array(this.length);
    let o = 0;
    for (const p of this.parts) {
      out.set(p, o);
      o += p.length;
    }
    this.parts = [];
    this.length = 0;
    return out;
  }
}

/** Silence at both ends cut off (it only slows the model down). */
function trim(x: Float32Array): Float32Array {
  const win = 320;
  let peak = 0;
  for (let i = 0; i < x.length; i++) peak = Math.max(peak, Math.abs(x[i]!));
  const thr = peak * 0.04;
  const loud = (s: number) => {
    let m = 0;
    for (let i = s; i < Math.min(x.length, s + win); i++) m = Math.max(m, Math.abs(x[i]!));
    return m > thr;
  };
  let a = 0;
  while (a < x.length && !loud(a)) a += win;
  let b = x.length;
  while (b > a && !loud(b - win)) b -= win;
  return x.subarray(Math.max(0, a - RATE * 0.2), Math.min(x.length, b + RATE * 0.3));
}

function init() {
  const root = document.querySelector<HTMLElement>("[data-tc]");
  if (!root) return;
  const T = JSON.parse(root.dataset.t ?? "{}") as Texts;
  const lang: Lang = T.lang === "ar" ? "ar" : "en";
  const surahs = JSON.parse(root.dataset.surahs ?? "[]") as { n: number; name: string; ayahs: number }[];
  const $ = <E extends HTMLElement>(s: string) => root.querySelector<E>(s)!;
  const surahSel = $<HTMLSelectElement>("[data-surah]");
  const ayahIn = $<HTMLInputElement>("[data-ayah]");
  const text = $("[data-text]");
  const status = $("[data-status]");
  const recBtn = $<HTMLButtonElement>("[data-record]");
  const recLabel = $("[data-record-label]");
  const result = $("[data-result]");
  const tempo: number[] = [];
  let rec: Recorder | null = null;
  let current: AyahRefs | null = null;
  const num = (n: number) => (lang === "ar" ? n.toLocaleString("ar-EG") : String(n));

  // ?s=18&a=10 opens at an ayah.
  const q = new URLSearchParams(location.search);
  if (q.get("s")) surahSel.value = q.get("s")!;
  if (q.get("a")) ayahIn.value = q.get("a")!;

  async function show() {
    const s = Number(surahSel.value);
    const max = surahs.find((x) => x.n === s)?.ayahs ?? 1;
    ayahIn.max = String(max);
    const a = Math.min(max, Math.max(1, Number(ayahIn.value) || 1));
    ayahIn.value = String(a);
    $<HTMLButtonElement>("[data-listen]").dataset.playAyah = `${s}:${a}`;
    result.hidden = true;
    status.textContent = "";
    text.textContent = "…";
    current = null;
    try {
      current = (await surahRefs(s))[String(a)] ?? null;
      text.textContent = current ? current.w.join(" ") : "";
    } catch {
      text.textContent = "";
      status.textContent = T.failed!;
    }
  }

  function render(words: WordResult[]) {
    const list = $("[data-words]");
    list.replaceChildren();
    const okCount = words.filter((w) => w.ok).length;
    $("[data-score]").textContent =
      okCount === words.length
        ? T.allGood!
        : T.score!.replace("{ok}", num(okCount)).replace("{all}", num(words.length));
    for (const w of words) {
      const li = document.createElement("li");
      const jali = w.notes.some((n) => n.severity === "jali");
      li.className = `tc-w ${w.ok ? "is-ok" : jali ? "is-jali" : "is-khafi"}`;
      const word = document.createElement("span");
      word.className = "tc-word";
      word.textContent = w.word;
      li.append(word);
      if (w.stop) {
        const st = document.createElement("span");
        st.className = "tc-stop";
        st.textContent = T.stopHere!;
        li.append(st);
      }
      if (w.notes.length) {
        const ul = document.createElement("ul");
        for (const n of w.notes) {
          const nl = document.createElement("li");
          nl.textContent = n.msg;
          nl.dataset.severity = n.severity;
          nl.title = n.severity === "jali" ? T.jali! : T.khafi!;
          ul.append(nl);
        }
        li.append(ul);
      }
      list.append(li);
    }
    result.hidden = false;
    result.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  async function check(audio: Float32Array) {
    if (!current) return;
    const cut = trim(audio);
    if (cut.length < RATE * 0.8) {
      status.textContent = T.short!;
      return;
    }
    recBtn.disabled = true;
    try {
      status.textContent = T.loading!;
      await load(
        (p) => (status.textContent = `${T.loading} ${num(Math.round(p * 100))}${lang === "ar" ? "٪" : "%"}`),
      );
      status.textContent = T.analysing!;
      await new Promise((r) => setTimeout(r, 30));
      const h = await hear(cut);
      const ref = recited(current, await meta(), h.text);
      const words = listen(ref, h.text, lang, {
        probs: h.probs,
        times: h.times,
        minProb: 0.3,
        minProbJali: 0.7,
        tempo,
      });
      status.textContent = "";
      render(words);
    } catch (e) {
      console.warn("[kunuz-al-mihrab] tajweed check", e);
      status.textContent = T.failed!;
      // ?debug=1 in the address: the technical reason under the message (to report a problem).
      if (new URLSearchParams(location.search).has("debug")) {
        const why = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
        status.textContent += ` [${why.slice(0, 200)} · ${(audio.length / RATE).toFixed(1)}s]`;
      }
    } finally {
      recBtn.disabled = false;
    }
  }

  let starting = false;
  recBtn.addEventListener("click", async () => {
    if (rec) {
      const r = rec;
      rec = null;
      recBtn.classList.remove("is-on");
      recLabel.textContent = T.record!;
      void check(await r.stop());
      return;
    }
    if (starting) return;
    result.hidden = true;
    // Start loading the model while the reader recites.
    void load().catch(() => undefined);
    const r = new Recorder();
    starting = true;
    try {
      await r.start();
    } catch {
      status.textContent = T.noMic!;
      return;
    } finally {
      starting = false;
    }
    rec = r;
    recBtn.classList.add("is-on");
    recLabel.textContent = T.stop!;
    status.textContent = T.recording!;
    r.onLevel = (sec) => {
      if (sec > MAX_SECONDS && rec === r) recBtn.click();
    };
  });
  $("[data-again]").addEventListener("click", () => {
    result.hidden = true;
    recBtn.focus();
  });
  $("[data-next]").addEventListener("click", () => {
    const s = Number(surahSel.value);
    const max = surahs.find((x) => x.n === s)?.ayahs ?? 1;
    if (Number(ayahIn.value) < max) ayahIn.value = String(Number(ayahIn.value) + 1);
    else if (s < 114) {
      surahSel.value = String(s + 1);
      ayahIn.value = "1";
    }
    void show();
  });
  surahSel.addEventListener("change", () => {
    ayahIn.value = "1";
    void show();
  });
  ayahIn.addEventListener("change", () => void show());
  void show();
}

document.addEventListener("astro:page-load", init);
