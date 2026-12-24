/**
 * Titles and descriptions of the tajweed lessons for search results, in the words people look the
 * rule up by («المتماثلان والمتقاربان», «تعريف التجويد»). Each says only what is on its page; the
 * headings on the pages are the lesson's own (lib/tajweed-lessons.ts).
 */
interface Seo {
  title: string;
  description: string;
}

const AR: Record<string, Seo> = {
  intro: {
    title: "ما هو التجويد؟ تعريف علم التجويد ونشأته",
    description:
      "تعريف علم التجويد، ومتى بدأ تدوين أحكامه، ولماذا يُؤخذ مشافهةً عن شيخ، مع أبيات «باب التجويد» من المقدمة الجزرية.",
  },
  makharij: {
    title: "مخارج الحروف السبعة عشر في جدول: كل مخرج وحروفه",
    description:
      "مخارج الحروف في التجويد: سبعة عشر مخرجًا في خمسة مواضع هي الجوف والحلق واللسان والشفتان والخيشوم، في جدول بكل مخرج وحروفه، وكيف تعرف مخرج أي حرف.",
  },
  sifat: {
    title: "صفات الحروف في التجويد: كل صفة وحروفها في جدول",
    description:
      "الهمس والجهر، والشدة والرخاوة، والاستعلاء والإطباق، والصفير والقلقلة والتفشي وغيرها: حروف كل صفة وضدّها في جدول كما في المقدمة الجزرية.",
  },
  "nun-sakinah": {
    title: "أحكام النون الساكنة والتنوين مع أمثلة من القرآن",
    description:
      "الإظهار والإدغام والإقلاب والإخفاء: تعريف كل حكم وحروفه في جدول، وأمثلة من المصحف تسمعها بصوت القارئ، وأبيات تحفة الأطفال والجزرية.",
  },
  ghunnah: {
    title: "الغنة في التجويد: تعريفها ومواضعها مع الأمثلة",
    description:
      "ما هي الغنة، ومن أين يخرج صوتها، ومواضعها الأربعة في القرآن على رواية حفص، مع أمثلة من المصحف على النون والميم المشددتين تسمعها بصوت القارئ.",
  },
  "mim-sakinah": {
    title: "أحكام الميم الساكنة: الإخفاء والإدغام والإظهار الشفوي",
    description:
      "أحكام الميم الساكنة الثلاثة: الإخفاء الشفوي عند الباء، والإدغام الشفوي عند الميم، والإظهار الشفوي عند باقي الحروف، بأمثلة من المصحف تسمعها بصوت القارئ.",
  },
  lam: {
    title: "اللام الشمسية واللام القمرية: الحروف والأمثلة",
    description:
      "الفرق بين اللام الشمسية واللام القمرية، وحروف كل منهما في جدول، وكيف تُنطق في القرآن مع همزة الوصل، بأمثلة من المصحف تسمعها بصوت القارئ.",
  },
  mithlayn: {
    title: "المتماثلان والمتقاربان والمتجانسان في التجويد",
    description:
      "إدغام المتماثلين والمتقاربين والمتجانسين: متى يُدغم الحرف الأول في الثاني، بأمثلة من المصحف تسمعها بصوت القارئ، وأبيات تحفة الأطفال والمقدمة الجزرية.",
  },
  madd: {
    title: "أحكام المد وأقسامه: الطبيعي والواجب والجائز واللازم",
    description:
      "المد الأصلي والمد الفرعي في التجويد: تعريف كل نوع ومقدار حركاته، بأمثلة من المصحف تسمعها بصوت القارئ، وأبيات أقسام المد من تحفة الأطفال والجزرية.",
  },
  qalqalah: {
    title: "القلقلة في التجويد: حروفها ومراتبها مع الأمثلة",
    description:
      "تعريف القلقلة لغةً واصطلاحًا، وحروفها الخمسة المجموعة في «قطب جد»، ومراتبها من الأقوى إلى الأضعف، بأمثلة من المصحف تسمعها بصوت القارئ.",
  },
  tafkhim: {
    title: "التفخيم والترقيق وأحكام الراء واللام",
    description:
      "حروف التفخيم والترقيق في التجويد، ومتى تُفخَّم الراء ومتى تُرقَّق، وحكم الألف، واللام في لفظ الجلالة، مع أبيات المقدمة الجزرية.",
  },
  waqf: {
    title: "الوقف والابتداء في القرآن وهمزة الوصل",
    description:
      "الوقف والابتداء كما في المقدمة الجزرية، وكيف تبدأ بهمزة الوصل، والوقف على أواخر الكلم، والحروف التي لا تُنطق، بأمثلة من المصحف تسمعها بصوت القارئ.",
  },
};

const EN: Record<string, Seo> = {
  intro: {
    title: "What is tajweed? Its meaning and how it began",
    description:
      "What tajweed is, when its rules were first written down and why it is learned from a teacher, with the lines on tajweed from al-Jazariyyah.",
  },
  makharij: {
    title: "Makharij: the 17 points of articulation in a table",
    description:
      "The points of articulation of the Arabic letters: seventeen in five areas (the empty space of the mouth, throat, tongue, lips and nose), in a table with the letters of each.",
  },
  sifat: {
    title: "Sifat al-huruf: the letters of each characteristic",
    description:
      "The characteristics of the Arabic letters in tajweed (hams, shiddah, isti'la, itbaq, safir, qalqalah and more), with the letters of each in a table as in al-Jazariyyah.",
  },
  "nun-sakinah": {
    title: "Nun sakinah and tanwin rules, with Quran examples",
    description:
      "Izhar, idgham, iqlab and ikhfa: the letters of each rule in a table, and examples from the Quran that you can hear recited, with lines from the classic poems.",
  },
  ghunnah: {
    title: "Ghunnah in tajweed: where it comes, with examples",
    description:
      "The nasal sound of nun and mim: where it comes from, the four places it is required in the reading of Hafs, and examples from the Quran that you can hear.",
  },
  "mim-sakinah": {
    title: "Mim sakinah rules: ikhfa, idgham and izhar shafawi",
    description:
      "The three rules of mim sakinah: labial ikhfa before ba, labial idgham before mim and labial izhar before the rest, with examples from the Quran you can hear.",
  },
  lam: {
    title: "Sun and moon letters in Arabic, with Quran examples",
    description:
      "When the lam of al- is said and when it merges into the next letter: the sun letters and the moon letters in a table, with examples from the Quran you can hear.",
  },
  mithlayn: {
    title: "Mithlayn, mutaqaribayn and mutajanisayn in tajweed",
    description:
      "When two identical, close or related letters meet, the first may merge into the second: examples from the Quran you can hear, and lines from the classic poems.",
  },
  madd: {
    title: "Madd rules in tajweed: the kinds and their lengths",
    description:
      "Natural madd and the obligatory, permitted and necessary kinds: how long each one is, with examples from the Quran you can hear and lines from the classic poems.",
  },
  qalqalah: {
    title: "Qalqalah letters and degrees, with Quran examples",
    description:
      "The five letters of qalqalah (q, t, b, j, d: «qutb jad»), what the word means and its degrees from strongest to lightest, with examples from the Quran you can hear.",
  },
  tafkhim: {
    title: "Tafkhim and tarqiq: heavy letters and the rules of ra",
    description:
      "The heavy and light letters of Arabic in tajweed: when ra is heavy and when it is light, the alif, and the lam in the name of Allah, with lines from al-Jazariyyah.",
  },
  waqf: {
    title: "Waqf and ibtida: stopping and starting in the Quran",
    description:
      "Stopping and starting as al-Jazariyyah gives them, how to begin with hamzat al-wasl, stopping on the ends of words and the silent letters, with examples you can hear.",
  },
};

/** Throws at build time for a lesson without a title, so that a new lesson is not forgotten. */
export function lessonSeo(slug: string, arabic: boolean): Seo {
  const seo = (arabic ? AR : EN)[slug];
  if (!seo) throw new Error(`No title for the tajweed lesson "${slug}" in lib/tajweed-seo.ts`);
  return seo;
}
