/**
 * The first-visit tours (owner request 2026-12-25): in each section a few small bubbles, one after the
 * other, say what each control does. A press anywhere goes to the next (scripts/tour-show.ts).
 * The words are in <language>.json beside this file, under the keys used here.
 */
import type words from "./ar.json";

export type Say = Exclude<keyof typeof words, "next" | "done" | "skip" | "again">;
/** What a bubble points at (a selector: its first visible match) and what it says. */
export type Step = readonly [on: string, say: Say];
export interface Tour {
  id: string;
  /** Path without the language. */
  path: RegExp;
  steps: readonly Step[];
  /** The tour is about what opens after a press on this, not about the page as it loads. */
  after?: string;
}

/** Said once on the whole site: these controls are the same in every section that has them. */
export const SHARED: readonly Say[] = ["find", "ayah"];

const FIND: Step = ["[data-list-filter]", "find"];
const AYAH: Step = [".ayah-bar", "ayah"];

export const TOURS: readonly Tour[] = [
  {
    id: "home",
    path: /^$/,
    steps: [
      ["[data-hero-play]", "home.listen"],
      [".hero-search", "home.search"],
      ["[data-tiles-root] .tiles", "home.sections"],
      [".tab-more > summary", "home.more"],
      ["[data-open-site-settings]", "home.settings"],
    ],
  },
  {
    id: "quran",
    path: /^\/quran$/,
    steps: [
      [".tabs", "quran.tabs"],
      [".order-switch", "quran.order"],
      ["#surah-filter", "quran.find"],
    ],
  },
  { id: "juz", path: /^\/quran\/juz$/, steps: [FIND, [".juz-list > li", "juz.open"]] },
  { id: "fahras", path: /^\/quran\/fahras$/, steps: [FIND, ["[data-fx-tools]", "fahras.sort"]] },
  {
    id: "reader",
    path: /^\/quran\/(\d+(\/\d+)?|(page|juz|hizb)\/\d+|sajdah)$/,
    steps: [
      [".rb-surah-btn", "reader.surah"],
      [".rb-tabs, .rb-views", "reader.view"],
      ["[data-open-settings]", "reader.settings"],
      [".tb-play", "reader.play"],
      ["[data-recitation-picker] > summary", "reader.reciter"],
      [".tb-meanings", "reader.tafsir"],
      AYAH,
    ],
  },
  {
    id: "reciters",
    path: /^\/reciters$/,
    steps: [
      ["#rq", "find"],
      ["#rw, #rw + .list-pick", "reciters.riwayah"],
      ["#rlist > li", "reciters.open"],
    ],
  },
  { id: "riwayah", path: /^\/reciters\/riwayah\//, steps: [FIND] },
  {
    id: "reciter",
    path: /^\/reciters\/\d+$/,
    steps: [
      [".rec-actions [data-play-recitation]", "reciter.play"],
      ["[data-set-recitation]", "reciter.choose"],
      [".rec-card summary", "reciter.surahs"],
    ],
  },
  {
    id: "radio",
    path: /^\/radio$/,
    steps: [
      [".station-hero", "radio.mix"],
      [".stations .station", "radio.station"],
    ],
  },
  {
    id: "khatma",
    path: /^\/khatma$/,
    steps: [
      [".kh-chips", "khatma.days"],
      ["[data-kh-setup] [data-start]", "khatma.start"],
    ],
  },
  {
    id: "topics",
    path: /^\/topics$/,
    steps: [FIND, [".t-jump", "topics.jump"], [".t-grid > li", "topics.open"]],
  },
  { id: "stories", path: /^\/stories$/, steps: [FIND, [".story-list > li", "stories.open"]] },
  { id: "verses", path: /^\/(topics|stories)\/|^\/duas$/, steps: [FIND, AYAH] },
  {
    id: "media",
    path: /^\/media$/,
    steps: [
      ['[data-pane="ayahs"] .st-field', "media.ayahs"],
      [".st-tabs", "media.tabs"],
      ["[data-preview]", "media.preview"],
      ["[data-video]", "media.save"],
    ],
  },
  {
    id: "hifz",
    path: /^\/hifz$/,
    steps: [
      ["[data-range] .hz-rk:not([hidden])", "hifz.range"],
      ["[data-identify]", "hifz.identify"],
      ['[data-tab="learn"]', "hifz.learn"],
      ['[data-tab="test"]', "hifz.test"],
      ['[data-tab="review"]', "hifz.review"],
      ['[data-tab="plan"]', "hifz.plan"],
      ['[data-pane="learn"] [data-player]', "hifz.play"],
    ],
  },
  {
    id: "hifz-test",
    path: /^\/hifz$/,
    after: '[data-tab="test"], [data-test-now]',
    steps: [
      ['[data-group="tmode"]', "recite.modes"],
      ['[data-group="engine"]', "recite.engine"],
      ["[data-start-test]", "recite.start"],
    ],
  },
  {
    id: "tajweed",
    path: /^\/tajweed$/,
    steps: [
      [".tl-lesson", "tajweed.lesson"],
      [".tl-cards", "tajweed.practise"],
    ],
  },
  {
    id: "tajweed-lesson",
    path: /^\/tajweed\/(?!practice$|check$|matn\/)/,
    steps: [["[data-tl-examples]", "tajweed.word"]],
  },
  {
    id: "tajweed-practice",
    path: /^\/tajweed\/practice$/,
    steps: [
      [".tl-bar > :has([data-pick])", "practice.pick"],
      ["[data-tl-practice] [data-q]", "practice.answer"],
    ],
  },
  {
    id: "tajweed-check",
    path: /^\/tajweed\/check$/,
    steps: [
      [".tc-pick > :first-child", "check.pick"],
      [".tc-pick [data-listen]", "check.listen"],
      ["[data-record]", "check.record"],
    ],
  },
  { id: "games", path: /^\/games$/, steps: [[".games > li", "games.open"]] },
  {
    id: "game",
    path: /^\/games\//,
    steps: [
      [".scope", "game.scope"],
      [".q-options", "game.answer"],
    ],
  },
  {
    id: "hadith",
    path: /^\/hadith$/,
    steps: [
      [".hb-col", "hadith.book"],
      ["[data-hadith] [data-view]", "hadith.topics"],
    ],
  },
  { id: "hadith-book", path: /^\/hadith\/[^/]+$/, steps: [["[data-hc-go]", "hadith.number"], FIND] },
  {
    id: "asmaa",
    path: /^\/asmaa$/,
    steps: [[".nm-tabs", "asmaa.tabs"], FIND, [".nm-mark", "asmaa.mark"]],
  },
  {
    id: "adhkar",
    path: /^\/adhkar$/,
    steps: [["[data-dhikr]", "adhkar.count"], FIND, ["[data-tasbih] [data-tap]", "adhkar.tasbih"]],
  },
  {
    id: "qibla",
    path: /^\/qibla$/,
    steps: [
      ["[data-qibla] [data-locate]", "qibla.place"],
      [".qb-dial", "qibla.turn"],
    ],
  },
  {
    id: "prayer",
    path: /^\/prayer$/,
    steps: [
      ["[data-prayer] [data-locate]", "prayer.place"],
      [".pr-settings > summary", "prayer.method"],
      ["[data-compass]", "prayer.compass"],
      FIND,
    ],
  },
  {
    id: "hijri",
    path: /^\/hijri$/,
    steps: [
      ["#hj-greg", "hijri.from"],
      [".hj-parts", "hijri.to"],
    ],
  },
  {
    id: "books",
    path: /^\/books$/,
    steps: [
      [".bk-find .input", "books.find"],
      [".bk-find .btn", "books.inside"],
      [".bk-subjects", "books.subjects"],
    ],
  },
  {
    id: "books-search",
    path: /^\/books\/search$/,
    steps: [
      ['[data-form] input[type="search"]', "books.words"],
      ["[name=in], [name=in] + .list-pick", "books.where"],
    ],
  },
  { id: "books-list", path: /^\/books\/(authors|subject\/.+)$/, steps: [FIND] },
  {
    id: "book",
    path: /^\/books\/(?!authors$|search$)[^/]+$/,
    steps: [
      [".bk-do [data-start]", "book.start"],
      ['.bk-do [data-show="contents"]', "book.contents"],
      ['.bk-do [data-show="search"]', "book.search"],
      [".bk-do [data-keep]", "book.keep"],
    ],
  },
  {
    id: "book-reading",
    path: /^\/books\/(?!authors$|search$)[^/]+$/,
    after: "[data-start], [data-resume], [data-go-on]",
    steps: [
      ['[data-top] [data-show="settings"]', "reading.look"],
      ["[data-bottom] [data-slider]", "reading.move"],
      [".bk-page [data-text] > *", "reading.paragraph"],
    ],
  },
  {
    id: "bookmarks",
    path: /^\/bookmarks$/,
    steps: [["[data-bm-empty], [data-bookmarks] > li", "bookmarks.here"]],
  },
  { id: "library", path: /^\/library$/, steps: [[".library section", "library.here"]] },
  {
    id: "search",
    path: /^\/search$/,
    steps: [
      ["#sq", "search.box"],
      [".search-form .exact", "search.exact"],
      [".search-also", "search.also"],
    ],
  },
  { id: "explore", path: /^\/explore$/, steps: [[".ex-topics", "explore.topic"]] },
  {
    id: "encyclopedia",
    path: /^\/encyclopedia$/,
    steps: [
      [".en-find", "encyclopedia.find"],
      [".en-section", "encyclopedia.topic"],
    ],
  },
  {
    id: "encyclopedia-tafsir",
    path: /^\/encyclopedia\/tafsir$/,
    steps: [
      [".en-find", "quran.find"],
      [".en-surah > summary", "encyclopedia.tafsir"],
    ],
  },
  { id: "guides", path: /^\/guides$/, steps: [[".guide-list > li", "guides.open"]] },
];

export const toursFor = (path: string): Tour[] => TOURS.filter((tour) => tour.path.test(path));
