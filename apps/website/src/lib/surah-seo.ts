import type { Locale } from "@mihrab/i18n";

interface SurahSeoInput {
  name: string;
  verses: string;
  place: string;
  firstPage: string;
  lastPage: string;
}

interface SurahSeoCopy {
  title: (name: string) => string;
  description: (input: SurahSeoInput) => string;
}

/**
 * Search snippets for the 19 published locales. These describe only what the page
 * actually offers: the Arabic Quran text, surah details and recitation. They do not
 * promise a translated Quran or tafsir in a language unless that page provides one.
 */
const COPY: Partial<Record<Locale, SurahSeoCopy>> = {
  fr: {
    title: (n) => `Sourate ${n} : lire le Coran en arabe et écouter`,
    description: (x) =>
      `Lisez la sourate ${x.name} en entier en arabe : ${x.verses} versets, révélée à ${x.place}, pages ${x.firstPage} à ${x.lastPage}. Écoutez sa récitation et suivez les versets.`,
  },
  es: {
    title: (n) => `Sura ${n}: leer el Corán en árabe y escuchar`,
    description: (x) =>
      `Lee completa en árabe la sura ${x.name}: ${x.verses} aleyas, revelada en ${x.place}, páginas ${x.firstPage}–${x.lastPage}. Escucha la recitación y sigue cada aleya.`,
  },
  id: {
    title: (n) => `Surah ${n}: baca Al-Qur'an Arab dan dengarkan`,
    description: (x) =>
      `Baca Surah ${x.name} lengkap dalam bahasa Arab: ${x.verses} ayat, diturunkan di ${x.place}, halaman ${x.firstPage}–${x.lastPage}. Dengarkan lantunannya dan ikuti ayat demi ayat.`,
  },
  tr: {
    title: (n) => `Sure ${n}: Kur'an'ı Arapça oku ve dinle`,
    description: (x) =>
      `${x.name} suresini Arapça tam metniyle okuyun: ${x.verses} ayet, ${x.place} döneminde indirilmiştir, sayfalar ${x.firstPage}–${x.lastPage}. Tilaveti dinleyin ve ayetleri takip edin.`,
  },
  ur: {
    title: (n) => `سورۃ ${n}: قرآن پڑھیں اور تلاوت سنیں`,
    description: (x) =>
      `سورۃ ${x.name} مکمل عربی متن کے ساتھ پڑھیں۔ اس میں ${x.verses} آیات ہیں، مقامِ نزول ${x.place}، صفحات ${x.firstPage} تا ${x.lastPage}۔ تلاوت سنیں اور آیات کے ساتھ پڑھیں۔`,
  },
  bn: {
    title: (n) => `সূরা ${n}: আরবি কুরআন পড়ুন ও তিলাওয়াত শুনুন`,
    description: (x) =>
      `সূরা ${x.name} সম্পূর্ণ আরবি পাঠে পড়ুন: ${x.verses}টি আয়াত, নাজিল হয়েছে ${x.place}-এ, পৃষ্ঠা ${x.firstPage}–${x.lastPage}। তিলাওয়াত শুনুন এবং আয়াত অনুসরণ করুন।`,
  },
  fa: {
    title: (n) => `سوره ${n}: خواندن قرآن به عربی و شنیدن تلاوت`,
    description: (x) =>
      `سوره ${x.name} را با متن کامل عربی بخوانید: ${x.verses} آیه، نازل‌شده در ${x.place}، صفحات ${x.firstPage} تا ${x.lastPage}. تلاوت را بشنوید و آیات را دنبال کنید.`,
  },
  ms: {
    title: (n) => `Surah ${n}: baca al-Quran Arab dan dengar bacaan`,
    description: (x) =>
      `Baca Surah ${x.name} sepenuhnya dalam teks Arab: ${x.verses} ayat, diturunkan di ${x.place}, halaman ${x.firstPage}–${x.lastPage}. Dengar bacaan dan ikuti setiap ayat.`,
  },
  ru: {
    title: (n) => `Сура ${n}: читать Коран на арабском и слушать`,
    description: (x) =>
      `Читайте суру «${x.name}» полностью на арабском языке: ${x.verses} аятов, ниспослана в ${x.place}, страницы ${x.firstPage}–${x.lastPage}. Слушайте чтение и следите за аятами.`,
  },
  zh: {
    title: (n) => `第${n}章：阅读阿拉伯语《古兰经》并聆听诵读`,
    description: (x) =>
      `阅读《${x.name}》完整阿拉伯语经文：共${x.verses}节，降示于${x.place}，位于第${x.firstPage}至${x.lastPage}页。聆听诵读并逐节跟读。`,
  },
  pt: {
    title: (n) => `Surata ${n}: leia o Alcorão em árabe e ouça`,
    description: (x) =>
      `Leia a surata ${x.name} completa em árabe: ${x.verses} versículos, revelada em ${x.place}, páginas ${x.firstPage}–${x.lastPage}. Ouça a recitação e acompanhe cada versículo.`,
  },
  it: {
    title: (n) => `Sura ${n}: leggi il Corano in arabo e ascolta`,
    description: (x) =>
      `Leggi per intero in arabo la sura ${x.name}: ${x.verses} versetti, rivelata a ${x.place}, pagine ${x.firstPage}–${x.lastPage}. Ascolta la recitazione e segui i versetti.`,
  },
  nl: {
    title: (n) => `Soera ${n}: lees de Koran in het Arabisch en luister`,
    description: (x) =>
      `Lees soera ${x.name} volledig in het Arabisch: ${x.verses} verzen, geopenbaard in ${x.place}, pagina's ${x.firstPage}–${x.lastPage}. Luister naar de recitatie en volg de verzen.`,
  },
  sq: {
    title: (n) => `Sureja ${n}: lexo Kuranin në arabisht dhe dëgjo`,
    description: (x) =>
      `Lexoni të plotë suren ${x.name} në arabisht: ${x.verses} ajete, e shpallur në ${x.place}, faqet ${x.firstPage}–${x.lastPage}. Dëgjoni recitimin dhe ndiqni ajetet.`,
  },
  th: {
    title: (n) => `ซูเราะห์ ${n}: อ่านอัลกุรอานภาษาอาหรับและฟังเสียงอ่าน`,
    description: (x) =>
      `อ่านซูเราะห์ ${x.name} ฉบับภาษาอาหรับครบถ้วน มี ${x.verses} อายะฮ์ ประทานที่${x.place} หน้า ${x.firstPage}–${x.lastPage} พร้อมฟังเสียงอ่านและติดตามทีละอายะฮ์`,
  },
  sw: {
    title: (n) => `Surah ${n}: soma Qurani kwa Kiarabu na usikilize`,
    description: (x) =>
      `Soma Surah ${x.name} yote kwa maandishi ya Kiarabu: aya ${x.verses}, iliteremshwa ${x.place}, kurasa ${x.firstPage}–${x.lastPage}. Sikiliza kisomo na ufuatilie aya.`,
  },
  vi: {
    title: (n) => `Surah ${n}: đọc Kinh Qur'an tiếng Ả Rập và nghe tụng đọc`,
    description: (x) =>
      `Đọc trọn Surah ${x.name} bằng văn bản tiếng Ả Rập: ${x.verses} câu, được mặc khải tại ${x.place}, trang ${x.firstPage}–${x.lastPage}. Nghe phần tụng đọc và theo dõi từng câu.`,
  },
};

export function localizedSurahSeo(
  locale: Locale,
  input: SurahSeoInput,
): { title: string; description: string } | null {
  const copy = COPY[locale];
  if (!copy) return null;
  return { title: copy.title(input.name), description: copy.description(input) };
}
