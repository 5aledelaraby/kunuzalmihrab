/**
 * Guides to the site's sections (pages/[locale]/guides/): how to use each one, for people searching
 * for these tools. They describe the site's own features only (no religious rulings), in Arabic and
 * English. The memorization articles live with that page (lib/hifz-articles.ts).
 */
import type { ArticleText } from "./hifz-articles";

export interface Guide {
  slug: string;
  /** The section the button opens. */
  open: string;
  date: string;
  ar: ArticleText;
  en: ArticleText;
}

export const GUIDES: Guide[] = [
  {
    slug: "read-quran-online",
    open: "/quran",
    date: "2026-12-12",
    ar: {
      title: "قراءة القرآن الكريم أونلاين بخط مصحف المدينة مع التفسير والتلاوة",
      description:
        "اقرأ القرآن بخط مصحف المدينة صفحة صفحة أو آية بآية، مع التفسير الميسّر والترجمات وألوان التجويد ومعنى كل كلمة والاستماع لكبار القرّاء.",
      lead: "قسم القرآن الكريم في كنوز المحراب مكان واحد للقراءة والاستماع والفهم: المصحف كما تراه في يدك، ومعه معاني الآيات والترجمات وتلاوة القارئ الذي تختاره.",
      blocks: [
        {
          h: "طريقتان للقراءة",
          ul: [
            "القراءة (المصحف): صفحات مصحف المدينة بخطه وسطوره، صفحة بعد صفحة.",
            "آية بآية: كل آية وحدها، ومعها ما تختاره من إضافات.",
          ],
        },
        {
          h: "إضافات تحت كل آية",
          ul: [
            "معاني الآيات: التفسير الميسّر أو غيره من التفاسير المتاحة.",
            "الترجمات: اختر حتى خمس ترجمات تظهر تحت كل آية.",
            "كلمة بكلمة: معنى كل كلمة، واضغط الكلمة لتسمع نطقها.",
            "ألوان التجويد: كل حكم بلونه، مع دليل الألوان.",
          ],
        },
        {
          h: "الاستماع",
          ul: [
            "اختر القارئ والرواية، واضغط تشغيل للسورة كلها أو «استمع من هنا» من أي آية.",
            "تُضاء الآية التي تُتلى، ويظهر زر يعيدك إليها إن ابتعدت.",
            "المشغّل يبقى معك وأنت تتنقّل بين صفحات الموقع.",
          ],
        },
        {
          h: "راحة القراءة",
          ul: [
            "تفتح صفحات القرآن بألوان القراءة الهادئة المريحة للعين، ويمكنك اختيار الفاتح أو الداكن.",
            "كبّر الخط أو صغّره، واختر الرسم العثماني أو الإملائي.",
            "اضغط أي آية في المصحف لتستمع منها أو تشاركها صورة جاهزة.",
          ],
        },
      ],
      cta: "افتح القرآن الكريم",
      keywords: [
        "قراءة القرآن أونلاين",
        "مصحف المدينة",
        "القرآن مع التفسير",
        "القرآن بالتجويد الملون",
        "استماع القرآن",
      ],
    },
    en: {
      title: "Read the Quran online in the Madani Mushaf script, with tafsir and recitation",
      description:
        "Read the Quran page by page in the Madani Mushaf script or ayah by ayah, with tafsir, translations, tajweed colours, word meanings and recitation.",
      lead: "The Quran section of Kunuz Al Mihrab is one place to read, listen and understand: the mushaf as you hold it, with the meanings, translations and the recitation you choose.",
      blocks: [
        {
          h: "Two ways to read",
          ul: [
            "Reading (mushaf): the Madani Mushaf's pages, in its script and lines.",
            "Ayah by ayah: each ayah on its own, with the extras you pick.",
          ],
        },
        {
          h: "Extras under each ayah",
          ul: [
            "Meanings: Al-Muyassar or another available tafsir.",
            "Translations: up to five under each ayah.",
            "Word by word: each word's meaning; tap a word to hear it.",
            "Tajweed colours: each rule in its colour, with a key.",
          ],
        },
        {
          h: "Listening",
          ul: [
            "Choose a reciter and press play for the surah, or «Listen from here» from any ayah.",
            "The ayah being recited lights up.",
            "The player stays with you across the site.",
          ],
        },
        {
          h: "Comfort",
          ul: [
            "Quran pages open in calm reading colours; light and dark are choices too.",
            "Change the text size, and the Uthmani or simple script.",
            "Tap an ayah in the mushaf to listen from it or share it as a picture.",
          ],
        },
      ],
      cta: "Open the Quran",
      keywords: ["read Quran online", "Madani Mushaf", "Quran with tafsir", "tajweed colour Quran"],
    },
  },
  {
    slug: "khatma-planner",
    open: "/khatma",
    date: "2026-12-12",
    ar: {
      title: "ختمة القرآن: خطة يومية تقسّم المصحف على الأيام",
      description:
        "اختر عدد الأيام التي تريد أن تختم فيها القرآن، فتُقسّم صفحات المصحف الـ٦٠٤ على الأيام بالتساوي، ويظهر لك وِرد كل يوم وتقدّمك.",
      lead: "صفحة الختمة ترتّب لك قراءة المصحف كاملًا في المدة التي تختارها، وتتابع معك ما قرأت.",
      blocks: [
        {
          h: "كيف تبدأ؟",
          ol: [
            "افتح «ختمة القرآن».",
            "اختر عدد الأيام: ٣، ٧، ١٠، ١٥، ٢٠، ٣٠، ٦٠ أو ٩٠ يومًا.",
            "تُقسَّم صفحات المصحف على الأيام بالتساوي، ويظهر لك وِرد اليوم.",
            "افتح وِرد اليوم واقرأ، ثم علّم عليه أنك أتممته.",
          ],
        },
        {
          h: "متابعة الختمة",
          ul: [
            "ترى كل الأيام وما أتممت منها.",
            "يُحفظ تقدّمك على جهازك.",
            "ختمة الشهر (٣٠ يومًا) نحو ٢٠ صفحة في اليوم.",
          ],
        },
      ],
      cta: "ابدأ ختمتك",
      keywords: ["ختمة القرآن", "جدول ختم القرآن", "ختم القرآن في شهر", "ورد يومي من القرآن"],
    },
    en: {
      title: "Finish the Quran: a daily plan that splits the mushaf across the days",
      description:
        "Pick how many days you want to finish the Quran in; the 604 mushaf pages are split evenly and each day's portion and your progress are shown.",
      lead: "The khatma page plans reading the whole mushaf in the time you choose, and follows what you have read.",
      blocks: [
        {
          h: "How to start",
          ol: [
            "Open «Finish the Quran».",
            "Pick the days: 3, 7, 10, 15, 20, 30, 60 or 90.",
            "The pages are split evenly and today's portion appears.",
            "Open it, read, and mark it done.",
          ],
        },
        {
          h: "Following it",
          ul: [
            "See every day and which are done.",
            "Your progress stays on your device.",
            "A month (30 days) is about 20 pages a day.",
          ],
        },
      ],
      cta: "Start your khatma",
      keywords: ["Quran khatma planner", "finish the Quran in a month", "daily Quran reading plan"],
    },
  },
  {
    slug: "ayah-video-maker",
    open: "/media",
    date: "2026-12-12",
    ar: {
      title: "صنع فيديو وصور للآيات بصوت القارئ لمشاركتها",
      description:
        "اصنع فيديو للآيات بصوت قارئك المفضل وخط مصحف المدينة، أو صورة جاهزة لأي آية، وشاركها على واتساب وفيسبوك وإنستغرام.",
      lead: "تستطيع مشاركة أي آية صورةً جاهزة بلمسة، أو صنع فيديو بالتلاوة تُضاء فيه الكلمة التي تُقرأ، كل ذلك على جهازك أنت.",
      blocks: [
        {
          h: "صورة جاهزة بلمسة",
          ol: [
            "افتح المصحف واضغط أي آية.",
            "اضغط «شارك»، فتظهر الآية في تصميم كنوز المحراب: داخل محراب مضيء بخط المصحف.",
            "اضغط «شارك الصورة» لترسلها مباشرة، أو «تحميل».",
          ],
        },
        {
          h: "فيديو بصوت القارئ",
          ol: [
            "افتح «فيديو الآيات»، أو اضغط «فيديو بصوت القارئ» من لوحة المشاركة.",
            "اختر السورة والآيات (حتى ٢٠ آية) والقارئ.",
            "اختر الشكل: طولي للحالات والستوري، أو مربع، أو عرضي.",
            "اضغط تنزيل الفيديو، واترك الصفحة مفتوحة حتى ينتهي.",
          ],
          p: ["يمكنك إظهار الترجمة تحت الآية، وتلوين الكلمة التي تُتلى، واختيار الخلفية ولون النص."],
        },
      ],
      cta: "اصنع فيديو آية",
      keywords: [
        "فيديو آيات قرآنية",
        "تصميم آيات للانستقرام",
        "صور آيات قرآنية",
        "حالات واتس قرآن",
        "صانع فيديو القرآن",
      ],
    },
    en: {
      title: "Make videos and pictures of ayahs with the recitation, to share",
      description:
        "Make a video of ayahs with your favourite reciter in the Madani Mushaf script, or a ready picture of any ayah, and share it anywhere.",
      lead: "Share any ayah as a ready picture in one tap, or make a video with the recitation where the word being recited lights up, all on your own device.",
      blocks: [
        {
          h: "A picture in one tap",
          ol: [
            "Open the mushaf and tap an ayah.",
            "Press «Share»: the ayah appears in the Kunuz Al Mihrab design, inside a lit mihrab.",
            "Press «Share the picture», or «Download».",
          ],
        },
        {
          h: "A video with the recitation",
          ol: [
            "Open «Ayah videos», or «Video with the recitation» from the share sheet.",
            "Choose the surah, ayahs (up to 20) and reciter.",
            "Choose portrait, square or landscape.",
            "Download the video and keep the page open until it ends.",
          ],
          p: [
            "Show a translation under the ayah, highlight the word being recited, and pick the background and text colour.",
          ],
        },
      ],
      cta: "Make an ayah video",
      keywords: ["Quran video maker", "Quran verse images", "ayah video with recitation"],
    },
  },
  {
    slug: "quran-radio",
    open: "/radio",
    date: "2026-12-12",
    ar: {
      title: "إذاعة القرآن الكريم أونلاين: تلاوات بلا توقف",
      description:
        "استمع إلى إذاعة القرآن الكريم أونلاين: اختر محطة قارئ أو تلاوات منوّعة، فتُشغّل السور وحدها بلا توقف وبترتيب عشوائي.",
      lead: "إذا أردت أن يبقى القرآن في بيتك أو عملك دون أن تختار كل مرة، فالإذاعة تشغّل التلاوات وحدها.",
      blocks: [
        {
          h: "كيف تعمل؟",
          ul: [
            "«تلاوات منوّعة»: قرّاء وسور مختلفة، واحدة تلو الأخرى.",
            "محطات القرّاء: سور قارئ واحد بترتيب عشوائي.",
            "تستمر التلاوة وأنت تتنقل في الموقع أو تقفل الشاشة.",
          ],
        },
      ],
      cta: "شغّل الإذاعة",
      keywords: ["إذاعة القرآن الكريم", "راديو القرآن أونلاين", "قرآن بدون توقف", "تلاوات متواصلة"],
    },
    en: {
      title: "Quran radio online: recitation without end",
      description:
        "Listen to Quran radio online: pick a reciter's station or a mixed one, and surahs play on their own, shuffled, without end.",
      lead: "To keep the Quran playing at home or at work without choosing each time, the radio plays recitations on its own.",
      blocks: [
        {
          h: "How it works",
          ul: [
            "«Mixed recitations»: different reciters and surahs, one after another.",
            "Reciter stations: one reciter's surahs, shuffled.",
            "It keeps playing as you move around the site.",
          ],
        },
      ],
      cta: "Play the radio",
      keywords: ["Quran radio online", "non-stop Quran", "Quran recitation radio"],
    },
  },
  {
    slug: "adhkar-counter",
    open: "/adhkar",
    date: "2026-12-12",
    ar: {
      title: "عدّاد الأذكار والسبحة الإلكترونية",
      description: "عدّاد للأذكار اليومية مع مصدر كل ذكر وعدده، وسبحة إلكترونية تحفظ عدّك على جهازك.",
      lead: "صفحة الأذكار تعدّ لك وأنت تذكر، فلا تنشغل بالحساب.",
      blocks: [
        {
          h: "ما فيها",
          ul: [
            "أذكار اليوم، ولكل ذكر عدده ومصدره.",
            "اضغط الذكر لتعدّ، ويُعلَّم حين تُكمل عدده.",
            "سبحة إلكترونية تعدّ تسبيحك.",
            "يُحفظ عدّ كل يوم على جهازك.",
          ],
        },
      ],
      cta: "افتح الأذكار",
      keywords: ["عداد الأذكار", "سبحة إلكترونية", "أذكار يومية", "عداد تسبيح"],
    },
    en: {
      title: "Adhkar counter and digital tasbih",
      description:
        "A counter for daily adhkar with each one's source and count, and a digital tasbih that keeps your count on your device.",
      lead: "The adhkar page counts for you, so you need not keep count yourself.",
      blocks: [
        {
          h: "What it has",
          ul: [
            "Daily adhkar, each with its count and source.",
            "Tap to count; it is marked once its count is complete.",
            "A digital tasbih that counts for you.",
            "Each day's count stays on your device.",
          ],
        },
      ],
      cta: "Open the adhkar",
      keywords: ["adhkar counter", "digital tasbih", "dhikr counter"],
    },
  },
  {
    slug: "quran-search",
    open: "/search",
    date: "2026-12-12",
    ar: {
      title: "البحث في القرآن الكريم بكلمة أو عبارة بالتشكيل أو بدونه",
      description:
        "ابحث عن أي كلمة أو عبارة في القرآن الكريم، بالتشكيل أو بدونه، أو بعبارة مطابقة، مع البحث في ترجمات المعاني واقتراحات وعمليات بحث أخيرة.",
      lead: "تذكر كلمات من آية ولا تذكر موضعها؟ اكتبها في البحث، أو اقرأها بصوتك في صفحة الحفظ.",
      blocks: [
        {
          h: "طرق البحث",
          ul: [
            "اكتب الكلمة بالتشكيل أو بدونه.",
            "«عبارة مطابقة» لتجد الكلمات بترتيبها.",
            "يشمل البحث نص القرآن وترجمات معانيه.",
            "تظهر لك اقتراحات وآخر ما بحثت عنه.",
          ],
        },
        {
          h: "البحث بالصوت",
          p: ["في صفحة الحفظ، «اعرف الآية بصوتك»: اقرأ آية أو جزءًا منها، فيدلّك الموقع على موضعها."],
        },
      ],
      cta: "ابحث في القرآن",
      keywords: ["البحث في القرآن", "البحث عن آية", "محرك بحث قرآني", "ابحث عن آية بكلمة"],
    },
    en: {
      title: "Search the Quran by a word or phrase, with or without vowel marks",
      description:
        "Search any word or phrase in the Quran, with or without vowel marks or as an exact phrase, including the translations of its meanings.",
      lead: "Remember words of an ayah but not where it is? Type them in search, or recite them on the memorization page.",
      blocks: [
        {
          h: "Ways to search",
          ul: [
            "Type with or without vowel marks.",
            "«Exact phrase» finds the words in order.",
            "Search covers the Quran text and translations of its meanings.",
            "Suggestions and your recent searches appear.",
          ],
        },
        {
          h: "By voice",
          p: [
            "On the memorization page, «Identify an ayah by voice»: recite it and the page finds where it is.",
          ],
        },
      ],
      cta: "Search the Quran",
      keywords: ["Quran search", "find an ayah", "search Quran by word"],
    },
  },
];
