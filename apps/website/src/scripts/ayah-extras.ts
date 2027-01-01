/**
 * More about an ayah, from Quran Foundation (through /qf/…):
 *  - «أسئلة وأجوبة»: published questions and answers (button only where there are any, with the count);
 *  - «أحاديث»: hadith that mention the ayah (button only where there are any, with the count);
 *  - «تدبّرات»: verified QuranReflect reflections in the page's language;
 *  - «القراءات»: the differences between the ten readers in the ayah (Qira'at matrix), each
 *    reading with the readers and transmitters who read it (button only where there are any).
 * Counts are read for the ayahs on the page, 30 at a time (the API's limit), in one request for the
 * four kinds, and only once the reader has moved on the page: programs that open every page without
 * reading it made most of these requests. Everything is shown as plain text.
 */
import { QCOM, htmlToBlocks, qget, renderBlocks } from "../lib/qcom";
import { hint } from "../lib/qid";
import { uiNumber } from "../lib/ui-text";
import { isArabic as ar, tr } from "./ayah-tools-text";

type Kind = "qa" | "hadith" | "reflect" | "qiraat";
/** The language of what the service sends: it has Arabic and English. */
const lang = () => (ar() ? "ar" : "en");
const LABEL: Record<Kind, () => string> = {
  qa: () => tr("أسئلة وأجوبة", "Q&A"),
  hadith: () => tr("أحاديث", "Hadith"),
  reflect: () => tr("تدبّرات", "Reflections"),
  qiraat: () => tr("القراءات", "Qira'at"),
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
  const name = LABEL[kind]();
  b.textContent = total ? `${name} (${uiNumber(total)})` : name;
  tools.append(b);
}

/** QuranReflect language ids (not the Content API's): Arabic 1, English 2. */
const reflectLang = () => (ar() ? 1 : 2);
const reflectQuery = (surah: number | string, from: number | string, to: number | string, limit: number) =>
  `/quran-reflect/v1/posts/feed?tab=popular&languages=${reflectLang()}&limit=${limit}&filter[verifiedOnly]=true` +
  `&filter[references][0][chapterId]=${surah}&filter[references][0][from]=${from}&filter[references][0][to]=${to}`;

/** Only reflections by verified QuranReflect authors are shown (the service's own verified filter
 * does not narrow the feed, so it is checked here too), in the page's language. */
const trusted = (p: Omit<Post, "body">) =>
  (p.verified === true || p.author?.verified === true) &&
  (p.languageId === undefined || p.languageId === reflectLang());

/** What GET /qf/ayah-counts answers (apps/api/src/qf-proxy.ts); a part that could not be read is null. */
interface Counts {
  answers: Record<string, { total: number }> | null;
  hadith: Record<string, number> | null;
  qiraat: Record<string, number> | null;
  reflections: { data?: Omit<Post, "body">[]; pages?: number } | null;
}
const asked = new Map<string, Promise<Counts>>();
function countsOf(surah: number, ayahs: number[]): Promise<Counts> {
  const path = `/ayah-counts?surah=${surah}&from=${ayahs[0]}&to=${ayahs[ayahs.length - 1]}&lang=${lang()}`;
  let p = asked.get(path);
  if (!p) {
    // With a part missing the answer is a 502 that still carries the others.
    p = fetch(`${QCOM}${path}`).then((r) => {
      if (!r.ok) asked.delete(path);
      return r.json() as Promise<Counts>;
    });
    p.catch(() => asked.delete(path));
    asked.set(path, p);
  }
  return p;
}

/**
 * The ayahs of a range that may have reflections, from one request for the whole range. The
 * service returns at most 10 posts a request: when the range has more than that, every ayah of the
 * range gets the button (opening it says so if an ayah has none).
 */
function reflectedAyahs(r: NonNullable<Counts["reflections"]>, surah: number, ayahs: number[]): Set<number> {
  if ((r.pages ?? 0) > 1) return new Set(ayahs);
  const found = new Set<number>();
  for (const p of (r.data ?? []).filter(trusted))
    for (const ref of p.references ?? [])
      if (ref.chapterId === surah)
        for (const a of ayahs) if (a >= ref.from && a <= (ref.to ?? ref.from)) found.add(a);
  return found;
}

async function loadChunk(surah: number, ayahs: number[]) {
  const c = await countsOf(surah, ayahs).catch(() => null);
  const [qa, hadith, qiraat] = [c?.answers ?? {}, c?.hadith ?? {}, c?.qiraat ?? {}];
  const reflect = reflectedAyahs(c?.reflections ?? {}, surah, ayahs);
  for (const a of ayahs) {
    const key = `${surah}:${a}`;
    if ((qa[key]?.total ?? 0) > 0) addButton(key, "qa", qa[key]!.total);
    if ((hadith[key] ?? 0) > 0) addButton(key, "hadith", hadith[key]);
    if ((qiraat[key] ?? 0) > 0) addButton(key, "qiraat", qiraat[key]);
    if (reflect.has(a)) addButton(key, "reflect");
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
  id?: number;
  authorId?: string;
  likesCount?: number;
  commentsCount?: number;
  body: string;
  verified?: boolean;
  languageId?: number;
  author?: { firstName?: string; lastName?: string; username?: string; verified?: boolean };
  references?: { chapterId: number; from: number; to?: number }[];
}

const note = (box: HTMLElement, text: string): void => {
  box.textContent = text;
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
      tr("لا يوجد اختلاف بين القراءات في هذه الآية.", "No differences between the readings in this ayah."),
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
        tag.textContent = tr("رواية حفص (المكتوبة في المصحف هنا)", "Hafs (the text shown here)");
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
  src.textContent = tr(
    "المصدر: Quran Foundation — القراءات العشر المتواترة",
    "Source: Quran Foundation — the ten readings",
  );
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
      return void note(box, tr("لا توجد أسئلة منشورة لهذه الآية.", "No published questions for this ayah."));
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
      return void note(box, tr("لا توجد أحاديث مرتبطة بهذه الآية.", "No hadith linked to this ayah."));
    box.replaceChildren();
    for (const h of list) {
      const text = h.hadith.find((x) => x.lang === lang()) ?? h.hadith[0];
      if (!text) continue;
      const item = document.createElement("div");
      item.className = "qa hadith-item";
      const head = document.createElement("p");
      head.className = "qa-by";
      const grade = text.grades?.[0]?.grade;
      head.textContent = `${h.name} — ${tr("رقم", "No.")} ${h.hadithNumber}${grade ? ` · ${grade}` : ""}`;
      const body = document.createElement("div");
      body.className = "qa-answer";
      body.dir = text.lang === "ar" ? "rtl" : "ltr";
      paragraphs(body, text.body);
      item.append(head, body);
      box.append(item);
    }
    return;
  }
  const r = await qget<{ data: Post[] }>(reflectQuery(surah!, ayah!, ayah!, 10));
  const posts = (r.data ?? []).filter(trusted).slice(0, 5);
  if (!posts.length)
    return void note(box, tr("لا توجد تدبّرات منشورة لهذه الآية بعد.", "No reflections on this ayah yet."));
  box.replaceChildren();
  for (const p of posts) {
    const item = document.createElement("div");
    item.className = "qa";
    const body = document.createElement("div");
    body.className = "qa-answer";
    body.dir = "auto";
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
    // Signed-in visitors can like, comment and follow (scripts/qr-actions.ts).
    if (hint()) void import("./qr-actions").then((m) => m.attach(item, p));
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
    note(box, tr("تعذّر التحميل الآن.", "Could not be loaded now."));
  }
}

document.addEventListener("click", (e) => {
  const btn = (e.target as Element | null)?.closest<HTMLButtonElement>("[data-extra]");
  if (btn) void toggle(btn);
});

/** True once the reader has touched, scrolled or pressed something in this visit. */
let moved = navigator.userActivation?.hasBeenActive ?? false;
if (!moved) {
  const signs = ["scroll", "pointerdown", "pointermove", "touchstart", "keydown", "focusin"] as const;
  const go = () => {
    for (const s of signs) removeEventListener(s, go);
    moved = true;
    counts();
  };
  for (const s of signs) addEventListener(s, go, { passive: true });
}
document.addEventListener("astro:page-load", () => {
  if (moved) counts();
});
