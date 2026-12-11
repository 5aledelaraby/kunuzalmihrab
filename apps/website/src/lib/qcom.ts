/**
 * Quran Foundation Content API v4, read through our own server (/qf, apps/api/src/qf-proxy.ts),
 * for the reading extras modelled on quran.com: more translations, word-by-word, tajweed colours,
 * tafsirs and surah information. Everything from the API is rebuilt as plain text or a small
 * allowlist of elements; API HTML is never inserted as-is.
 */
/** Our server's route to the Quran Foundation Content API (apps/api/src/qf-proxy.ts). */
export const QCOM = "/qf";
export const WBW_AUDIO = "https://audio.qurancdn.com/";

export interface QWord {
  position: number;
  char_type_name: string;
  text_uthmani: string;
  audio_url: string | null;
  translation?: { text: string };
  transliteration?: { text: string | null };
}
export interface QVerse {
  verse_key: string;
  text_uthmani_tajweed?: string;
  words?: QWord[];
  translations?: { resource_id: number; text: string }[];
}
export interface QTranslation {
  id: number;
  name: string;
  author_name: string;
  language_name: string;
}

const cache = new Map<string, Promise<unknown>>();
export function qget<T>(path: string): Promise<T> {
  let p = cache.get(path) as Promise<T> | undefined;
  if (!p) {
    p = fetch(`${QCOM}${path}`).then((r) =>
      r.ok ? (r.json() as Promise<T>) : Promise.reject(new Error(`quran content ${r.status}`)),
    );
    p.catch(() => cache.delete(path));
    cache.set(path, p);
  }
  return p;
}

/** Every verse of a surah with the requested extras (paged 50 at a time). */
export async function surahVerses(
  surah: number,
  opts: { translations?: number[]; words?: boolean; tajweed?: boolean; wordLang?: string },
): Promise<QVerse[]> {
  const params = new URLSearchParams({ per_page: "50" });
  if (opts.translations?.length) params.set("translations", opts.translations.join(","));
  if (opts.words) {
    params.set("words", "true");
    params.set("word_fields", "text_uthmani");
    params.set("language", opts.wordLang ?? "en");
  }
  if (opts.tajweed) params.set("fields", "text_uthmani_tajweed");
  const out: QVerse[] = [];
  for (let page = 1; page < 20; page++) {
    params.set("page", String(page));
    const r = await qget<{ verses: QVerse[]; pagination: { next_page: number | null } }>(
      `/verses/by_chapter/${surah}?${params}`,
    );
    out.push(...r.verses);
    if (!r.pagination.next_page) break;
  }
  return out;
}

/** Plain text from API HTML: one entry per paragraph or heading, tags and links dropped. */
export function htmlToBlocks(html: string): { heading: boolean; text: string }[] {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const blocks: { heading: boolean; text: string }[] = [];
  const walk = (node: Element) => {
    for (const child of Array.from(node.children)) {
      const tag = child.tagName.toLowerCase();
      if (/^h[1-6]$/.test(tag)) blocks.push({ heading: true, text: child.textContent?.trim() ?? "" });
      else if (["p", "li", "blockquote"].includes(tag))
        blocks.push({ heading: false, text: child.textContent?.trim() ?? "" });
      else if (["div", "section", "ul", "ol"].includes(tag)) walk(child);
      else blocks.push({ heading: false, text: child.textContent?.trim() ?? "" });
    }
  };
  walk(doc.body);
  if (blocks.length === 0) blocks.push({ heading: false, text: doc.body.textContent?.trim() ?? "" });
  return blocks.filter((b) => b.text);
}

/** Render blocks into a container as text only. */
export function renderBlocks(into: HTMLElement, blocks: { heading: boolean; text: string }[]) {
  into.replaceChildren(
    ...blocks.map((b) => {
      const el = document.createElement(b.heading ? "h3" : "p");
      el.textContent = b.text;
      return el;
    }),
  );
}

const TAJWEED_CLASSES = new Set([
  "ham_wasl",
  "laam_shamsiyah",
  "madda_normal",
  "madda_permissible",
  "madda_necessary",
  "madda_obligatory",
  "qalaqah",
  "ikhfa_shafawi",
  "ikhfa",
  // Quran Foundation's spelling of the two classes above.
  "ikhafa_shafawi",
  "ikhafa",
  "idgham_shafawi",
  "iqlab",
  "idgham_ghunnah",
  "idgham_wo_ghunnah",
  "idgham_mutajanisayn",
  "idgham_mutaqaribayn",
  "ghunnah",
  "slnt",
]);

/** Tajweed text rebuilt with only <span class="tj-…"> around coloured letters; verse numbers dropped. */
export function tajweedNodes(html: string): Node[] {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const out: Node[] = [];
  for (const n of Array.from(doc.body.childNodes)) {
    if (n.nodeType === Node.TEXT_NODE) out.push(document.createTextNode(n.textContent ?? ""));
    else if (n instanceof Element) {
      const cls = n.getAttribute("class") ?? "";
      if (n.tagName.toLowerCase() === "span" && cls === "end") continue;
      const span = document.createElement("span");
      if (TAJWEED_CLASSES.has(cls)) span.className = `tj-${cls}`;
      span.textContent = n.textContent ?? "";
      out.push(span);
    }
  }
  return out;
}
