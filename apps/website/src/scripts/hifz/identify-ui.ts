/**
 * «اعرف الآية بصوتك» in the passage card: record a few seconds of recitation, turn it into text,
 * find the ayah (identify.ts), then memorize from there or open it.
 */
import { toWords } from "./align";
import { identify } from "./identify";
import { button, quietSite, type Ctx } from "./ui";
import { Recorder, ReciteError, prepare, transcribe, voiceSupported } from "./voice";
import { tx } from "./tx";

const MAX = 20;

export function initIdentify(c: Ctx) {
  const { ar, T } = c;
  const btn = c.$<HTMLButtonElement>("[data-identify]");
  const lab = c.$("[data-identify-label]");
  const status = c.$("[data-identify-status]");
  const out = c.$("[data-identify-out]");
  if (!voiceSupported()) {
    c.$("[data-identify-box]").hidden = true;
    return { cancel: () => undefined };
  }
  const rec = new Recorder();
  let timer = 0;
  const keyAt = (index: number) => {
    let i = index;
    for (const s of c.D.surahs) {
      if (i < s.count) return `${s.n}:${i + 1}`;
      i -= s.count;
    }
    return "1:1";
  };
  const reset = () => {
    clearInterval(timer);
    btn.setAttribute("aria-pressed", "false");
    lab.textContent = T.identify ?? "";
  };
  async function stopAndFind() {
    reset();
    btn.disabled = true;
    status.textContent = ar ? "جارٍ البحث عن الآية…" : tx("Looking for the ayah…");
    try {
      const blob = await rec.stop();
      const { text } = await transcribe(await prepare(blob));
      const found = await identify(toWords(text));
      if (!found.length) {
        status.textContent = `${T.identifyNone}${text ? ` (${T.heard}: «${text}»)` : ""}`;
        return;
      }
      status.textContent = `${T.heard}: «${text}»`;
      out.replaceChildren(
        ...(await Promise.all(
          found.map(async (f) => {
            const key = keyAt(f.index);
            const [s, a] = c.split(key);
            const li = c.el("li");
            const head = c.el(
              "strong",
              "",
              ar
                ? `سورة ${c.surahName(s)} — الآية ${c.num(a)}`
                : tx("Surah {0} — ayah {1}", c.surahName(s), a),
            );
            const words = await c.wordsOf(key);
            const snip = c.el(
              "span",
              "hz-ayah-snip",
              words.slice(0, 16).join(" ") + (words.length > 16 ? " …" : ""),
            );
            snip.lang = "ar";
            snip.dir = "rtl";
            const actions = c.el("div", "hz-actions");
            actions.append(
              button(`📖 ${T.chooseThis}`, "btn btn-primary hz-play-mini", () => {
                c.applyRange({ kind: "ayahs", s, from: a, to: Math.min(c.countOf(s), a + 4), p: 1 });
                c.setOverride(null);
                out.replaceChildren();
                status.textContent = "";
                c.showTab("learn");
              }),
            );
            const link = c.el("a", "btn hz-play-mini", T.openAyah);
            link.href = `/ar/quran/${s}/${a}`;
            actions.append(link);
            li.append(head, snip, actions);
            return li;
          }),
        )),
      );
    } catch (e) {
      const code = e instanceof ReciteError ? e.code : (e as { name?: string })?.name;
      status.textContent =
        code === "silent"
          ? ar
            ? "لم نسمع صوتًا واضحًا؛ اقترب من الميكروفون."
            : tx("We could not hear you clearly; move closer to the microphone.")
          : code === "unavailable"
            ? ar
              ? "التعرّف بالصوت غير متاح الآن."
              : tx("Voice identification is unavailable now.")
            : ar
              ? "تعذّر البحث الآن، جرّب بعد قليل."
              : tx("Could not search now; try again shortly.");
    } finally {
      btn.disabled = false;
    }
  }
  btn.onclick = async () => {
    if (rec.active) {
      await stopAndFind();
      return;
    }
    c.stopAudio();
    quietSite();
    out.replaceChildren();
    try {
      await rec.start();
    } catch (e) {
      const name = (e as { name?: string })?.name;
      status.textContent =
        name === "NotAllowedError" || name === "SecurityError"
          ? ar
            ? "اسمح للموقع باستخدام الميكروفون من إعدادات المتصفح."
            : tx("Allow this site to use the microphone in your browser settings.")
          : ar
            ? "تعذّر بدء التسجيل."
            : tx("Recording could not start.");
      return;
    }
    btn.setAttribute("aria-pressed", "true");
    lab.textContent = T.identifyStop ?? "";
    status.textContent = T.identifyHelp ?? "";
    timer = window.setInterval(() => {
      if (rec.active && (Date.now() - rec.started) / 1000 >= MAX) void stopAndFind();
    }, 500);
  };
  const cancel = () => {
    reset();
    rec.cancel();
  };
  document.addEventListener("astro:before-swap", cancel, { once: true });
  return { cancel };
}
