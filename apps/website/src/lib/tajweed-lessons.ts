/**
 * Tajweed lessons (owner request 2026-12-18: a complete «learn the Quran with tajweed» section).
 * Owner's choice of sources: the classic poems (public domain, data/tajweed/matn.json: Tuhfat
 * al-Atfal and al-Muqaddimah al-Jazariyyah) and the Arabic Wikipedia (CC BY-SA 4.0): the
 * explanations below are passages taken from the named articles, shortened, with their wording
 * kept. The examples are found in the Quran from Quran Foundation's tajweed colours
 * (data/tajweed/examples.json: ayah and word only); the rule names and one-line descriptions are
 * the site's own (scripts/hifz/tajweed.ts). Nothing here judges a reader's recitation.
 */
import examplesData from "../../../../data/tajweed/examples.json";
import matnData from "../../../../data/tajweed/matn.json";
import { RULES } from "../scripts/hifz/tajweed";

export type MatnBook = "tuhfa" | "jazariyya";
export interface MatnSection {
  t: string;
  v: [string, string][];
}
export const MATN = matnData as unknown as Record<
  MatnBook,
  { ar: string; author: string; sections: MatnSection[] }
>;
export const MATN_INFO: Record<
  MatnBook,
  { ar: string; en: string; author: string; authorEn: string; source: string }
> = {
  tuhfa: {
    ar: "تحفة الأطفال",
    en: "Tuhfat al-Atfal",
    author: "سليمان الجمزوري (فرغ منها سنة 1198 هـ)",
    authorEn: "Sulayman al-Jamzuri (completed 1198 AH)",
    source: "ويكي مصدر",
  },
  jazariyya: {
    ar: "المقدمة الجزرية",
    en: "al-Muqaddimah al-Jazariyyah",
    author: "محمد بن الجزري (ت 833 هـ)",
    authorEn: "Muhammad Ibn al-Jazari (d. 833 AH)",
    source: "المكتبة الشاملة",
  },
};

/** A passage from an Arabic Wikipedia article (CC BY-SA 4.0). */
export interface WikiPara {
  t: string;
  src: string;
}
export interface Lesson {
  slug: string;
  ar: string;
  en: string;
  /** One short line for the lessons list. */
  sumAr: string;
  sumEn: string;
  wiki: WikiPara[];
  /** A table: [label, letters or description]. */
  table?: { head: [string, string]; headEn: [string, string]; rows: [string, string][] };
  matn: { book: MatnBook; section: string }[];
  /** Tajweed rules shown with examples from the Quran (and asked in the exercise). */
  rules: string[];
}

/** Rules without a colour of their own (found from the text): their names and descriptions. */
export const EXTRA_RULES: Record<string, { ar: string; en: string; dAr: string; dEn: string }> = {
  izhar: {
    ar: "الإظهار الحلقي",
    en: "Izhar (clear)",
    dAr: "النون الساكنة أو التنوين قبل أحد حروف الحلق (ء هـ ع ح غ خ): تُنطق واضحة بلا غنة.",
    dEn: "Nun sakinah or tanwin before a throat letter (hamza, ha, ʿayn, ḥa, ghayn, kha): said clearly, without ghunnah.",
  },
  izhar_shafawi: {
    ar: "الإظهار الشفوي",
    en: "Labial izhar",
    dAr: "الميم الساكنة قبل أي حرف غير الباء والميم: تُنطق واضحة.",
    dEn: "Mim sakinah before any letter but ba and mim: said clearly.",
  },
};

const W = {
  tajweed: "تجويد",
  makharij: "مخارج الحروف",
  sifa: "صفة حرف",
  nun: "أحكام النون الساكنة والتنوين",
  izhar: "إظهار حلقي",
  ikhfa: "إخفاء",
  iqlab: "إقلاب",
  ghunn: "غن",
  mim: "أحكام الميم الساكنة",
  lam: "اللام الشمسية واللام القمرية",
  madd: "أحكام المد",
  qalqala: "قلقلة",
  tafkhim: "تفخيم وترقيق",
  ra: "أحكام الراء",
} as const;

export const LESSONS: Lesson[] = [
  {
    slug: "intro",
    ar: "ما هو التجويد؟",
    en: "What is tajweed?",
    sumAr: "تعريفه، ونشأته، وكيف يُتعلَّم.",
    sumEn: "What it is, where it began and how it is learned.",
    wiki: [
      {
        t: "التجويد أو علم التجويد في الإسلام علم تعرف به كيفية النطق بالكلمات القرآنية كما نطقها النبي محمد بن عبد الله. ويؤخذ مشافهةً عن شيخٍ أو أستاذٍ عنده إجازةٌ بتعليم التجويد.",
        src: W.tajweed,
      },
      {
        t: "بداية علم التجويد كانت عند اتساع رقعة الدولة الإسلامية في القرن الثالث للهجرة، حيث كثر الخطأ واللحن في القرآن بسبب دخول كثير من غير العرب في الإسلام. فما كان من علماء القرآن إلّا أن بدؤوا في تدوين أحكام التجويد وقواعده. ويقال أن أوّل من جمع علم التجويد في كتاب هو الإمام أبو عبيد القاسم بن سلام في القرن الثالث الهجري في كتابه المسمى بكتاب القراءات.",
        src: W.tajweed,
      },
    ],
    matn: [
      { book: "jazariyya", section: "المقدمة" },
      { book: "jazariyya", section: "باب التجويد" },
    ],
    rules: [],
  },
  {
    slug: "makharij",
    ar: "مخارج الحروف",
    en: "Points of articulation (makharij)",
    sumAr: "من أين يخرج كل حرف: سبعة عشر مخرجًا في خمسة مواضع.",
    sumEn: "Where each letter comes from: seventeen points in five areas.",
    wiki: [
      {
        t: "المخرج لغةً يعني محل الخروج، أما اصطلاحاً فيعني اسم لموضع خروج الحرف وتميزه عن غيره.",
        src: W.makharij,
      },
      {
        t: "والاختبارُ يكون لمعرفة مَخرَج الحرف، فيَنطِق به ساكنًا أو مشدَّدًا بعد همزةٍ مفتوحة أو مضمومة أو مكسورة، ويُصغِي للحرف؛ فحيث انقطع صوتُ النُّطق به فهو مخرجه.",
        src: W.makharij,
      },
      {
        t: "والقائلون بأن المخارج سبعة عشر هم: الخليل بن أحمد الفراهيدي، ومكي بن أبي طالب، وتبِعهم بعدها ابن الجزري. وهذه المخارج السبعة عشر هي المخارج الخاصة لخمسة مخارج عامة، وهي: الجوف، والحلق، واللسان، والشفتان، والخيشوم.",
        src: W.makharij,
      },
    ],
    table: {
      head: ["المخرج كما في الجزرية", "حروفه"],
      headEn: ["Point of articulation (as in al-Jazariyyah)", "Letters"],
      rows: [
        ["الجوف", "حروف المد: الألف، والواو الساكنة المضموم ما قبلها، والياء الساكنة المكسور ما قبلها"],
        ["أقصى الحلق", "ء، هـ"],
        ["وسط الحلق", "ع، ح"],
        ["أدنى الحلق", "غ، خ"],
        ["أقصى اللسان مما يلي الحلق", "ق"],
        ["أقصى اللسان أسفل من مخرج القاف", "ك"],
        ["وسط اللسان", "ج، ش، ي"],
        ["حافة اللسان مع ما يحاذيها من الأضراس العليا", "ض"],
        ["أدنى حافة اللسان إلى منتهى طرفه", "ل"],
        ["طرف اللسان تحت مخرج اللام", "ن"],
        ["طرف اللسان قريبًا من ظهره", "ر"],
        ["طرف اللسان مع أصول الثنايا العليا", "ط، د، ت"],
        ["طرف اللسان مع ما فوق الثنايا السفلى", "ص، ز، س"],
        ["طرف اللسان مع أطراف الثنايا العليا", "ظ، ذ، ث"],
        ["بطن الشفة السفلى مع أطراف الثنايا العليا", "ف"],
        ["الشفتان", "و، ب، م"],
        ["الخيشوم", "الغنة"],
      ],
    },
    matn: [{ book: "jazariyya", section: "باب مخارج الحروف" }],
    rules: [],
  },
  {
    slug: "sifat",
    ar: "صفات الحروف",
    en: "Characteristics of the letters (sifat)",
    sumAr: "الجهر والهمس، والشدة والرخاوة، والاستعلاء والإطباق وغيرها، وحروف كل صفة.",
    sumEn: "Voiced and whispered, strong and soft, raised and closed, and the letters of each.",
    wiki: [
      {
        t: "صفة الحرف ما يميز كل حرف في اللغة عن باقي الحروف، صفات ذاتية ملازمة لكل حرف، يوصف بها وفقا لطريقة النطق به.",
        src: W.sifa,
      },
    ],
    table: {
      head: ["الصفة", "حروفها كما في الجزرية"],
      headEn: ["Characteristic", "Its letters, as in al-Jazariyyah"],
      rows: [
        ["الهمس (وضدّه الجهر)", "فحثه شخص سكت: ف ح ث هـ ش خ ص س ك ت"],
        ["الشدة (وضدّها الرخاوة)", "أجد قط بكت: ء ج د ق ط ب ك ت"],
        ["التوسط بين الرخاوة والشدة", "لن عمر: ل ن ع م ر"],
        ["الاستعلاء (وضدّه الاستفال)", "خص ضغط قظ: خ ص ض غ ط ق ظ"],
        ["الإطباق (وضدّه الانفتاح)", "ص ض ط ظ"],
        ["الإذلاق (وضدّه الإصمات)", "فر من لب: ف ر م ن ل ب"],
        ["الصفير", "ص ز س"],
        ["القلقلة", "قطب جد: ق ط ب ج د"],
        ["اللين", "الواو والياء الساكنتان المفتوح ما قبلهما"],
        ["الانحراف", "ل ر"],
        ["التكرير", "ر"],
        ["التفشي", "ش"],
        ["الاستطالة", "ض"],
      ],
    },
    matn: [{ book: "jazariyya", section: "باب صفات الحروف" }],
    rules: [],
  },
  {
    slug: "nun-sakinah",
    ar: "أحكام النون الساكنة والتنوين",
    en: "Nun sakinah and tanwin",
    sumAr: "الإظهار والإدغام والإقلاب والإخفاء، وحروف كل حكم.",
    sumEn: "Izhar, idgham, iqlab and ikhfa, and the letters of each.",
    wiki: [
      {
        t: "أحكام النون الساكنة والتنوين يُقصد بها الأحكام التي تحدد طريقة نُطق حرف النون الساكنة أو التنوين عند قراءة القرآن. ولها أربعة أحكام وفقا للحرف التالي لها.",
        src: W.nun,
      },
      {
        t: "النون الساكنة: هي حرف الهجاء المثبت في بناء الكلمة ولا حركة لها وتكون في الاسم أو الفعل أو الحرف، وتكون وسطا وطرفا. وتثبت خطا ولفظا ووصلا ووقفا. التنوين: هو نون ساكنة زائدة تلحق آخر الأسماء لفظا لا خطا، ووصلا لا وقفا.",
        src: W.nun,
      },
      {
        t: "إظهار حلقي هو إظهار كل حرف من مخرجه بغير غنة في الحرف المظهر، وسمي الإظهار الحلقي لأن حروفه مخرجها هو الحلق، وحروف الإظهار ستة هي: ء هـ ع ح خ غ.",
        src: W.izhar,
      },
      {
        t: "الإدغام في اللغة: الإدخال. واصطلاحا: التقاء حرف ساكن بمتحرك بحيث يصيران حرفا واحدا مشددا. حروف إدغامهما: (ي، ر، م، ل، و، ن) مجموعة في كلمة «يرملون». والإدغام قسمان: بغنة، وحروفه (ي، ن، م، و) «ينمو»، وبغير غنة، وحرفاه (ر، ل).",
        src: W.nun,
      },
      {
        t: "الإقلاب هو قلب النون الساكنة أو التنوين ميمًا قبل الباء مع مراعاة الغنة والإخفاء. تقلب النون والتنوين ميما لأنها تشارك الباء في المخرج والنون في الغنة.",
        src: W.iqlab,
      },
      {
        t: "الإخفاء حالة متوسطة بين الإظهار والإدغام عار عن التشديد مع بقاء الغنة. أي أن النون الساكنة أو التنوين لا يذهب لفظهما بالكلية ولا يظهران ظهورا تامًّا بل يذهب الحرف وتبقى صفته وهي الغنة. ويقع الإخفاء على خمسة عشر حرفًا.",
        src: W.ikhfa,
      },
    ],
    table: {
      head: ["الحكم", "الحروف"],
      headEn: ["Rule", "Letters"],
      rows: [
        ["الإظهار", "ء هـ ع ح غ خ"],
        ["الإدغام بغنة", "ي ن م و (ينمو)"],
        ["الإدغام بغير غنة", "ل ر"],
        ["الإقلاب", "ب"],
        ["الإخفاء", "باقي الحروف الخمسة عشر: ص ذ ث ك ج ش ق س د ط ز ف ت ض ظ"],
      ],
    },
    matn: [
      { book: "tuhfa", section: "النون الساكنة والتنوين" },
      { book: "jazariyya", section: "باب أحكام النون الساكنة والتنوين" },
    ],
    rules: ["izhar", "idgham_ghunnah", "idgham_wo_ghunnah", "iqlab", "ikhafa"],
  },
  {
    slug: "ghunnah",
    ar: "الغنة والنون والميم المشددتان",
    en: "Ghunnah and the doubled nun and mim",
    sumAr: "صوت الخيشوم ومقداره، ومواضعه في القرآن.",
    sumEn: "The nasal sound, how long it lasts and where it comes.",
    wiki: [
      {
        t: "الغن هو إصدار الغنة وهي صفة صوت له رنين في الخيشوم، تتبع حرفي النون والميم عند تحقق بعض الحالات لأحكام التجويد. يخرج صوت الغنة من مخرج الخيشوم وهو المنطقة التي تلي الأنف مباشرة إلى الداخل، بحيث لو أغلقت أنفك ونطقت النون أو الميم لاختفت الغنة، وزمنه حركتان.",
        src: W.ghunn,
      },
      {
        t: "أماكن وجوب الغنة في القرآن الكريم: في الميم والنون المشددتين، وعند وجود حكم الإخفاء، وعند وجود حكم الإقلاب، وعند وجود حكم إدغام بغنة. تلك المواضع الأربعة على رواية حفص عن عاصم.",
        src: W.ghunn,
      },
    ],
    matn: [
      { book: "tuhfa", section: "الميم والنون المشددتين" },
      { book: "jazariyya", section: "باب النون والميم المشددتين والميم الساكنة" },
    ],
    rules: ["ghunnah"],
  },
  {
    slug: "mim-sakinah",
    ar: "أحكام الميم الساكنة",
    en: "Mim sakinah",
    sumAr: "الإخفاء الشفوي والإدغام الشفوي والإظهار الشفوي.",
    sumEn: "Labial ikhfa, labial idgham and labial izhar.",
    wiki: [
      {
        t: "الميم الساكنة هي الميم الخالية من الحركة والتي يكون سكونها ثابتاً في الوصل والوقف، وسواءً وقعت في فعل أو في اسم أو في حرف، متوسّطة أو متطرّفة، لها 3 أحكام هي: الإخفاء، الإدغام، الإظهار. وبما أنَّ الميم حرف شفوي يخرج مع إطباق الشّفتين، اتّصفت جميع أحكامها بالشفوية.",
        src: W.mim,
      },
      {
        t: "الإخفاء الشفوي هو إخفاء الميم الساكنة مع بقاء الغنة إذا وقعت قبل حرف واحد هو الباء، ولا يكون ذلك إلا في كلمتين. سمي إخفاءً لإخفاء الميم الساكنة عند ملاقاتها للباء، وسمي شفوياً لخروج الميم والباء من الشفتين. أمثلة: (فَاحْكُم بَيْنَهُم) (تَرْمِيهِم بِحِجَارَةٍ) (وَكَلْبُهُم بَاسِطٌ).",
        src: W.mim,
      },
      {
        t: "الإدغام الشفوي، أو الصغير، حرفه حرف واحد هو الميم: هو إدغام الميم الساكنة بميم بعدها.",
        src: W.mim,
      },
    ],
    matn: [
      { book: "tuhfa", section: "الميم الساكنة" },
      { book: "jazariyya", section: "باب النون والميم المشددتين والميم الساكنة" },
    ],
    rules: ["ikhafa_shafawi", "idgham_shafawi", "izhar_shafawi"],
  },
  {
    slug: "lam",
    ar: "اللام الشمسية واللام القمرية",
    en: "The sun and moon letters (lam of al-)",
    sumAr: "متى تُنطق لام «ال» ومتى تُدغم، وهمزة الوصل.",
    sumEn: "When the lam of al- is said and when it merges, and hamzat al-wasl.",
    wiki: [
      {
        t: "اللام الشمسية هي اللام التي تُكتب ولا تُنطق، وتأتي في بداية الكلمة بعد «أل التعريف»، وتُدغم في الحرف الذي يليها إذا كان من الحروف الشمسية. واللام القمرية هي اللام التي تُكتب وتُنطق، وتأتي أيضًا في بداية الكلمة بعد «أل التعريف»، وتُظهر في النطق إذا جاء بعدها حرف قمري.",
        src: W.lam,
      },
    ],
    table: {
      head: ["اللام", "الحروف بعدها"],
      headEn: ["Lam", "Letters after it"],
      rows: [
        ["قمرية (تُظهر): «ابغ حجك وخف عقيمه»", "أ، ب، ج، ح، خ، ع، غ، ف، ق، ك، م، هـ، و، ي"],
        [
          "شمسية (تُدغم): «طب ثم صل رحما تفز ضف ذا نعم دع سوء ظن زر شريفا للكرم»",
          "ت، ث، د، ذ، ر، ز، س، ش، ص، ض، ط، ظ، ل، ن",
        ],
      ],
    },
    matn: [{ book: "tuhfa", section: "لام آل ولام الفعل" }],
    rules: ["laam_shamsiyah", "ham_wasl"],
  },
  {
    slug: "mithlayn",
    ar: "المثلان والمتقاربان والمتجانسان",
    en: "Identical, close and related letters",
    sumAr: "إذا التقى حرفان: متى يُدغم الأول في الثاني.",
    sumEn: "When two letters meet: when the first merges into the second.",
    wiki: [],
    matn: [
      { book: "tuhfa", section: "المثلين والمتقاربين والمتجانسين" },
      { book: "jazariyya", section: "باب اللامات" },
    ],
    rules: ["idgham_mutajanisayn", "idgham_mutaqaribayn"],
  },
  {
    slug: "madd",
    ar: "المد وأقسامه وأحكامه",
    en: "Madd (lengthening)",
    sumAr: "المد الطبيعي والفرعي، والواجب والجائز واللازم، ومقدار كل منها.",
    sumEn: "Natural and secondary madd; obligatory, permitted and necessary, and their lengths.",
    wiki: [
      {
        t: "المَدُّ لغةً هو الزيادة، واصطلاحًا هو: إطالة الصوت بحرف من حروف المد الثلاثة (أ، و، ي) عند ملاقاة همزة أو سكون. وينقسم المد إلى قسمين: مد أصلي، ومد فرعي. وحروف المد ثلاثة: ألف ساكنة مفتوح ما قبلها، وياء ساكنة مكسور ما قبلها، وواو ساكنة مضموم ما قبلها.",
        src: W.madd,
      },
      {
        t: "ويقابله القصر، واصطلاحا إثبات حرف المدّ من غير زيادة عليه.",
        src: W.madd,
      },
      {
        t: "المد الأصلي هو المدّ الطبيعي الذي لا تقوم ذات حرف المد إلا به، ولا يتوقف على سبب من همز أو سكون. وسمي مدا طبيعيا لأن صاحب الطبيعة السليمة لا ينقصه عن حده ولا يزيد عليه، ويمد بمقدار حركتين. وقد قدر العلماء وأئمة الأداء الحركة بأنها بمقدار قبض الأصبع أو بسطه بحال الإسراع.",
        src: W.madd,
      },
    ],
    matn: [
      { book: "tuhfa", section: "أقسام المد" },
      { book: "tuhfa", section: "أحكام المد" },
      { book: "tuhfa", section: "أقسام المد اللازم" },
      { book: "jazariyya", section: "باب المد" },
    ],
    rules: ["madda_normal", "madda_permissible", "madda_obligatory", "madda_necessary"],
  },
  {
    slug: "qalqalah",
    ar: "القلقلة",
    en: "Qalqalah",
    sumAr: "حروف «قطب جد» إذا سكنت، ومراتبها.",
    sumEn: "The letters of «qutb jad» when silent, and their degrees.",
    wiki: [
      {
        t: "القلقلة لغة: الاضطراب. واصطلاحًا: اضطراب المخرج عند النطق بالحرف ساكنا حتى يسمع له نبرة قوية. وحروفها خمسة: ق - ط - ب - ج - د، مجموعة في «قطب جد»، وخصت بهذه الحروف لأنها اجتمع فيها صفتا الشدة والجهر، فالجهر يمنع جري النفس، والشدة تمنع جري الصوت.",
        src: W.qalqala,
      },
      {
        t: "تقلقل الحروف السابقة إذا وردت ساكنة في وسط الكلمة أو في آخرها. ومراتبها: أقواها عند الساكن الموقوف عليه المشدد مثل {الحَقّ}، ثم الساكن الموقوف عليه غير المشدد مثل {فَوَاقٍ}، ثم الساكن الموصول مثل {يَقْبَلُ}.",
        src: W.qalqala,
      },
    ],
    matn: [
      { book: "jazariyya", section: "باب صفات الحروف" },
      { book: "jazariyya", section: "باب استعمال الحروف" },
    ],
    rules: ["qalaqah"],
  },
  {
    slug: "tafkhim",
    ar: "التفخيم والترقيق وأحكام الراء",
    en: "Heavy and light letters, and the ra",
    sumAr: "حروف التفخيم، وأحوال الألف واللام والراء.",
    sumEn: "The heavy letters, and when alif, lam and ra are heavy or light.",
    wiki: [
      {
        t: "التفخيم: هو تسمين صوت الحرف عند النطق به فيمتلئ الفم بصدى الحرف. والترقيق: هو تنحيف صوت الحرف عند النطق به فلا يمتلئ الفم بصدى الحرف.",
        src: W.tafkhim,
      },
      {
        t: "حروف التفخيم «خُصّ ضَغْطٍ قِظْ» وتسمَّى أيضًا حروف الاستعلاء، وتفخَّم هذه الحروف في جميع الأحوال والمواضع. وباقي الحروف تسمَّى حروف الاستفال وترقَّق، باستثناء الراء والألف واللام فإنها تفخَّم في بعض الحالات.",
        src: W.tafkhim,
      },
      {
        t: "الألف لا توصف بتفخيم ولا بترقيق، بل هي حرف تابع لما قبلها: فإن وقعت بعد حرف مفخم فخمت، مثل: (قال) و(طال)، وإن وقعت بعد حرف مرقق رققت، مثل: (كان) و(جاء).",
        src: W.tafkhim,
      },
      {
        t: "تفخيم اللام يكون فقط في لفظ الجلالة إذا وقعت بعد فتح، مثل (تالله)، أو بعد ضم، مثل (يعلمُ الله). وترقق في لفظ الجلالة إذا وقعت بعد كسر، مثل (بسم الله).",
        src: W.tafkhim,
      },
      {
        t: "تفخم الراء إذا كانت مفتوحة أو مضمومة، مثل: رَبّنا، رُزقنا، وإذا كانت ساكنة بعد فتح أو ضم، مثل: فاَرْتقب، الأمُورْ. وترقق إذا كانت مكسورة مثل: رِزقا، وإذا كانت ساكنة بعد ياء ساكنة مثل: خيْر، قديْر.",
        src: W.ra,
      },
    ],
    matn: [
      { book: "jazariyya", section: "باب الترقيق" },
      { book: "jazariyya", section: "باب الراءات" },
      { book: "jazariyya", section: "باب اللامات" },
    ],
    rules: [],
  },
  {
    slug: "waqf",
    ar: "الوقف والابتداء وهمزة الوصل",
    en: "Stopping, starting and hamzat al-wasl",
    sumAr: "أنواع الوقف، وكيف تبدأ بهمزة الوصل، والحروف التي لا تُنطق.",
    sumEn: "Kinds of stop, how to start with hamzat al-wasl, and silent letters.",
    wiki: [],
    matn: [
      { book: "jazariyya", section: "باب معرفة الوقف والابتداء" },
      { book: "jazariyya", section: "باب همز الوصل" },
      { book: "jazariyya", section: "باب الوقف على أواخر الكلم" },
    ],
    rules: ["ham_wasl", "slnt"],
  },
];

export const lessonOf = (slug: string) => LESSONS.find((l) => l.slug === slug);
export const matnSection = (book: MatnBook, t: string) => MATN[book].sections.find((s) => s.t === t);
export const wikiUrl = (title: string) =>
  `https://ar.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`;

/** Where each rule occurs in the Quran: [ayah key, word index], short ayahs of the last part first. */
export const EXAMPLES = examplesData as unknown as Record<string, [string, number][]>;
/** Every rule's name and one-line description (coloured rules and the two izhar rules). */
export const RULE_INFO = { ...RULES, ...EXTRA_RULES };
/** Rules that can be asked in the exercise: those with a colour of their own in the text. */
export const PRACTICE_RULES = Object.keys(RULES).filter((r) => EXAMPLES[r]?.length);
/** The surahs an example list refers to (for «surah · ayah» labels). */
export const surahsIn = (items: [string, number][]) => [
  ...new Set(items.map(([k]) => Number(k.split(":")[0]))),
];
