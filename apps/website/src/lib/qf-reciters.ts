/**
 * Quran.com recitations (Quran Foundation "chapter reciters", Hafs) that come with word-by-word
 * timing, so the word being recited lights up on the reading page. They join the site's audio
 * catalogue with ids 900000 + the Quran Foundation id; the audio and timing are served through
 * our server (apps/api/src/qf-proxy.ts).
 */
export const QF_ID_BASE = 900_000;

export const QF_RECITERS: { qf: number; ar: string; en: string; styleAr: string; styleEn: string }[] = [
  { qf: 7, ar: "مشاري راشد العفاسي", en: "Mishari Rashid al-Afasy", styleAr: "مرتل", styleEn: "Murattal" },
  { qf: 6, ar: "محمود خليل الحصري", en: "Mahmoud Khalil Al-Husary", styleAr: "مرتل", styleEn: "Murattal" },
  { qf: 12, ar: "محمود خليل الحصري", en: "Mahmoud Khalil Al-Husary", styleAr: "معلم", styleEn: "Muallim" },
  { qf: 9, ar: "محمد صديق المنشاوي", en: "Mohamed Siddiq al-Minshawi", styleAr: "مرتل", styleEn: "Murattal" },
  { qf: 2, ar: "عبد الباسط عبد الصمد", en: "AbdulBaset AbdulSamad", styleAr: "مرتل", styleEn: "Murattal" },
  { qf: 1, ar: "عبد الباسط عبد الصمد", en: "AbdulBaset AbdulSamad", styleAr: "مجود", styleEn: "Mujawwad" },
  { qf: 3, ar: "عبد الرحمن السديس", en: "Abdur-Rahman as-Sudais", styleAr: "مرتل", styleEn: "Murattal" },
  { qf: 10, ar: "سعود الشريم", en: "Sa'ud ash-Shuraym", styleAr: "مرتل", styleEn: "Murattal" },
  { qf: 13, ar: "سعد الغامدي", en: "Sa'ad al-Ghamdi", styleAr: "مرتل", styleEn: "Murattal" },
  { qf: 4, ar: "أبو بكر الشاطري", en: "Abu Bakr al-Shatri", styleAr: "مرتل", styleEn: "Murattal" },
  { qf: 5, ar: "هاني الرفاعي", en: "Hani ar-Rifai", styleAr: "مرتل", styleEn: "Murattal" },
  { qf: 19, ar: "أحمد بن علي العجمي", en: "Ahmed ibn Ali al-Ajamy", styleAr: "مرتل", styleEn: "Murattal" },
  { qf: 159, ar: "ماهر المعيقلي", en: "Maher al-Muaiqly", styleAr: "مرتل", styleEn: "Murattal" },
  { qf: 174, ar: "ياسر الدوسري", en: "Yasser ad-Dussary", styleAr: "مرتل", styleEn: "Murattal" },
];
