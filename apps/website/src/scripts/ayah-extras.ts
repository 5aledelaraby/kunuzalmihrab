/**
 * More about an ayah, from Quran Foundation (through /qf/…):
 *  - «أسئلة وأجوبة»: published questions and answers (button only where there are any, with the count);
 *  - «أحاديث»: hadith that mention the ayah (button only where there are any, with the count);
 *  - «تدبّرات»: verified QuranReflect reflections in the page's language;
 *  - «القراءات»: the differences between the ten readers in the ayah (Qira'at matrix), each
 *    reading with the readers and transmitters who read it (button only where there are any).
 * Counts are read for the ayahs on the page, 30 at a time (the API's limit). Everything is shown as
 * plain text.
 */
import { htmlToBlocks, qget, renderBlocks } from "../lib/qcom";

type Kind = "qa" | "hadith" | "reflect" | "qiraat";
const ar = () => document.documentElement.lang === "ar";
const lang = () => (ar() ? "ar" : "en");
const n = (x: number) => x.toLocaleString(ar() ? "ar-EG" : "en");
const LABEL: Record<Kind, [string, string]> = {
  qa: ["أسئلة وأجوبة", "Q&A"],
  hadith: ["أحاديث", "Hadith"],
  reflect: ["تدبّرات", "Reflections"],
  qiraat: ["القراءات", "Qira'at"],
};

/** API text → paragraphs: HTML is reduced to text; plain text is split on its line breaks. */
function paragraphs(into: HTMLElement, body: string) {
  if (/<[a-z][^>]*>/i.test(body)) {
    renderBlocks(into, htmlToBlocks(body));
    return;
  }
  for (const line of body.split(/\n+/)) {
    const t = line.replace(/\*\*|__|^#+\s*/g, "").trim();
    if (!t || t === "\\") continue;
    const p = document.createElement("p");
    p.textContent = t;
    into.append(p);
  }
}

function ayahKeys(): { surah: number; ayahs: number[] }[] {
  const bySurah = new Map<number, number[]>();
  document.querySelectorAll<HTMLElement>(".ayah[id^='v']").forEach((el) => {
    const m = /^v(\d+)-(\d+)$/.exec(el.id);
    if (!m) return;
    const list = bySurah.get(Number(m[1])) ?? [];
    list.push(Number(m[2]));
    bySurah.set(Number(m[1]), list);
  });
  return [...bySurah].map(([surah, ayahs]) => ({ surah, ayahs: ayahs.sort((a, b) => a - b) }));
}

function addButton(key: string, kind: Kind, total?: number) {
  const [s, a] = key.split(":");
  const tools = document.querySelector<HTMLElement>(`#v${s}-${a} .ayah-tools`);
  if (!tools || tools.querySelector(`[data-extra="${kind}"]`)) return;
  const b = document.createElement("button");
  b.type = "button";
  b.className = `btn extra-btn extra-${kind}`;
  b.dataset.extra = kind;
  b.dataset.key = key;
  b.setAttribute("aria-expanded", "false");
  const name = LABEL[kind][ar() ? 0 : 1];
  b.textContent = total ? `${name} (${n(total)})` : name;
  tools.append(b);
}

/**
 * Reflections (QuranReflect) need a permission on the Quran Foundation account that is not granted
 * yet, so they stay off (asking would only fail). To turn them on once it is granted, set
 * REFLECT_ENABLED to true; the service is then asked once a day per browser.
 */
const REFLECT_ENABLED = false;
let reflectOk: Promise<boolean> | null = null;
const reflectAvailable = () =>
  (reflectOk ??= (() => {
    if (!REFLECT_ENABLED) return Promise.resolve(false);
    try {
      const saved = JSON.parse(localStorage.getItem("kunuz:v1:reflect") ?? "null") as {
        ok: boolean;
        at: number;
      } | null;
      if (saved && Date.now() - saved.at < 86_400_000) return Promise.resolve(saved.ok);
    } catch {
      // ask the service
    }
    return fetch("/qf/quran-reflect/v1/posts/feed?tab=popular&limit=1")
      .then((r) => r.ok)
      .catch(() => false)
      .then((ok) => {
        try {
          localStorage.setItem("kunuz:v1:reflect", JSON.stringify({ ok, at: Date.now() }));
        } catch {
          // fine
        }
        return ok;
      });
  })());

async function loadChunk(surah: number, ayahs: number[]) {
  const reflect = await reflectAvailable();
  const range = `from=${surah}:${ayahs[0]}&to=${surah}:${ayahs[ayahs.length - 1]}`;
  const [qa, hadith, qiraat] = await Promise.all([
    qget<Record<string, { total: number }>>(`/answers/count_within_range?${range}&language=${lang()}`).catch(
      () => ({}) as Record<string, { total: number }>,
    ),
    qget<Record<string, number>>(`/hadith_references/count_within_range?${range}`).catch(
      () => ({}) as Record<string, number>,
    ),
    qget<Record<string, number>>(`/qiraat/matrix/count_within_range?${range}`).catch(
      () => ({}) as Record<string, number>,
    ),
  ]);
  for (const a of ayahs) {
    const key = `${surah}:${a}`;
    if ((qa[key]?.total ?? 0) > 0) addButton(key, "qa", qa[key]!.total);
    if ((hadith[key] ?? 0) > 0) addButton(key, "hadith", hadith[key]);
    if ((qiraat[key] ?? 0) > 0) addButton(key, "qiraat", qiraat[key]);
    if (reflect) addButton(key, "reflect");
  }
}

let io: IntersectionObserver | null = null;

/** Counts are asked for 30 ayahs at a time, only as the reader comes near them (fewer requests). */
function counts() {
  io?.disconnect();
  const chunks = new Map<Element, { surah: number; ayahs: number[] }>();
  // The service counts a range of at most 30 ayahs: pages that show scattered ayahs (topics,
  // duas) are cut wherever the range from the first ayah of a part would pass 30.
  for (const { surah, ayahs } of ayahKeys()) {
    let part: number[] = [];
    const flush = () => {
      const first = part.length ? document.getElementById(`v${surah}-${part[0]}`) : null;
      if (first) chunks.set(first, { surah, ayahs: part });
      part = [];
    };
    for (const a of ayahs) {
      if (part.length && a - part[0]! >= 30) flush();
      part.push(a);
    }
    flush();
  }
  if (chunks.size === 0) return;
  io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        io?.unobserve(e.target);
        const c = chunks.get(e.target);
        if (c) void loadChunk(c.surah, c.ayahs);
      }
    },
    { rootMargin: "1500px 0px" },
  );
  chunks.forEach((_, el) => io?.observe(el));
}

interface Question {
  body: string;
  answers: { body: string; answeredBy?: string; status?: string }[];
}
interface HadithItem {
  name: string;
  hadithNumber: string;
  hadith: { lang: string; body: string; grades?: { graded_by?: string; grade?: string }[] }[];
}
interface Post {
  body: string;
  author?: { firstName?: string; lastName?: string; username?: string };
}

const note = (box: HTMLElement, ar_: string, en: string): void => {
  box.textContent = ar() ? ar_ : en;
};

type QName = { name?: string } | string | null | undefined;
interface QReading {
  text: string | null;
  text_uthmani?: string | null;
  translation?: string;
  explanation?: { text?: string } | null;
  explanations?: { text?: string }[];
  matrix: { readers: number[]; transmitters: number[] };
}
interface QJuncture {
  text?: string | null;
  readings: QReading[];
}
interface QMatrix {
  readers: { id: number; name: string; translated_name?: QName }[];
  transmitters: { id: number; name: string; reader_id: number; translated_name?: QName }[];
  junctures: QJuncture[];
}
/* Quran Foundation gives the names of the ten readers and their transmitters in Latin letters;
   the Arabic page shows their Arabic names (checked against the Latin name, by id). */
const AR_READERS: Record<number, [string, string]> = {
  1: ["ابن عامر", "ibn amir"],
  2: ["حمزة", "hamzah"],
  3: ["خلف العاشر", "khalaf"],
  4: ["الكسائي", "kisai"],
  5: ["عاصم", "asim"],
  6: ["أبو جعفر", "abu jafar"],
  7: ["نافع", "nafi"],
  8: ["ابن كثير", "ibn kathir"],
  9: ["أبو عمرو", "abu amr"],
  10: ["يعقوب", "yaqub"],
};
const AR_TRANSMITTERS: Record<number, [string, string]> = {
  1: ["حفص", "hafs"],
  2: ["شعبة", "shubah"],
  3: ["قالون", "qalun"],
  4: ["ورش", "warsh"],
  5: ["البزي", "bazzi"],
  6: ["قنبل", "qunbul"],
  7: ["الدوري", "duri"],
  8: ["السوسي", "susi"],
  9: ["هشام", "hisham"],
  10: ["ابن ذكوان", "dhakwan"],
  11: ["خلف", "khalaf"],
  12: ["خلاد", "khallad"],
  13: ["الدوري", "duri"],
  14: ["أبو الحارث", "harith"],
  15: ["ابن وردان", "wardan"],
  16: ["ابن جماز", "jammaz"],
  17: ["رويس", "ruwais"],
  18: ["روح", "rawh"],
  19: ["إسحاق", "ishaq"],
  20: ["إدريس", "idris"],
};
const latin = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[ʿʾ'’-]/g, "")
    .toLowerCase();
const nameOf = (
  x: { id: number; name: string; translated_name?: QName },
  table: Record<number, [string, string]>,
) => {
  const known = table[x.id];
  if (ar() && known && latin(x.name).replace(/\s+/g, " ").includes(known[1])) return known[0];
  const t = x.translated_name;
  return (typeof t === "string" ? t : t?.name) || x.name;
};
/** «أبو عمرو» after «عن» is «أبي عمرو». */
const afterAn = (name: string) => name.replace(/^أبو /, "أبي ");

/** The readings of one ayah: for each place that differs, who reads it how. */
async function fillQiraat(key: string, box: HTMLElement): Promise<void> {
  const r = await qget<QMatrix>(`/qiraat/matrix/by_verse/${key}?language=${lang()}&text_field=text_uthmani`);
  if (!r.junctures?.length)
    return void note(
      box,
      "لا يوجد اختلاف بين القراءات في هذه الآية.",
      "No differences between the readings in this ayah.",
    );
  const readerName = new Map(r.readers.map((x) => [x.id, nameOf(x, AR_READERS)]));
  const transmitter = new Map(r.transmitters.map((x) => [x.id, x]));
  box.replaceChildren();
  for (const j of r.junctures) {
    const item = document.createElement("div");
    item.className = "qa qiraat-item";
    if (j.text) {
      const head = document.createElement("p");
      head.className = "qiraat-word";
      head.lang = "ar";
      head.textContent = j.text;
      item.append(head);
    }
    const list = document.createElement("ul");
    list.className = "qiraat-readings";
    for (const rd of j.readings) {
      const li = document.createElement("li");
      const word = document.createElement("span");
      word.className = "qiraat-reading";
      word.lang = "ar";
      word.textContent = rd.text_uthmani || rd.text || "";
      const who = document.createElement("span");
      who.className = "qiraat-who";
      // Whole readers first, then single transmitters of the other readers («ورش عن نافع»).
      const whole = rd.matrix.readers.map((id) => readerName.get(id)).filter(Boolean);
      const single = rd.matrix.transmitters
        .map((id) => transmitter.get(id))
        .filter((t) => t && !rd.matrix.readers.includes(t.reader_id))
        .map((t) => {
          const by = readerName.get(t!.reader_id) ?? "";
          const name = nameOf(t!, AR_TRANSMITTERS);
          return by ? (ar() ? `${name} عن ${afterAn(by)}` : `${name} (${by})`) : name;
        });
      who.textContent = [...whole, ...single].join(ar() ? "، " : ", ");
      li.append(word, who);
      // The reading printed in this site's mushaf (Hafs from Asim).
      const hafs =
        rd.matrix.readers.includes(5) || rd.matrix.transmitters.includes(1)
          ? (r.readers.find((x) => x.id === 5)?.name ?? "")
          : "";
      if (latin(hafs).includes("asim")) {
        const tag = document.createElement("span");
        tag.className = "qiraat-hafs";
        tag.textContent = ar() ? "رواية حفص (المكتوبة في المصحف هنا)" : "Hafs (the text shown here)";
        li.append(tag);
      }
      const notes = (rd.explanations?.length ? rd.explanations : rd.explanation ? [rd.explanation] : [])
        .map((e) => e.text?.trim())
        .filter(Boolean);
      if (!notes.length && !ar() && rd.translation) notes.push(rd.translation);
      for (const text of notes) {
        const p = document.createElement("p");
        p.className = "qiraat-note";
        p.dir = "auto";
        p.textContent = text!;
        li.append(p);
      }
      list.append(li);
    }
    item.append(list);
    box.append(item);
  }
  const src = document.createElement("p");
  src.className = "qa-by";
  src.textContent = ar()
    ? "المصدر: Quran Foundation — القراءات العشر المتواترة"
    : "Source: Quran Foundation — the ten readings";
  box.append(src);
}

async function fill(kind: Kind, key: string, box: HTMLElement): Promise<void> {
  const [surah, ayah] = key.split(":");
  if (kind === "qiraat") return fillQiraat(key, box);
  if (kind === "qa") {
    const r = await qget<{ questions: Question[] }>(
      `/answers/by_ayah/${key}?language=${lang()}&page=1&pageSize=10`,
    );
    const qs = (r.questions ?? []).filter((q) => q.answers?.some((x) => x.status !== "Draft"));
    if (!qs.length)
      return void note(box, "لا توجد أسئلة منشورة لهذه الآية.", "No published questions for this ayah.");
    box.replaceChildren();
    for (const q of qs) {
      const item = document.createElement("details");
      item.className = "qa";
      const sum = document.createElement("summary");
      sum.textContent = q.body;
      item.append(sum);
      for (const a of q.answers.filter((x) => x.status !== "Draft")) {
        const body = document.createElement("div");
        body.className = "qa-answer";
        paragraphs(body, a.body);
        if (a.answeredBy && !/^admin$/i.test(a.answeredBy)) {
          const by = document.createElement("p");
          by.className = "qa-by";
          by.textContent = `— ${a.answeredBy}`;
          body.append(by);
        }
        item.append(body);
      }
      box.append(item);
    }
    return;
  }
  if (kind === "hadith") {
    const r = await qget<{ hadiths: HadithItem[] }>(
      `/hadith_references/by_ayah/${key}/hadiths?language=${lang()}&limit=6`,
    );
    const list = r.hadiths ?? [];
    if (!list.length)
      return void note(box, "لا توجد أحاديث مرتبطة بهذه الآية.", "No hadith linked to this ayah.");
    box.replaceChildren();
    for (const h of list) {
      const text = h.hadith.find((x) => x.lang === lang()) ?? h.hadith[0];
      if (!text) continue;
      const item = document.createElement("div");
      item.className = "qa hadith-item";
      const head = document.createElement("p");
      head.className = "qa-by";
      const grade = text.grades?.[0]?.grade;
      head.textContent = `${h.name} — ${ar() ? "رقم" : "No."} ${h.hadithNumber}${grade ? ` · ${grade}` : ""}`;
      const body = document.createElement("div");
      body.className = "qa-answer";
      body.dir = text.lang === "ar" ? "rtl" : "ltr";
      paragraphs(body, text.body);
      item.append(head, body);
      box.append(item);
    }
    return;
  }
  const r = await qget<{ data: Post[] }>(
    `/quran-reflect/v1/posts/feed?tab=popular&languages=${ar() ? 1 : 2}&limit=5&filter[verifiedOnly]=true` +
      `&filter[references][0][chapterId]=${surah}&filter[references][0][from]=${ayah}&filter[references][0][to]=${ayah}`,
  );
  const posts = r.data ?? [];
  if (!posts.length)
    return void note(box, "لا توجد تدبّرات منشورة لهذه الآية بعد.", "No reflections on this ayah yet.");
  box.replaceChildren();
  for (const p of posts) {
    const item = document.createElement("div");
    item.className = "qa";
    const body = document.createElement("div");
    body.className = "qa-answer";
    paragraphs(body, p.body);
    const who = [p.author?.firstName, p.author?.lastName].filter(Boolean).join(" ");
    if (who) {
      const by = document.createElement("p");
      by.className = "qa-by";
      by.textContent = `— ${who}`;
      body.append(by);
    }
    item.append(body);
    box.append(item);
  }
}

async function toggle(btn: HTMLButtonElement) {
  const kind = btn.dataset.extra as Kind;
  const key = btn.dataset.key ?? "";
  const ayah = btn.closest<HTMLElement>(".ayah");
  if (!ayah) return;
  const shown = ayah.querySelector<HTMLElement>(`.extra-box[data-kind="${kind}"]`);
  if (shown) {
    shown.remove();
    btn.setAttribute("aria-expanded", "false");
    return;
  }
  const box = document.createElement("div");
  box.className = "extra-box tafsir";
  box.dataset.kind = kind;
  box.textContent = "…";
  ayah.append(box);
  btn.setAttribute("aria-expanded", "true");
  try {
    await fill(kind, key, box);
  } catch {
    note(box, "تعذّر التحميل الآن.", "Could not be loaded now.");
  }
}

document.addEventListener("click", (e) => {
  const btn = (e.target as Element | null)?.closest<HTMLButtonElement>("[data-extra]");
  if (btn) void toggle(btn);
});
document.addEventListener("astro:page-load", counts);
