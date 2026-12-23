import type { Locale } from "@mihrab/i18n";

interface ReciterSeoCopy {
  directory: (count: string) => string;
  profileTitle: (name: string) => string;
  profileDescription: (name: string, recitations: string, surahs: string, highlights: string) => string;
  riwayahTitle: (name: string) => string;
  riwayahDescription: (count: string, name: string) => string;
}

const COPY: Partial<Record<Locale, ReciterSeoCopy>> = {
  ar: {
    directory: (count) => `دليل ${count} قارئًا للقرآن الكريم، مع التلاوات والروايات والسور المتاحة للاستماع.`,
    profileTitle: (name) => `تلاوات القرآن الكريم بصوت ${name}`,
    profileDescription: (name, recitations, surahs, highlights) =>
      `تلاوات ${name} للقرآن الكريم: ${surahs} تلاوة${highlights ? `، منها ${highlights}` : ""}. ${recitations} من أنماط التلاوة، استماع مباشر بلا تسجيل.`,
    riwayahTitle: (name) => `قراء القرآن الكريم برواية ${name}`,
    riwayahDescription: (count, name) =>
      `استمع إلى تلاوات القرآن الكريم برواية ${name} بصوت ${count} من القراء، وتعرّف على القراء والتلاوات المتاحة.`,
  },
  en: {
    directory: (count) =>
      `Browse ${count} Quran reciters, their recitation styles and the surahs available to listen to.`,
    profileTitle: (name) => `${name} — Quran recitations`,
    profileDescription: (name, recitations, surahs, highlights) =>
      `Quran recitations by ${name}: ${surahs} surah recordings${highlights ? `, including ${highlights}` : ""}. ${recitations} recitation styles, listen straight away without an account.`,
    riwayahTitle: (name) => `Quran recitations in the riwayah of ${name}`,
    riwayahDescription: (count, name) =>
      `Listen to Quran recitations in the riwayah of ${name}, performed by ${count} reciters. Browse the available reciters and their recordings.`,
  },
  fr: {
    directory: (count) =>
      `Découvrez ${count} récitateurs du Coran, leurs lectures et les sourates disponibles à l'écoute.`,
    profileTitle: (name) => `Récitations du Coran par ${name}`,
    profileDescription: (name, recitations, surahs, _highlights) =>
      `Écoutez les récitations du Coran de ${name}. Découvrez ${recitations} styles de récitation et ${surahs} enregistrements de sourates disponibles.`,
    riwayahTitle: (name) => `Récitations du Coran selon la riwāya ${name}`,
    riwayahDescription: (count, name) =>
      `Écoutez le Coran selon la riwāya ${name}, récitée par ${count} lecteurs. Consultez les récitateurs et leurs enregistrements disponibles.`,
  },
  es: {
    directory: (count) =>
      `Explora ${count} recitadores del Corán, sus lecturas y las suras disponibles para escuchar.`,
    profileTitle: (name) => `Recitaciones del Corán de ${name}`,
    profileDescription: (name, recitations, surahs, _highlights) =>
      `Escucha las recitaciones del Corán de ${name}. Consulta ${recitations} estilos de lectura y ${surahs} grabaciones de suras disponibles.`,
    riwayahTitle: (name) => `Recitaciones del Corán según la riwaya ${name}`,
    riwayahDescription: (count, name) =>
      `Escucha recitaciones del Corán según la riwaya ${name}, a cargo de ${count} recitadores. Explora sus grabaciones disponibles.`,
  },
  id: {
    directory: (count) =>
      `Jelajahi ${count} qari Al-Qur'an, ragam bacaan, dan surah yang tersedia untuk didengarkan.`,
    profileTitle: (name) => `Murottal Al-Qur'an oleh ${name}`,
    profileDescription: (name, recitations, surahs, _highlights) =>
      `Dengarkan bacaan Al-Qur'an oleh ${name}. Temukan ${recitations} gaya bacaan dan ${surahs} rekaman surah yang tersedia.`,
    riwayahTitle: (name) => `Bacaan Al-Qur'an dengan riwayat ${name}`,
    riwayahDescription: (count, name) =>
      `Dengarkan bacaan Al-Qur'an dengan riwayat ${name} oleh ${count} qari. Lihat qari dan rekaman yang tersedia.`,
  },
  tr: {
    directory: (count) => `${count} Kur'an okuyucusunu, kıraatlerini ve dinlenebilen sureleri keşfedin.`,
    profileTitle: (name) => `${name} — Kur'an tilavetleri`,
    profileDescription: (name, recitations, surahs, _highlights) =>
      `${name} tarafından okunan Kur'an tilavetlerini dinleyin. ${recitations} kıraat türünü ve mevcut ${surahs} sure kaydını keşfedin.`,
    riwayahTitle: (name) => `${name} rivayetiyle Kur'an tilavetleri`,
    riwayahDescription: (count, name) =>
      `${count} okuyucunun ${name} rivayetiyle Kur'an tilavetlerini dinleyin; okuyucuları ve mevcut kayıtları keşfedin.`,
  },
  ur: {
    directory: (count) => `${count} قراء کی فہرست، ان کی تلاوتیں اور دستیاب سورتیں سنیں۔`,
    profileTitle: (name) => `${name} کی قرآنی تلاوتیں`,
    profileDescription: (name, recitations, surahs, _highlights) =>
      `${name} کی قرآنی تلاوتیں سنیں۔ ${recitations} اندازِ تلاوت اور دستیاب ${surahs} سورتوں کی ریکارڈنگ دیکھیں۔`,
    riwayahTitle: (name) => `روایت ${name} میں قرآنی تلاوتیں`,
    riwayahDescription: (count, name) =>
      `${count} قراء کی آواز میں روایت ${name} کے مطابق قرآن سنیں اور دستیاب تلاوتیں دیکھیں۔`,
  },
  bn: {
    directory: (count) => `${count} জন কুরআন তিলাওয়াতকারী, তাঁদের তিলাওয়াতের ধরন এবং শোনার জন্য উপলভ্য সূরা দেখুন।`,
    profileTitle: (name) => `${name}-এর কুরআন তিলাওয়াত`,
    profileDescription: (name, recitations, surahs, _highlights) =>
      `${name}-এর কুরআন তিলাওয়াত শুনুন। ${recitations}টি তিলাওয়াতের ধরন এবং উপলভ্য ${surahs}টি সূরার রেকর্ডিং দেখুন।`,
    riwayahTitle: (name) => `${name} রিওয়ায়াতে কুরআন তিলাওয়াত`,
    riwayahDescription: (count, name) =>
      `${count} জন কারির কণ্ঠে ${name} রিওয়ায়াতে কুরআন শুনুন এবং উপলভ্য তিলাওয়াত দেখুন।`,
  },
  fa: {
    directory: (count) => `فهرست ${count} قاری قرآن، قرائت‌های آنان و سوره‌های در دسترس برای شنیدن.`,
    profileTitle: (name) => `تلاوت قرآن با صدای ${name}`,
    profileDescription: (name, recitations, surahs, _highlights) =>
      `به تلاوت قرآن با صدای ${name} گوش دهید. ${recitations} شیوه تلاوت و ${surahs} فایل سوره در دسترس را ببینید.`,
    riwayahTitle: (name) => `تلاوت قرآن به روایت ${name}`,
    riwayahDescription: (count, name) =>
      `به تلاوت قرآن به روایت ${name} با صدای ${count} قاری گوش دهید و قاریان و تلاوت‌های موجود را ببینید.`,
  },
  ms: {
    directory: (count) =>
      `Terokai ${count} qari Al-Quran, bacaan mereka dan surah yang tersedia untuk didengar.`,
    profileTitle: (name) => `Bacaan Al-Quran oleh ${name}`,
    profileDescription: (name, recitations, surahs, _highlights) =>
      `Dengarkan bacaan Al-Quran oleh ${name}. Lihat ${recitations} gaya bacaan dan ${surahs} rakaman surah yang tersedia.`,
    riwayahTitle: (name) => `Bacaan Al-Quran menurut riwayat ${name}`,
    riwayahDescription: (count, name) =>
      `Dengarkan bacaan Al-Quran menurut riwayat ${name} oleh ${count} qari. Terokai qari dan rakaman yang tersedia.`,
  },
  ru: {
    directory: (count) =>
      `Список из ${count} чтецов Корана, варианты чтения и доступные для прослушивания суры.`,
    profileTitle: (name) => `Чтение Корана в исполнении ${name}`,
    profileDescription: (name, recitations, surahs, _highlights) =>
      `Слушайте чтение Корана в исполнении ${name}. Доступно вариантов чтения: ${recitations}; записей сур: ${surahs}.`,
    riwayahTitle: (name) => `Чтение Корана по риваяту ${name}`,
    riwayahDescription: (count, name) =>
      `Слушайте Коран по риваяту ${name} в исполнении ${count} чтецов. Просмотрите доступных чтецов и записи.`,
  },
  zh: {
    directory: (count) => `浏览${count}位《古兰经》诵读者、诵读方式及可收听的章节。`,
    profileTitle: (name) => `${name}诵读《古兰经》`,
    profileDescription: (name, recitations, surahs, _highlights) =>
      `收听${name}诵读的《古兰经》。查看${recitations}种诵读方式及${surahs}个可收听的章节录音。`,
    riwayahTitle: (name) => `${name}传承诵读方式的《古兰经》`,
    riwayahDescription: (count, name) =>
      `收听${count}位诵读者按照${name}传承方式诵读的《古兰经》，并浏览可用录音。`,
  },
  pt: {
    directory: (count) =>
      `Conheça ${count} recitadores do Alcorão, suas leituras e as suratas disponíveis para ouvir.`,
    profileTitle: (name) => `Recitações do Alcorão por ${name}`,
    profileDescription: (name, recitations, surahs, _highlights) =>
      `Ouça as recitações do Alcorão por ${name}. Explore ${recitations} estilos de leitura e ${surahs} gravações de suratas disponíveis.`,
    riwayahTitle: (name) => `Recitações do Alcorão na riwaya ${name}`,
    riwayahDescription: (count, name) =>
      `Ouça recitações do Alcorão na riwaya ${name}, feitas por ${count} recitadores. Consulte os leitores e as gravações disponíveis.`,
  },
  it: {
    directory: (count) =>
      `Scopri ${count} recitatori del Corano, le loro letture e le sure disponibili da ascoltare.`,
    profileTitle: (name) => `Recitazioni del Corano di ${name}`,
    profileDescription: (name, recitations, surahs, _highlights) =>
      `Ascolta le recitazioni del Corano di ${name}. Scopri ${recitations} stili di lettura e ${surahs} registrazioni di sure disponibili.`,
    riwayahTitle: (name) => `Recitazioni del Corano secondo la riwaya ${name}`,
    riwayahDescription: (count, name) =>
      `Ascolta il Corano secondo la riwaya ${name}, recitato da ${count} lettori. Esplora i recitatori e le registrazioni disponibili.`,
  },
  nl: {
    directory: (count) =>
      `Bekijk ${count} Koranrecitatoren, hun recitaties en de beschikbare soera's om te beluisteren.`,
    profileTitle: (name) => `Koranrecitaties door ${name}`,
    profileDescription: (name, recitations, surahs, _highlights) =>
      `Luister naar Koranrecitaties van ${name}. Bekijk ${recitations} recitatiestijlen en ${surahs} beschikbare soera-opnamen.`,
    riwayahTitle: (name) => `Koranrecitaties volgens de riwaya ${name}`,
    riwayahDescription: (count, name) =>
      `Luister naar Koranrecitaties volgens de riwaya ${name}, uitgevoerd door ${count} recitatoren. Bekijk de beschikbare opnamen.`,
  },
  sq: {
    directory: (count) =>
      `Shfletoni ${count} recitues të Kuranit, leximet e tyre dhe suret e disponueshme për dëgjim.`,
    profileTitle: (name) => `Recitimet e Kuranit nga ${name}`,
    profileDescription: (name, recitations, surahs, _highlights) =>
      `Dëgjoni recitimet e Kuranit nga ${name}. Shihni ${recitations} mënyra recitimi dhe ${surahs} regjistrime të sureve të disponueshme.`,
    riwayahTitle: (name) => `Recitimet e Kuranit sipas rivajetit ${name}`,
    riwayahDescription: (count, name) =>
      `Dëgjoni Kuranin sipas rivajetit ${name}, të recituar nga ${count} recitues. Shfletoni regjistrimet e disponueshme.`,
  },
  th: {
    directory: (count) => `รายชื่อผู้อ่านอัลกุรอาน ${count} คน พร้อมรูปแบบการอ่านและซูเราะห์ที่เปิดให้ฟัง`,
    profileTitle: (name) => `เสียงอ่านอัลกุรอานโดย ${name}`,
    profileDescription: (name, recitations, surahs, _highlights) =>
      `ฟังเสียงอ่านอัลกุรอานโดย ${name} มีรูปแบบการอ่าน ${recitations} แบบ และไฟล์เสียงซูเราะห์ที่เปิดให้ฟัง ${surahs} รายการ`,
    riwayahTitle: (name) => `เสียงอ่านอัลกุรอานตามริวายะฮ์ ${name}`,
    riwayahDescription: (count, name) =>
      `ฟังอัลกุรอานตามริวายะฮ์ ${name} จากผู้อ่าน ${count} คน พร้อมดูรายชื่อและไฟล์เสียงที่มีให้ฟัง`,
  },
  sw: {
    directory: (count) =>
      `Tazama wasomaji ${count} wa Qurani, mitindo yao ya usomaji na sura zinazopatikana kusikilizwa.`,
    profileTitle: (name) => `Usomaji wa Qurani wa ${name}`,
    profileDescription: (name, recitations, surahs, _highlights) =>
      `Sikiliza usomaji wa Qurani wa ${name}. Chunguza mitindo ${recitations} ya usomaji na rekodi ${surahs} za sura zinazopatikana.`,
    riwayahTitle: (name) => `Usomaji wa Qurani kwa riwaya ya ${name}`,
    riwayahDescription: (count, name) =>
      `Sikiliza Qurani kwa riwaya ya ${name}, iliyosomwa na wasomaji ${count}. Tazama wasomaji na rekodi zinazopatikana.`,
  },
  vi: {
    directory: (count) => `Khám phá ${count} người đọc Kinh Qur'an, các lối đọc và những surah có thể nghe.`,
    profileTitle: (name) => `Các bài tụng đọc Kinh Qur'an của ${name}`,
    profileDescription: (name, recitations, surahs, _highlights) =>
      `Nghe Kinh Qur'an do ${name} tụng đọc. Khám phá ${recitations} lối đọc và ${surahs} bản ghi surah hiện có.`,
    riwayahTitle: (name) => `Tụng đọc Kinh Qur'an theo riwayah ${name}`,
    riwayahDescription: (count, name) =>
      `Nghe Kinh Qur'an theo riwayah ${name} qua giọng đọc của ${count} người đọc. Xem danh sách và các bản ghi hiện có.`,
  },
};

export function reciterDirectoryDescription(locale: Locale, count: string): string {
  return COPY[locale]?.directory(count) ?? COPY.en!.directory(count);
}

export function reciterProfileSeo(
  locale: Locale,
  name: string,
  recitations: string,
  surahs: string,
  /** Names of surahs this reciter actually has, e.g. "الكهف، يس، الرحمن". Real data, never filled in. */
  highlights = "",
): { title: string; description: string } {
  const copy = COPY[locale] ?? COPY.en!;
  return {
    title: copy.profileTitle(name),
    description: copy.profileDescription(name, recitations, surahs, highlights),
  };
}

export function riwayahSeo(
  locale: Locale,
  name: string,
  count: string,
): { title: string; description: string } {
  const copy = COPY[locale] ?? COPY.en!;
  return { title: copy.riwayahTitle(name), description: copy.riwayahDescription(count, name) };
}
