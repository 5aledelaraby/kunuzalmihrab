/** Badges (الأوسمة) earned on the memorization page; each is worked out from the student's progress. */
export interface BadgeStats {
  memorized: number;
  surahsDone: number;
  juzDone: number;
  juz30: boolean;
  bestStreak: number;
  sessions: number;
  liveSessions: number;
  /** Sessions of at least five ayahs, all right. */
  perfect: number;
  /** A live session of at least ten ayahs, all right, without a peek. */
  noPeek: boolean;
  minutes: number;
  external: number;
  goalsDone: number;
}

export interface Badge {
  id: string;
  icon: string;
  ar: string;
  en: string;
  /** How to earn it. */
  dAr: string;
  dEn: string;
  test(s: BadgeStats): boolean;
}

const b = (
  id: string,
  icon: string,
  ar: string,
  en: string,
  dAr: string,
  dEn: string,
  test: (s: BadgeStats) => boolean,
): Badge => ({ id, icon, ar, en, dAr, dEn, test });

export const BADGES: Badge[] = [
  b(
    "first",
    "🌱",
    "أول آية",
    "First ayah",
    "احفظ أول آية",
    "Memorize your first ayah",
    (s) => s.memorized >= 1,
  ),
  b("a10", "📗", "عشر آيات", "Ten ayahs", "احفظ عشر آيات", "Memorize ten ayahs", (s) => s.memorized >= 10),
  b(
    "a50",
    "📘",
    "خمسون آية",
    "Fifty ayahs",
    "احفظ خمسين آية",
    "Memorize fifty ayahs",
    (s) => s.memorized >= 50,
  ),
  b(
    "a100",
    "📙",
    "مئة آية",
    "A hundred ayahs",
    "احفظ مئة آية",
    "Memorize a hundred ayahs",
    (s) => s.memorized >= 100,
  ),
  b(
    "a500",
    "🏅",
    "خمسمئة آية",
    "500 ayahs",
    "احفظ خمسمئة آية",
    "Memorize 500 ayahs",
    (s) => s.memorized >= 500,
  ),
  b(
    "a1000",
    "🏆",
    "ألف آية",
    "1,000 ayahs",
    "احفظ ألف آية",
    "Memorize 1,000 ayahs",
    (s) => s.memorized >= 1000,
  ),
  b(
    "surah1",
    "🕌",
    "سورة كاملة",
    "A whole surah",
    "احفظ سورة كاملة",
    "Memorize a whole surah",
    (s) => s.surahsDone >= 1,
  ),
  b(
    "surah10",
    "✨",
    "عشر سور",
    "Ten surahs",
    "احفظ عشر سور كاملة",
    "Memorize ten whole surahs",
    (s) => s.surahsDone >= 10,
  ),
  b(
    "juz30",
    "🌙",
    "جزء عمّ",
    "Juz Amma",
    "احفظ الجزء الثلاثين كاملًا",
    "Memorize the thirtieth juz",
    (s) => s.juz30,
  ),
  b(
    "juz1",
    "📖",
    "جزء كامل",
    "A whole juz",
    "احفظ جزءًا كاملًا",
    "Memorize a whole juz",
    (s) => s.juzDone >= 1,
  ),
  b("juz5", "📚", "خمسة أجزاء", "Five juz", "احفظ خمسة أجزاء", "Memorize five juz", (s) => s.juzDone >= 5),
  b(
    "streak3",
    "🔥",
    "ثلاثة أيام",
    "Three days",
    "احفظ أو راجع ثلاثة أيام متتالية",
    "Practise three days in a row",
    (s) => s.bestStreak >= 3,
  ),
  b(
    "streak7",
    "🔥",
    "أسبوع متواصل",
    "A full week",
    "سبعة أيام متتالية",
    "Seven days in a row",
    (s) => s.bestStreak >= 7,
  ),
  b(
    "streak30",
    "⭐",
    "شهر متواصل",
    "A full month",
    "ثلاثون يومًا متتالية",
    "Thirty days in a row",
    (s) => s.bestStreak >= 30,
  ),
  b(
    "live1",
    "🎙️",
    "أول تسميع مباشر",
    "First live recitation",
    "سمّع مقطعًا بالتسميع المباشر",
    "Recite a passage live",
    (s) => s.liveSessions >= 1,
  ),
  b(
    "perfect",
    "💯",
    "بلا خطأ",
    "Flawless",
    "سمّع خمس آيات أو أكثر بلا خطأ",
    "Recite five ayahs or more without a mistake",
    (s) => s.perfect >= 1,
  ),
  b(
    "perfect10",
    "🎖️",
    "عشر مرات بلا خطأ",
    "Ten flawless",
    "عشر جلسات بلا خطأ",
    "Ten flawless sessions",
    (s) => s.perfect >= 10,
  ),
  b(
    "nopeek",
    "🦅",
    "بلا لمحة",
    "No peeking",
    "عشر آيات مباشرةً بلا خطأ ولا لمحة",
    "Ten ayahs live, no mistake, no peek",
    (s) => s.noPeek,
  ),
  b(
    "hour",
    "⏱️",
    "ساعة تلاوة",
    "An hour of recitation",
    "سمّع ستين دقيقة في المجموع",
    "Recite for sixty minutes in all",
    (s) => s.minutes >= 60,
  ),
  b(
    "sessions50",
    "📅",
    "خمسون جلسة",
    "Fifty sessions",
    "خمسون جلسة تسميع",
    "Fifty recitation sessions",
    (s) => s.sessions >= 50,
  ),
  b(
    "teacher",
    "🤝",
    "تسميع خارجي",
    "Outside session",
    "سجّل تسميعًا خارج الموقع",
    "Log a recitation done elsewhere",
    (s) => s.external >= 1,
  ),
  b(
    "goal",
    "🎯",
    "هدف تحقّق",
    "Goal reached",
    "أتمّ حفظ هدف من أهدافك",
    "Finish one of your goals",
    (s) => s.goalsDone >= 1,
  ),
];

export const earnedBadges = (s: BadgeStats) => BADGES.filter((x) => x.test(s)).map((x) => x.id);
