/**
 * The 99 names (الأسماء الحسنى) — the section's only content.
 *
 * The Arabic is the enumeration in at-Tirmidhi's narration, which this site already carries:
 * Jami' at-Tirmidhi 3507, book 48 (الدعوات), in data/hadith/collections.json. That narration opens
 * «هو الله الذي لا إله إلا هو الرحمن الرحيم …» and runs to «… الصبور»; الله is the first name in
 * its own wording, then the 98 that follow, which is the 99 the hadith itself counts. The
 * narration is graded gharib by at-Tirmidhi, and the Ibn Majah narration (3861, also in the data)
 * gives a different set in a different order: the names are taken from one narration, not merged.
 *
 * The Latin spelling and the English meaning of each name are MIHRAB's own: no source for them
 * exists in this repository, and the owner has not reviewed them yet.
 */
export interface Name {
  /** 1..99, the order of the narration (الله first). */
  n: number;
  /** The name as the narration writes it. */
  ar: string;
  /** Latin spelling, for a reader who does not read Arabic. */
  tr: string;
  /** What the name means, in English. */
  en: string;
}

const RAW: [string, string, string][] = [
  ["الله", "Allah", "God, the one who is worshipped"],
  ["الرحمن", "Ar-Rahman", "The Most Compassionate"],
  ["الرحيم", "Ar-Raheem", "The Most Merciful"],
  ["الملك", "Al-Malik", "The Sovereign"],
  ["القدوس", "Al-Quddus", "The Most Holy"],
  ["السلام", "As-Salam", "The Source of Peace"],
  ["المؤمن", "Al-Mu'min", "The Granter of Security"],
  ["المهيمن", "Al-Muhaymin", "The Guardian"],
  ["العزيز", "Al-Azeez", "The Almighty"],
  ["الجبار", "Al-Jabbar", "The Compeller"],
  ["المتكبر", "Al-Mutakabbir", "The Supreme in Greatness"],
  ["الخالق", "Al-Khaliq", "The Creator"],
  ["البارئ", "Al-Bari'", "The Originator"],
  ["المصور", "Al-Musawwir", "The Fashioner of Forms"],
  ["الغفار", "Al-Ghaffar", "The Ever-Forgiving"],
  ["القهار", "Al-Qahhar", "The All-Compelling"],
  ["الوهاب", "Al-Wahhab", "The Bestower"],
  ["الرزاق", "Ar-Razzaq", "The Provider"],
  ["الفتاح", "Al-Fattah", "The Opener"],
  ["العليم", "Al-Aleem", "The All-Knowing"],
  ["القابض", "Al-Qabid", "The Withholder"],
  ["الباسط", "Al-Basit", "The Expander"],
  ["الخافض", "Al-Khafid", "The Abaser"],
  ["الرافع", "Ar-Rafi'", "The Exalter"],
  ["المعز", "Al-Mu'izz", "The Giver of Honour"],
  ["المذل", "Al-Mudhill", "The Giver of Dishonour"],
  ["السميع", "As-Samee'", "The All-Hearing"],
  ["البصير", "Al-Baseer", "The All-Seeing"],
  ["الحكم", "Al-Hakam", "The Judge"],
  ["العدل", "Al-'Adl", "The Utterly Just"],
  ["اللطيف", "Al-Lateef", "The Subtle"],
  ["الخبير", "Al-Khabeer", "The All-Aware"],
  ["الحليم", "Al-Haleem", "The Forbearing"],
  ["العظيم", "Al-'Azeem", "The Magnificent"],
  ["الغفور", "Al-Ghafoor", "The All-Forgiving"],
  ["الشكور", "Ash-Shakoor", "The Most Appreciative"],
  ["العلي", "Al-'Alee", "The Most High"],
  ["الكبير", "Al-Kabeer", "The Most Great"],
  ["الحفيظ", "Al-Hafeez", "The Preserver"],
  ["المقيت", "Al-Muqeet", "The Sustainer"],
  ["الحسيب", "Al-Haseeb", "The Reckoner"],
  ["الجليل", "Al-Jaleel", "The Majestic"],
  ["الكريم", "Al-Kareem", "The Most Generous"],
  ["الرقيب", "Ar-Raqeeb", "The Watchful"],
  ["المجيب", "Al-Mujeeb", "The Responsive"],
  ["الواسع", "Al-Wasi'", "The All-Encompassing"],
  ["الحكيم", "Al-Hakeem", "The All-Wise"],
  ["الودود", "Al-Wadood", "The Most Loving"],
  ["المجيد", "Al-Majeed", "The Most Glorious"],
  ["الباعث", "Al-Ba'ith", "The Resurrector"],
  ["الشهيد", "Ash-Shaheed", "The Witness"],
  ["الحق", "Al-Haqq", "The Truth"],
  ["الوكيل", "Al-Wakeel", "The Trustee"],
  ["القوي", "Al-Qawiyy", "The Most Strong"],
  ["المتين", "Al-Mateen", "The Firm"],
  ["الولي", "Al-Waliyy", "The Protecting Friend"],
  ["الحميد", "Al-Hameed", "The Most Praiseworthy"],
  ["المحصي", "Al-Muhsee", "The Counter"],
  ["المبدئ", "Al-Mubdi'", "The Originator of Creation"],
  ["المعيد", "Al-Mu'eed", "The Restorer"],
  ["المحيي", "Al-Muhyee", "The Giver of Life"],
  ["المميت", "Al-Mumeet", "The Bringer of Death"],
  ["الحي", "Al-Hayy", "The Ever-Living"],
  ["القيوم", "Al-Qayyoom", "The Self-Subsisting"],
  ["الواجد", "Al-Wajid", "The Finder"],
  ["الماجد", "Al-Majid", "The Noble"],
  ["الواحد", "Al-Wahid", "The One"],
  ["الصمد", "As-Samad", "The Self-Sufficient"],
  ["القادر", "Al-Qadir", "The Capable"],
  ["المقتدر", "Al-Muqtadir", "The All-Determining"],
  ["المقدم", "Al-Muqaddim", "The Expediter"],
  ["المؤخر", "Al-Mu'akhkhir", "The Delayer"],
  ["الأول", "Al-Awwal", "The First"],
  ["الآخر", "Al-Akhir", "The Last"],
  ["الظاهر", "Az-Zahir", "The Manifest"],
  ["الباطن", "Al-Batin", "The Hidden"],
  ["الوالي", "Al-Walee", "The Governor"],
  ["المتعالي", "Al-Muta'alee", "The Most Exalted"],
  ["البر", "Al-Barr", "The Source of All Good"],
  ["التواب", "At-Tawwab", "The Ever-Pardoning"],
  ["المنتقم", "Al-Muntaqim", "The Avenger"],
  ["العفو", "Al-'Afuww", "The Pardoner"],
  ["الرءوف", "Ar-Ra'oof", "The Most Kind"],
  ["مالك الملك", "Malik ul-Mulk", "Master of All Dominion"],
  ["ذو الجلال والإكرام", "Dhul-Jalali wal-Ikram", "Lord of Majesty and Generosity"],
  ["المقسط", "Al-Muqsit", "The Equitable"],
  ["الجامع", "Al-Jami'", "The Gatherer"],
  ["الغني", "Al-Ghaniyy", "The Self-Sufficient"],
  ["المغني", "Al-Mughnee", "The Enricher"],
  ["المانع", "Al-Mani'", "The Preventer"],
  ["الضار", "Ad-Darr", "The Bringer of Harm"],
  ["النافع", "An-Nafi'", "The Bringer of Benefit"],
  ["النور", "An-Noor", "The Light"],
  ["الهادي", "Al-Hadee", "The Guide"],
  ["البديع", "Al-Badee'", "The Incomparable Originator"],
  ["الباقي", "Al-Baqee", "The Everlasting"],
  ["الوارث", "Al-Warith", "The Inheritor"],
  ["الرشيد", "Ar-Rasheed", "The Guide to the Right Path"],
  ["الصبور", "As-Saboor", "The Most Patient"],
];

export const NAMES: Name[] = RAW.map(([ar, tr, en], i) => ({ n: i + 1, ar, tr, en }));

/** The narration this list is taken from, for the page's own note. */
export const SOURCE = { collection: "tirmidhi", book: 48, hadith: "3507" } as const;
