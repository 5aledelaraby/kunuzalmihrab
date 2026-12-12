/**
 * Articles on the memorization page (pages/[locale]/hifz/[slug].astro): how to use each of its
 * parts, written for people searching for Quran memorization, recitation checking (تسميع) and
 * review online. They describe the page's own features only (no religious rulings), in Arabic and
 * English (the full languages).
 */
export interface Block {
  h?: string;
  p?: string[];
  ul?: string[];
  ol?: string[];
}
export interface ArticleText {
  /** The title (h1 and the page title). */
  title: string;
  /** The search result description (about 150 characters). */
  description: string;
  lead: string;
  blocks: Block[];
  faq?: [string, string][];
  /** The button that opens the page in the matching way. */
  cta: string;
  keywords: string[];
}
export interface HifzArticle {
  slug: string;
  /** The way of reciting the button opens («?mode=»), and the tab. */
  open: { mode?: string; tab?: string };
  date: string;
  ar: ArticleText;
  en: ArticleText;
}

const NOTE_AR = "صفحة الحفظ مساعد ذاتي للتدريب، وليست بديلًا عن شيخ في مراجعة التجويد.";
const NOTE_EN =
  "The memorization page is a self-study aid for practice, not a replacement for a teacher in checking tajweed.";

export const HIFZ_ARTICLES: HifzArticle[] = [
  {
    slug: "guide",
    open: {},
    date: "2026-12-12",
    ar: {
      title: "حفظ القرآن وتسميعه أونلاين مجانًا: دليل كل مزايا صفحة الحفظ",
      description:
        "تحفيظ القرآن أونلاين مجانًا: احفظ بالاستماع والتكرار، وسمّع بصوتك ليكشف الذكاء الاصطناعي أخطاءك كلمة بكلمة، واختبر حفظك، وراجع في موعدك.",
      lead: "صفحة الحفظ في كنوز المحراب مكان واحد لمن يحفظ القرآن الكريم بنفسه: تحفظ بالاستماع والتكرار، ثم تسمّع حفظك بصوتك أو بإخفاء الكلمات، وتراجع ما حفظته في موعده، وتتابع خطتك وتقدّمك. كل ذلك مجانًا ومن غير تسجيل حساب، على الجوال والكمبيوتر.",
      blocks: [
        {
          h: "١. احفظ: الاستماع والتكرار",
          ul: [
            "اختر آيات من سورة أو صفحة كاملة من المصحف، واختر القارئ الذي تحب.",
            "حدّد عدد تكرار كل آية (حتى ٢٠ مرة) وعدد تكرار المقطع كله، أو التكرار بلا توقف.",
            "طريقة «الربط التراكمي»: الآية الأولى، ثم الأولى والثانية، ثم الثلاث الأولى… حتى يترابط المقطع.",
            "وقت بعد كل آية لترديدها بعد الشيخ، وسرعة التلاوة، والنص ظاهرًا أو بأول كلمة أو مخفيًا.",
          ],
        },
        {
          h: "٢. سمّع: خمس طرق لاختبار حفظك",
          ul: [
            "التسميع المباشر بالصوت: اقرأ المقطع كله من حفظك، فتظهر الكلمات وأنت تقرأ: الصحيح بالأخضر، والخطأ بالأحمر، والناقص بالبرتقالي.",
            "اكشف بالضغط: النص مخفي كله أو بعضه، تضغط الكلمة لتكشفها، ثم تقيّم حفظك لكل آية.",
            "آية آية بالصوت: تسمّع آية، فترى كل كلمة صحيحة أو ناقصة، مع أحكام التجويد في الآية ونطق الشيخ لكل كلمة.",
            "بالكتابة: تكتب الآية من حفظك ثم تتحقق منها.",
            "تمارين: أكمل الآية، والآية التالية، والكلمة الناقصة، ورتّب الكلمات، وفي أي سورة، والإجابات الخاطئة من الآيات المتشابهة.",
          ],
          p: ["وزر «من موضع عشوائي» يختار لك ثلاث آيات مما حفظت لتكمل منها، كما يسألك الشيخ من أي موضع."],
        },
        {
          h: "٣. راجع: كل آية في موعدها",
          p: [
            "كل آية تسمّعها تأخذ موعد مراجعة: كلما أتقنتها تباعد موعدها، وإن أخطأت فيها عادت إليك في اليوم التالي. تبويب «راجع» يجمع لك ما استحق مراجعته اليوم، ومعه أضعف الآيات عندك.",
          ],
        },
        {
          h: "٤. تقدّمي: أخطاؤك وجلساتك وأوسمتك",
          ul: [
            "أرقام سريعة: الآيات المحفوظة، ونسبة الصحة، وعدد الجلسات ودقائقها، وأطول مواظبة.",
            "خريطة حفظك: كل سور القرآن، وكل سورة ممتلئة بقدر ما حفظت منها، وأيام نشاطك في آخر ١٨ أسبوعًا.",
            "خريطة أخطائك: أكثر الآيات والكلمات التي تخطئ فيها، مع صوتك عند كل خطأ.",
            "سجل الجلسات وتسجيلاتها، وتسجيل تسميع خارج الموقع (في الحلقة أو المسجد).",
            "أوسمة تشجّعك على المواظبة.",
          ],
        },
        {
          h: "٥. خطتي: هدف ووِرد يومي",
          p: [
            "اختر جزءًا أو سورة، والمقدار كل يوم بالآيات أو بالصفحات، والترتيب من أول المقطع أو من آخره كترتيب الكتّاب في جزء عمّ، وموعدًا لإتمامه إن شئت. يظهر لك وِرد كل يوم، ويمكنك إضافة تذكير يومي إلى تقويم هاتفك وطباعة تقرير بتقدّمك.",
          ],
        },
        {
          h: "مزايا أخرى",
          ul: [
            "الآيات المتشابهة: بجانب كل آية لها شبيه زر يعرض الآيات التي تشبهها، والكلمات المختلفة ملوّنة.",
            "اعرف الآية بصوتك: اقرأ آية أو جزءًا منها فيدلّك الموقع على موضعها، ثم احفظ من هناك.",
            "شكل مصحف المدينة: الكلمات بخط المصحف وعلى سطوره، أو نص عادي إن فضّلت.",
            "ملفات لأكثر من شخص على الجهاز نفسه، كأفراد الأسرة، لكلٍّ تقدّمه.",
            "التقدّم محفوظ على جهازك، مع نسخة احتياطية في ملف لتنقله إلى جهاز آخر.",
            "شارك نتيجتك وتسجيلك مع من تحب.",
          ],
        },
        { p: [NOTE_AR] },
      ],
      faq: [
        ["هل صفحة الحفظ مجانية؟", "نعم، كل مزاياها مجانية ومن غير تسجيل حساب."],
        [
          "هل تعمل على الجوال؟",
          "نعم، على الجوال والكمبيوتر من المتصفح، والتسميع بالصوت يحتاج إذن الميكروفون.",
        ],
        [
          "هل تصحّح التجويد؟",
          "لا. التسميع بالصوت يقارن الكلمات التي قرأتها بالآيات، ولا يحكم على أحكام التجويد.",
        ],
      ],
      cta: "افتح صفحة الحفظ",
      keywords: [
        "حفظ القرآن",
        "تحفيظ القرآن أونلاين",
        "تسميع القرآن",
        "تسميع القرآن بالصوت",
        "تصحيح حفظ القرآن",
        "اختبار حفظ القرآن",
        "مراجعة حفظ القرآن",
        "موقع تحفيظ القرآن مجانا",
      ],
    },
    en: {
      title: "Memorize and recite the Quran online for free: every feature of the memorization page",
      description:
        "Memorize the Quran online for free: listen and repeat, recite aloud while AI marks each word right or wrong, test yourself, and review on time.",
      lead: "The memorization page of Kunuz Al Mihrab is one place for anyone memorizing the Quran on their own: memorize by listening and repeating, then test yourself aloud or by hiding words, review what you know on time, and follow your plan and progress. Free, with no account, on phone and computer.",
      blocks: [
        {
          h: "1. Memorize: listen and repeat",
          ul: [
            "Choose ayahs of a surah or a whole mushaf page, and a reciter.",
            "Repeat each ayah up to 20 times and the whole passage as often as you like, or without end.",
            "«Linking»: ayah 1, then 1–2, then 1–3… until the passage holds together.",
            "A pause after each ayah to repeat after the reciter, the speed, and the text shown, hinted or hidden.",
          ],
        },
        {
          h: "2. Recite: five ways to test yourself",
          ul: [
            "Live recitation: recite the whole passage from memory; words appear as you go, right in green, wrong in red, skipped in orange.",
            "Tap to reveal: all or some of the text hidden; tap a word to reveal it, then rate each ayah.",
            "Ayah by ayah aloud: each word marked right or missing, with the ayah's tajweed rules and the reciter's pronunciation of each word.",
            "By typing: type the ayah from memory and check it.",
            "Exercises: finish the ayah, the next ayah, the missing word, word order, and which surah, with wrong answers from similar ayahs.",
          ],
          p: ["«From a random place» picks three ayahs you know for you to go on from, as a teacher would."],
        },
        {
          h: "3. Review: each ayah on its day",
          p: [
            "Every ayah you recite gets a review date: the better you know it, the further away it moves; a mistake brings it back the next day. The Review tab gathers what is due today, with your weakest ayahs.",
          ],
        },
        {
          h: "4. Progress: mistakes, sessions and badges",
          ul: [
            "Key figures: ayahs memorized, accuracy, sessions and minutes, best streak.",
            "Your memorization map: every surah, each filled as far as you know it, and your active days over 18 weeks.",
            "Your mistakes: the ayahs and words you miss most, with your voice at each mistake.",
            "Your sessions and their recordings, and recitations done elsewhere (a class or mosque).",
            "Badges that encourage you to keep going.",
          ],
        },
        {
          h: "5. My plan: a goal and a daily portion",
          p: [
            "Choose a juz or surah, how much a day in ayahs or pages, the order (from the start, or from the end as children learn Juz Amma) and a date to finish by. Each day's portion appears; add a daily reminder to your calendar and print a progress report.",
          ],
        },
        {
          h: "More",
          ul: [
            "Similar ayahs: next to each ayah that has a look-alike, a button shows them with the differing words coloured.",
            "Identify an ayah by voice: recite it and the page finds where it is.",
            "The look of the Madani Mushaf: the words in the mushaf's script and on its lines, or plain text.",
            "Profiles for more than one person on the same device, each with their own progress.",
            "Progress kept on your device, with a backup file to move it to another.",
            "Share your result and your recording.",
          ],
        },
        { p: [NOTE_EN] },
      ],
      faq: [
        ["Is the memorization page free?", "Yes, every feature is free and needs no account."],
        [
          "Does it work on a phone?",
          "Yes, in the browser on phones and computers; reciting aloud needs microphone permission.",
        ],
        [
          "Does it check tajweed?",
          "No. Reciting aloud compares the words you said with the ayahs; it does not judge tajweed.",
        ],
      ],
      cta: "Open the memorization page",
      keywords: [
        "memorize Quran online",
        "Quran memorization app",
        "Quran recitation checker",
        "hifz",
        "test Quran memorization",
        "Quran revision",
      ],
    },
  },
  {
    slug: "recite-aloud",
    open: { mode: "live", tab: "test" },
    date: "2026-12-12",
    ar: {
      title: "تسميع القرآن بالصوت أونلاين: سمّع حفظك واعرف أخطاءك كلمة بكلمة",
      description:
        "سمّع القرآن من حفظك بصوتك، فيكشف الذكاء الاصطناعي الكلمة الصحيحة والخطأ والناقصة وأنت تقرأ، ويحفظ صوتك عند كل خطأ لتراجعه. مجانًا.",
      lead: "التسميع المباشر يسمعك وأنت تقرأ المقطع من حفظك، فتظهر الكلمات واحدة بعد واحدة، ويتلوّن الخطأ فورًا. كأن معك من يتابعك وأنت تسمّع، في أي وقت.",
      blocks: [
        {
          h: "كيف تبدأ؟",
          ol: [
            "افتح صفحة الحفظ واختر السورة والآيات (أو صفحة من المصحف).",
            "افتح «سمّع» واختر «التسميع المباشر»، ثم «ابدأ التسميع».",
            "اضغط الميكروفون واسمح للموقع باستخدامه، ثم اقرأ بصوت واضح.",
            "اضغط «إنهاء» حين تنتهي لتظهر نتيجتك.",
          ],
        },
        {
          h: "ماذا تعني الألوان؟",
          ul: [
            "الأخضر: كلمة قرأتها صحيحة.",
            "الأحمر: كلمة قرأتها بغير لفظها. اضغطها بعد الانتهاء لترى ما سُمع منك.",
            "البرتقالي: كلمة تجاوزتها.",
            "البنفسجي: كلمة كشفتها بـ«لمحة» حين نسيتها.",
          ],
        },
        {
          h: "خيارات تناسب طريقتك",
          ul: [
            "ما يُخفى: كل الكلمات، أو كلمات عشوائية بنسبة تختارها، أو كل الكلمة إلا أول حرف، أو لا شيء لتقرأ مع النص.",
            "«توقّف عند أول خطأ حتى أصحّحه»: لا يظهر ما بعده حتى تعيد الكلمة صحيحة.",
            "«لمحة» تكشف الكلمة التالية إن توقفت، و«إيقاف مؤقت» إن احتجت.",
            "التعرّف على الصوت بالذكاء الاصطناعي (الأدق)، أو بالمتصفح (الأسرع).",
            "شكل مصحف المدينة أو نص عادي، وإخفاء أرقام الآيات إن شئت.",
          ],
        },
        {
          h: "بعد الانتهاء",
          p: [
            "ترى عدد الآيات الصحيحة والكلمات، وكل خطأ مع مقطع من صوتك عنده لتسمعه، وتسجيل الجلسة كلها. ويمكنك إعادة الآيات التي أخطأت فيها مباشرة، ومشاركة نتيجتك وتسجيلك. وتُحفظ أخطاؤك في «تقدّمي» لتعرف أكثر الكلمات التي تتكرر فيها.",
          ],
        },
        {
          h: "آية آية مع أحكام التجويد",
          p: [
            "إن أردت التمهّل، اختر «بصوتي» لتسمّع آية آية: تضغط الميكروفون وتقرأ الآية، فترى كل كلمة صحيحة أو ناقصة، وتقارن تسجيلك بتلاوة الشيخ، وتفتح أحكام التجويد في الآية وتسمع نطق الشيخ لأي كلمة بالضغط عليها.",
          ],
        },
        {
          h: "لنتيجة أدق",
          ul: [
            "اقرأ في مكان هادئ وقريبًا من الميكروفون.",
            "اقرأ بصوت واضح، ولا بأس بالتوقف بين الآيات.",
            "أوقف أي صوت آخر يعمل على الجهاز.",
          ],
        },
        { p: [NOTE_AR] },
      ],
      faq: [
        [
          "هل التسميع بالصوت يصحّح التجويد؟",
          "لا. هو يقارن الكلمات التي قرأتها بكلمات الآيات، ولا يحكم على المدود والغنن ومخارج الحروف.",
        ],
        ["هل أحتاج إلى حساب؟", "لا، افتح الصفحة وابدأ مباشرة."],
        ["هل يعمل على الآيفون والأندرويد؟", "نعم، من المتصفح بعد السماح باستخدام الميكروفون."],
      ],
      cta: "ابدأ التسميع بالصوت",
      keywords: [
        "تسميع القرآن بالصوت",
        "تسميع القرآن اونلاين",
        "تصحيح التلاوة بالذكاء الاصطناعي",
        "تسميع الحفظ",
        "اكتشاف أخطاء الحفظ",
        "تطبيق تسميع القرآن",
      ],
    },
    en: {
      title: "Recite the Quran aloud online: check your memorization word by word",
      description:
        "Recite the Quran from memory aloud and AI marks each word right, wrong or skipped as you go, keeping your voice at each mistake to review. Free.",
      lead: "Live recitation listens as you recite a passage from memory: the words appear one by one and a mistake shows at once, like having someone follow along whenever you recite.",
      blocks: [
        {
          h: "How to start",
          ol: [
            "Open the memorization page and choose a surah and ayahs (or a mushaf page).",
            "Open «Recite», choose «Live recitation», then «Start reciting».",
            "Press the microphone, allow it, and recite clearly.",
            "Press «Finish» when you are done to see your result.",
          ],
        },
        {
          h: "What the colours mean",
          ul: [
            "Green: a word recited right.",
            "Red: a word said differently; tap it afterwards to see what was heard.",
            "Orange: a word skipped.",
            "Purple: a word revealed with «Peek» when you forgot it.",
          ],
        },
        {
          h: "Options to suit you",
          ul: [
            "What is hidden: every word, a share of random words, all but the first letter, or nothing to read along.",
            "«Stop at the first mistake until I put it right».",
            "«Peek» shows the next word, and «Pause» when you need it.",
            "Speech recognition by AI (more accurate) or by the browser (faster).",
            "The look of the Madani Mushaf or plain text, and the ayah numbers hidden if you like.",
          ],
        },
        {
          h: "Afterwards",
          p: [
            "You see the ayahs and words right, each mistake with a clip of your voice, and the whole session's recording. Recite the missed ayahs again at once, and share your result and recording. Your mistakes are kept in «Progress» so you see the words you miss most.",
          ],
        },
        {
          h: "Ayah by ayah, with tajweed",
          p: [
            "To take it slowly, choose «My voice»: recite one ayah at a time, see each word right or missing, compare your recording with the reciter, and open the ayah's tajweed rules; tap any word to hear the reciter say it.",
          ],
        },
        {
          h: "For a better result",
          ul: [
            "Recite somewhere quiet, close to the microphone.",
            "Recite clearly; pausing between ayahs is fine.",
            "Stop any other sound on the device.",
          ],
        },
        { p: [NOTE_EN] },
      ],
      faq: [
        [
          "Does reciting aloud check tajweed?",
          "No. It compares the words you said with the ayahs' words; it does not judge elongation, nasalization or articulation.",
        ],
        ["Do I need an account?", "No, open the page and start."],
        ["Does it work on iPhone and Android?", "Yes, in the browser once the microphone is allowed."],
      ],
      cta: "Start reciting aloud",
      keywords: [
        "Quran recitation checker",
        "recite Quran online",
        "Quran memorization test aloud",
        "AI Quran recitation",
        "check Quran memorization",
      ],
    },
  },
  {
    slug: "hide-and-reveal",
    open: { mode: "reveal", tab: "test" },
    date: "2026-12-12",
    ar: {
      title: "اختبار حفظ القرآن بإخفاء الكلمات والآيات: اكشف بالضغط وقيّم حفظك",
      description:
        "اختبر حفظك للقرآن بإخفاء الآيات أو كلمات عشوائية أو كل الكلمة إلا أول حرف، واكشف بالضغط، وقيّم كل آية لتُرتَّب مراجعتك.",
      lead: "«اكشف بالضغط» يخفي النص كله أو بعضه، فتقرأ من حفظك، وتضغط الكلمة التي نسيتها لتكشفها، ثم تقيّم حفظك لكل آية. لا يحتاج ميكروفونًا، فيصلح في أي مكان.",
      blocks: [
        {
          h: "ما الذي يُخفى؟",
          ul: [
            "كل الكلمات: الاختبار الكامل.",
            "كلمات عشوائية: ١٠٪ أو ٢٠٪ أو ٣٠٪ أو ٥٠٪ أو ٧٠٪ من الكلمات، وتتغير مع كل «أخفِ من جديد».",
            "كل الكلمة إلا أول حرف: تلميح خفيف يذكّرك بالكلمة.",
            "لا شيء: للقراءة والمراجعة بالنظر.",
          ],
        },
        {
          h: "كيف يظهر المخفي؟",
          ul: [
            "فراغ مكان الكلمة، أو «ظل خفيف» تُرى منه هيئة الكلمة دون حروفها.",
            "ضغطة واحدة تكشف الكلمة، وضغطتان سريعتان تكشفان الآية كلها، ويمكن جعل الضغطة تكشف الآية دائمًا.",
            "اضغط رقم الآية لتكشفها كلها.",
            "خيار لإخفاء أرقام الآيات، وخيار لإظهار أول كلمة من كل آية.",
          ],
        },
        {
          h: "قيّم حفظك لكل آية",
          p: ["حين تنكشف الآية يسألك الموقع: كيف كان حفظك لها؟ وتقييمك يحدد موعد مراجعتها:"],
          ul: [
            "نسيتها: تعود إليك غدًا.",
            "صعبة: تعود إليك قبل موعدها المعتاد.",
            "جيدة: تتباعد مراجعتها خطوة.",
            "سهلة: تتباعد مراجعتها خطوتين.",
          ],
        },
        {
          h: "تدرّج في الاختبار",
          p: [
            "يمكنك أن تبدأ بإخفاء جزء قليل من الكلمات بظل خفيف، ثم تزيد النسبة، ثم تخفي الكلمات كلها. وحين تطمئن إلى حفظك انتقل إلى التسميع المباشر بصوتك.",
          ],
        },
        {
          h: "بشكل مصحف المدينة",
          p: [
            "يظهر المقطع بخط مصحف المدينة وعلى سطوره وصفحاته، فتحفظ الآيات في مواضعها كما تراها في مصحفك، ويمكنك اختيار النص العادي.",
          ],
        },
        { p: [NOTE_AR] },
      ],
      cta: "اختبر حفظك الآن",
      keywords: [
        "اختبار حفظ القرآن",
        "إخفاء الآيات للحفظ",
        "اختبار الحفظ بإخفاء الكلمات",
        "مراجعة الحفظ",
        "تثبيت حفظ القرآن",
      ],
    },
    en: {
      title: "Test your Quran memorization by hiding words and ayahs: tap to reveal and rate",
      description:
        "Test your Quran memorization by hiding ayahs, random words, or all but the first letter; tap to reveal and rate each ayah to schedule its review.",
      lead: "«Tap to reveal» hides all or some of the text: recite from memory, tap a word you forgot to reveal it, then rate how well you knew each ayah. No microphone needed, so it works anywhere.",
      blocks: [
        {
          h: "What is hidden",
          ul: [
            "Every word: the full test.",
            "Random words: 10, 20, 30, 50 or 70% of the words, different each time you «Hide again».",
            "All but the first letter: a light hint.",
            "Nothing: to read and review by sight.",
          ],
        },
        {
          h: "How hidden words show",
          ul: [
            "A blank, or a «light shadow» that shows the word's shape without its letters.",
            "One tap reveals a word, two quick taps the whole ayah; a tap can be set to reveal the ayah.",
            "Tap the ayah number to reveal it all.",
            "Hide the ayah numbers, or show the first word of each ayah.",
          ],
        },
        {
          h: "Rate each ayah",
          p: [
            "Once an ayah is uncovered, the page asks how well you knew it; your rating sets its next review:",
          ],
          ul: [
            "Forgot it: back tomorrow.",
            "Hard: back sooner than usual.",
            "Good: one step further.",
            "Easy: two steps further.",
          ],
        },
        {
          h: "Step by step",
          p: [
            "Start with a few words hidden under a light shadow, hide more, then hide every word. When you are sure, move on to live recitation aloud.",
          ],
        },
        {
          h: "In the look of the Madani Mushaf",
          p: [
            "The passage appears in the Madani Mushaf's script, lines and pages, so you learn each ayah where you see it in your mushaf; plain text is a choice too.",
          ],
        },
        { p: [NOTE_EN] },
      ],
      cta: "Test yourself now",
      keywords: [
        "test Quran memorization",
        "hide ayahs to memorize",
        "Quran memorization quiz",
        "Quran revision",
      ],
    },
  },
  {
    slug: "listen-and-repeat",
    open: { tab: "learn" },
    date: "2026-12-12",
    ar: {
      title: "طريقة حفظ القرآن بالاستماع والتكرار والربط",
      description:
        "احفظ القرآن بالاستماع لقارئك المفضل وتكرار كل آية، والربط التراكمي بين الآيات، ووقت لترديدك بعد الشيخ، ثم سمّع ما حفظته مباشرة.",
      lead: "تبويب «احفظ» يكرر عليك الآيات بصوت القارئ الذي تختاره، بالطريقة والعدد اللذين تحددهما، حتى تثبت في ذهنك، ثم تنتقل إلى التسميع بضغطة.",
      blocks: [
        {
          h: "خطوات الحفظ",
          ol: [
            "اختر آيات من سورة أو صفحة من المصحف، واختر القارئ.",
            "اختر طريقة التكرار: آية آية، أو الربط التراكمي.",
            "حدّد عدد تكرار كل آية وعدد تكرار المقطع.",
            "اختر وقتًا بعد كل آية لترديدها: بقدر الآية أو ضعفها.",
            "اضغط تشغيل، وردّد مع الشيخ.",
            "حين تشعر أنك حفظت المقطع اضغط «سمّع هذا المقطع الآن».",
          ],
        },
        {
          h: "الربط التراكمي",
          p: [
            "تُقرأ الآية الأولى، ثم الأولى والثانية معًا، ثم الثلاث الأولى… فيترابط المقطع ولا تحفظ كل آية منفصلة عن التي قبلها.",
          ],
        },
        {
          h: "النص أثناء الحفظ",
          ul: [
            "ظاهر: تقرأ مع الشيخ.",
            "أول كلمة فقط: تلميح يساعدك على الاسترجاع.",
            "مخفي: تعتمد على حفظك.",
            "تُضاء الكلمة التي يقرؤها الشيخ عند القرّاء الذين تتوفر لهم مواضع الكلمات.",
          ],
        },
        {
          h: "تفاصيل تريحك",
          ul: [
            "السرعة: أبطأ قليلًا أو أسرع.",
            "اضغط أي آية لتبدأ منها.",
            "على الكمبيوتر: المسافة للتشغيل والإيقاف، والأسهم للتنقل بين الآيات.",
            "تبقى الشاشة مضاءة أثناء الاستماع.",
          ],
        },
        { p: [NOTE_AR] },
      ],
      cta: "ابدأ الحفظ",
      keywords: [
        "طريقة حفظ القرآن",
        "حفظ القرآن بالتكرار",
        "تكرار الآيات للحفظ",
        "الربط بين الآيات",
        "حفظ القرآن بالاستماع",
        "حفظ جزء عم",
      ],
    },
    en: {
      title: "How to memorize the Quran by listening, repeating and linking",
      description:
        "Memorize the Quran by listening to your favourite reciter, repeating each ayah, linking ayahs cumulatively, with time to repeat after the reciter.",
      lead: "The «Memorize» tab repeats the ayahs in the reciter's voice you choose, as you set it, until they stay, then takes you to reciting with one tap.",
      blocks: [
        {
          h: "Steps",
          ol: [
            "Choose ayahs of a surah or a mushaf page, and a reciter.",
            "Choose how to repeat: ayah by ayah, or linking.",
            "Set how often each ayah and the whole passage repeat.",
            "Choose a pause after each ayah to repeat it: as long as the ayah, or twice.",
            "Press play and repeat after the reciter.",
            "When you know it, press «Recite this passage now».",
          ],
        },
        {
          h: "Linking",
          p: [
            "Ayah 1, then 1 and 2 together, then the first three… so the passage holds together instead of each ayah on its own.",
          ],
        },
        {
          h: "The text while memorizing",
          ul: [
            "Shown: read along with the reciter.",
            "First word only: a hint to recall.",
            "Hidden: rely on your memory.",
            "The word being recited lights up, for reciters with word timings.",
          ],
        },
        {
          h: "Small comforts",
          ul: [
            "Speed: a little slower or faster.",
            "Tap any ayah to start from it.",
            "On a computer: Space plays and pauses, the arrows move between ayahs.",
            "The screen stays on while listening.",
          ],
        },
        { p: [NOTE_EN] },
      ],
      cta: "Start memorizing",
      keywords: [
        "how to memorize the Quran",
        "Quran memorization by repetition",
        "memorize Juz Amma",
        "listen and repeat Quran",
      ],
    },
  },
  {
    slug: "similar-ayahs",
    open: { mode: "quiz", tab: "test" },
    date: "2026-12-12",
    ar: {
      title: "الآيات المتشابهة في الحفظ: اعرفها وتدرّب على التمييز بينها",
      description:
        "اعرف الآيات المتشابهة لفظًا مع الكلمات التي تختلف فيها ملوّنة، وتدرّب عليها بتمارين: أكمل الآية، والكلمة الناقصة، وفي أي سورة.",
      lead: "من أكثر ما يُتعب الحافظ آيات تتشابه ألفاظها في مواضع مختلفة، فينتقل من آية إلى شبيهتها دون أن يشعر. صفحة الحفظ تريك هذه الآيات وتدرّبك على التفريق بينها.",
      blocks: [
        {
          h: "كيف تعرف الآيات المتشابهة؟",
          ol: [
            "اختر المقطع في تبويب «احفظ».",
            "بجانب كل آية لها شبيه يظهر زر «≈ آيات متشابهة».",
            "اضغطه لترى الآيات التي تشبهها، والكلمات التي تختلف فيها ملوّنة، مع رابط لكل آية.",
          ],
          p: [
            "التشابه هنا محسوب من نص الآيات نفسه: آيتان تشتركان في عبارات من ثلاث كلمات أو أكثر، أو آيتان قصيرتان شبه متطابقتين. وهو للمساعدة في الحفظ، وليس تصنيفًا علميًا للمتشابه اللفظي.",
          ],
        },
        {
          h: "تمارين على المتشابهات",
          p: [
            "في «سمّع» اختر «تمارين»، فتأتيك أسئلة من المقطع، والإجابات الخاطئة فيها مأخوذة من الآيات المتشابهة، فتتدرّب على المواضع التي تخطئ فيها فعلًا:",
          ],
          ul: [
            "أكمل الآية: بداية الآية، واختر تكملتها.",
            "الآية التالية: اختر الآية التي بعدها.",
            "الكلمة الناقصة: آية فيها كلمة محذوفة، واختر الكلمة.",
            "رتّب الكلمات: كلمات من الآية مخلوطة، فرتّبها.",
            "في أي سورة؟: آية لها شبيه في سورة أخرى، فاختر سورتها.",
          ],
        },
        {
          h: "بعد كل إجابة",
          p: [
            "تُعلَّم الإجابة الصحيحة بالأخضر، وتظهر الآية كاملة مع موضعها لتثبت في ذهنك. وفي النهاية ترى نتيجتك وما أخطأت فيه، ويمكنك إعادة تمارين الآيات التي أخطأت فيها. التمارين للتدريب فقط، فلا تغيّر مواعيد مراجعتك.",
          ],
        },
        { p: [NOTE_AR] },
      ],
      cta: "ابدأ تمارين المقطع",
      keywords: [
        "الآيات المتشابهة",
        "متشابهات الحفظ",
        "المتشابه اللفظي في القرآن",
        "تمارين حفظ القرآن",
        "أسئلة على حفظ القرآن",
      ],
    },
    en: {
      title: "Similar ayahs in memorization: find them and practise telling them apart",
      description:
        "See the ayahs that resemble each other with the differing words coloured, and practise them: finish the ayah, the missing word, and which surah.",
      lead: "One of the hardest things for a memorizer is ayahs with nearly the same wording in different places: you slip from one into its look-alike without noticing. The memorization page shows these ayahs and trains you to tell them apart.",
      blocks: [
        {
          h: "Finding similar ayahs",
          ol: [
            "Choose your passage in «Memorize».",
            "Next to each ayah that has a look-alike, a «≈ similar» button appears.",
            "Tap it to see the ayahs it resembles, with the differing words coloured and a link to each.",
          ],
          p: [
            "Similarity is worked out from the text itself: two ayahs sharing phrases of three words or more, or two short ayahs that are nearly the same. It is a memorization aid, not a scholarly classification.",
          ],
        },
        {
          h: "Exercises on similar ayahs",
          p: [
            "In «Recite» choose «Exercises»: questions on the passage whose wrong answers come from similar ayahs, so you practise exactly where you slip:",
          ],
          ul: [
            "Finish the ayah.",
            "Which ayah comes next.",
            "The missing word.",
            "Put the words in order.",
            "Which surah: an ayah with a twin elsewhere.",
          ],
        },
        {
          h: "After each answer",
          p: [
            "The right answer turns green and the whole ayah is shown with its place. At the end you see your result and your mistakes, and can redo the ayahs you missed. Exercises are practice only: they do not move your review dates.",
          ],
        },
        { p: [NOTE_EN] },
      ],
      cta: "Start exercises on the passage",
      keywords: ["similar ayahs Quran", "mutashabihat", "Quran memorization exercises", "Quran quiz"],
    },
  },
  {
    slug: "daily-routine",
    open: { tab: "learn" },
    date: "2026-12-12",
    ar: {
      title: "حفظ القرآن بنفسك يوميًا: روتين بسيط من ٢٠ دقيقة",
      description:
        "روتين يومي لحفظ القرآن بنفسك: راجع ما استحق، واحفظ وِرد اليوم بالاستماع والتكرار، ثم سمّعه بصوتك، كل ذلك في صفحة واحدة مجانية.",
      lead: "أكثر ما يثبّت الحفظ هو الاستمرار اليومي ولو بقليل. هذا روتين مقترح يستعمل صفحة الحفظ خطوة خطوة، ويمكنك تعديل أوقاته كما يناسبك.",
      blocks: [
        {
          h: "قبل أن تبدأ (مرة واحدة)",
          ol: [
            "افتح «خطتي» وضع هدفًا: جزءًا أو سورة، ومقدارًا يوميًا صغيرًا تقدر عليه.",
            "أضف التذكير اليومي إلى تقويم هاتفك في الوقت الذي يناسبك.",
          ],
        },
        {
          h: "كل يوم",
          ol: [
            "المراجعة أولًا (٥ دقائق): افتح «راجع» واضغط «ابدأ مراجعة اليوم».",
            "الحفظ الجديد (١٠ دقائق): في «خطتي» اضغط «ابدأ حفظ وِرد اليوم»، واستمع وكرّر، وجرّب «الربط التراكمي».",
            "التسميع (٥ دقائق): اضغط «سمّعه» واقرأ من حفظك بالتسميع المباشر، أو «اكشف بالضغط» إن كنت في مكان لا تستطيع فيه القراءة بصوت.",
            "إن أخطأت في آيات، اضغط «كرّر حفظ ما أخطأت فيه» من النتيجة.",
          ],
        },
        {
          h: "مرة في الأسبوع",
          ul: [
            "جرّب «من موضع عشوائي» لتسمّع من أماكن مختلفة مما حفظت.",
            "افتح «تقدّمي» وانظر أكثر الآيات والكلمات التي تخطئ فيها، واضغط «سمّع أضعف الآيات».",
            "حل «تمارين» على الآيات المتشابهة في ما حفظته.",
          ],
        },
        { p: [NOTE_AR] },
      ],
      cta: "ابدأ روتين اليوم",
      keywords: [
        "روتين حفظ القرآن",
        "حفظ القرآن يوميا",
        "حفظ القرآن بنفسك",
        "كيف أحفظ القرآن",
        "جدول يومي لحفظ القرآن",
      ],
    },
    en: {
      title: "Memorizing the Quran on your own: a simple 20-minute daily routine",
      description:
        "A daily routine to memorize the Quran on your own: review what is due, learn today's portion by listening and repeating, then recite it aloud.",
      lead: "What holds memorization best is a little every day. Here is a suggested routine using the memorization page step by step; adjust the times to suit you.",
      blocks: [
        {
          h: "Once, before you start",
          ol: [
            "Open «My plan» and set a goal: a juz or surah and a small daily amount.",
            "Add the daily reminder to your phone's calendar.",
          ],
        },
        {
          h: "Every day",
          ol: [
            "Review first (5 minutes): open «Review» and press «Start today's review».",
            "New portion (10 minutes): in «My plan» press «Start today's portion», listen and repeat, and try «linking».",
            "Recite (5 minutes): press «Recite it» and recite from memory aloud, or use «Tap to reveal» where you cannot recite aloud.",
            "If you missed ayahs, press «Practise the ones I missed» in the result.",
          ],
        },
        {
          h: "Once a week",
          ul: [
            "Try «From a random place».",
            "Open «Progress» and press «Recite the weakest ayahs».",
            "Do «Exercises» on similar ayahs.",
          ],
        },
        { p: [NOTE_EN] },
      ],
      cta: "Start today's routine",
      keywords: [
        "Quran memorization routine",
        "memorize Quran daily",
        "how to memorize the Quran on your own",
      ],
    },
  },
  {
    slug: "juz-amma-kids",
    open: { tab: "plan" },
    date: "2026-12-12",
    ar: {
      title: "تحفيظ الأطفال جزء عمّ في البيت: خطوات عملية",
      description:
        "حفّظ طفلك جزء عمّ في البيت: ملف خاص لكل طفل، وترتيب من آخر الجزء، ووِرد قصير، واستماع وتكرار، وأوسمة تشجّعه على المواظبة.",
      lead: "صفحة الحفظ تصلح لتحفيظ الأطفال مع الأهل: لكل طفل ملفه وتقدّمه، والآيات القصيرة تُكرَّر بصوت القارئ، والأوسمة تفرحه بما أنجز.",
      blocks: [
        {
          h: "جهّز ملف طفلك",
          ol: [
            "اضغط «＋ ملف لشخص آخر» واكتب اسم طفلك؛ لكل طفل تقدّمه وخطته.",
            "في «خطتي» اختر «جزء ٣٠»، ومقدارًا صغيرًا (آيات قليلة كل يوم)، والترتيب «من آخر المقطع» كترتيب الكتّاب.",
          ],
        },
        {
          h: "وقت الحفظ",
          ul: [
            "اختر قارئًا يحبه طفلك، وكرّر كل آية مرات كثيرة.",
            "اجعل وقتًا بعد كل آية ليرددها بعد الشيخ.",
            "اعرض النص ظاهرًا أولًا، ثم «أول كلمة فقط»، ثم مخفيًا.",
          ],
        },
        {
          h: "وقت التسميع",
          ul: [
            "«اكشف بالضغط» ممتع للأطفال: يضغط الكلمة التي نسيها فتظهر.",
            "أو التسميع المباشر بالصوت، فيرى الكلمات تتلوّن بالأخضر وهو يقرأ.",
            "الأوسمة وخريطة الحفظ تشجّعه على المواظبة.",
          ],
        },
        {
          h: "نصائح للأهل",
          ul: [
            "مدة قصيرة كل يوم أفضل من مدة طويلة متقطعة.",
            "الإتقان قبل الزيادة: لا تنتقل إلى جديد حتى يسمّع ما قبله.",
            "استمع إليه بنفسك، فالأداة تقارن الكلمات ولا تحكم على التجويد.",
          ],
        },
        { p: [NOTE_AR] },
      ],
      cta: "ضع خطة لطفلك",
      keywords: [
        "تحفيظ الأطفال القرآن",
        "حفظ جزء عم للأطفال",
        "تحفيظ القرآن في البيت",
        "حفظ جزء عم",
        "تحفيظ الصغار",
      ],
    },
    en: {
      title: "Teaching children Juz Amma at home: practical steps",
      description:
        "Help your child memorize Juz Amma at home: a profile for each child, the order from the end of the juz, a short daily portion, and badges.",
      lead: "The memorization page works for children with their parents: each child has a profile and progress, short ayahs repeat in the reciter's voice, and badges celebrate what they achieve.",
      blocks: [
        {
          h: "Set up your child's profile",
          ol: [
            "Press «＋ Profile for someone else» and type your child's name.",
            "In «My plan» choose Juz 30, a small daily amount, and the order «from the end», as children traditionally learn it.",
          ],
        },
        {
          h: "Memorizing",
          ul: [
            "Choose a reciter your child likes and repeat each ayah many times.",
            "Leave a pause after each ayah to repeat it.",
            "Show the text, then the first word only, then hide it.",
          ],
        },
        {
          h: "Reciting",
          ul: [
            "«Tap to reveal» is fun for children: tap a forgotten word to see it.",
            "Or live recitation aloud, with words turning green as they go.",
            "Badges and the memorization map keep them going.",
          ],
        },
        {
          h: "For parents",
          ul: [
            "A short time every day beats long, irregular sessions.",
            "Mastery before more: move on once the last portion is recited well.",
            "Listen yourself too: the tool compares words and does not judge tajweed.",
          ],
        },
        { p: [NOTE_EN] },
      ],
      cta: "Make a plan for your child",
      keywords: ["teach kids Quran", "Juz Amma for kids", "Quran memorization for children"],
    },
  },
  {
    slug: "mushaf-page-a-day",
    open: { tab: "learn" },
    date: "2026-12-12",
    ar: {
      title: "حفظ صفحة من المصحف كل يوم بشكل مصحف المدينة",
      description:
        "احفظ القرآن صفحة صفحة كما تراها في مصحف المدينة: بخطه وسطوره، مع خطة يومية بالصفحات، وتسميع واختبار للصفحة كاملة.",
      lead: "كثير من الحفّاظ يحفظون بالصفحة، فتبقى صورة الصفحة في الذهن ويسهل استحضار موضع الآية. صفحة الحفظ تعرض الآيات بخط مصحف المدينة وعلى سطوره وصفحاته.",
      blocks: [
        {
          h: "اختر الصفحة",
          ol: [
            "في «احفظ» اختر «صفحة من المصحف» واكتب رقم الصفحة.",
            "اختر «شكل النص: مصحف المدينة».",
            "استمع وكرّر، ثم انتقل إلى «سمّع».",
          ],
        },
        {
          h: "سمّع الصفحة",
          ul: [
            "في التسميع المباشر وفي «اكشف بالضغط» تظهر الصفحة على سطورها كما في المصحف، مع فاصل عند انتقال الصفحة.",
            "اخفِ أرقام الآيات إن أردت اختبارًا أصعب.",
          ],
        },
        {
          h: "خطة بالصفحات",
          p: ["في «خطتي» اختر المقدار «بالصفحات» (صفحة أو أكثر كل يوم)، فيظهر لك وِرد اليوم صفحة كاملة."],
        },
        { p: [NOTE_AR] },
      ],
      cta: "احفظ صفحة اليوم",
      keywords: ["حفظ صفحة من القرآن يوميا", "مصحف المدينة", "حفظ القرآن بالصفحة", "خطة حفظ صفحة يوميا"],
    },
    en: {
      title: "Memorizing a mushaf page a day in the Madani Mushaf's look",
      description:
        "Memorize the Quran page by page as it appears in the Madani Mushaf, with a daily plan in pages and recitation of the whole page.",
      lead: "Many memorizers learn by the page: its picture stays in mind and recalling where an ayah is becomes easier. The page shows ayahs in the Madani Mushaf's script, lines and pages.",
      blocks: [
        {
          h: "Choose the page",
          ol: [
            "In «Memorize» choose «A mushaf page» and type its number.",
            "Choose the text look «Madani Mushaf».",
            "Listen and repeat, then go to «Recite».",
          ],
        },
        {
          h: "Recite the page",
          ul: [
            "Live recitation and «Tap to reveal» show the page on its lines, with a break where the page turns.",
            "Hide the ayah numbers for a harder test.",
          ],
        },
        {
          h: "A plan in pages",
          p: ["In «My plan» set the amount in pages, and each day's portion is a whole page."],
        },
        { p: [NOTE_EN] },
      ],
      cta: "Memorize today's page",
      keywords: ["memorize a Quran page a day", "Madani Mushaf", "memorize Quran by page"],
    },
  },
  {
    slug: "ai-recitation",
    open: { mode: "live", tab: "test" },
    date: "2026-12-12",
    ar: {
      title: "تسميع القرآن بالذكاء الاصطناعي: كيف يعمل وما حدوده؟",
      description:
        "كيف يتعرف التسميع بالصوت على قراءتك ويقارنها بالآيات كلمة كلمة، والفرق بين المحرّك الفوري ومحرّك الذكاء الاصطناعي، وما الذي لا يستطيعه.",
      lead: "حين تقرأ من حفظك، يحوّل الموقع صوتك إلى كلمات، ثم يقارنها بكلمات الآيات بالترتيب، فيعرف الكلمة الصحيحة والخطأ والناقصة.",
      blocks: [
        {
          h: "محرّكان تختار بينهما",
          ul: [
            "فوري ⚡: التعرّف على الكلام في متصفحك، تظهر فيه الكلمات لحظة نطقها. وهو الاختيار الأول.",
            "الذكاء الاصطناعي: أدق مع التلاوة والمدود، لكنه أبطأ قليلًا، ويحفظ مقطعًا من صوتك عند كل خطأ لتسمعه.",
            "إن لم يتح متصفحك المحرّك الفوري، يُستخدم الذكاء الاصطناعي تلقائيًا.",
          ],
        },
        {
          h: "كيف تُطابَق الكلمات؟",
          p: [
            "تُقارن الحروف دون التشكيل، وتُعدّ الحروف المتقاربة في النطق (كالقاف والكاف، والصاد والسين، والضاد والدال) صوتًا واحدًا، حتى لا تُحسب عليك كلمة صحيحة خطأً بسبب طريقة كتابتها. ويُبحث عن موضعك في المقطع وأنت تقرأ، فتتلوّن الكلمات بالترتيب.",
          ],
        },
        {
          h: "ما الذي لا يستطيعه؟",
          ul: [
            "لا يحكم على أحكام التجويد: المدود والغنن ومخارج الحروف.",
            "قد يخطئ في الأماكن الصاخبة أو مع القراءة السريعة جدًا.",
            "قد يمرّر خطأً قريب اللفظ جدًا من الصواب.",
          ],
        },
        { p: [NOTE_AR] },
      ],
      faq: [
        [
          "أيهما أختار؟",
          "الفوري للسرعة في التسميع اليومي، والذكاء الاصطناعي حين تريد دقة أكبر أو تسجيل أخطائك بصوتك.",
        ],
        ["هل يعمل بلا إنترنت؟", "لا، كلا المحرّكين يحتاج اتصالًا بالإنترنت."],
      ],
      cta: "جرّب التسميع بالصوت",
      keywords: [
        "تسميع القرآن بالذكاء الاصطناعي",
        "تصحيح التلاوة بالذكاء الاصطناعي",
        "برنامج تسميع القرآن",
        "التعرف على التلاوة",
      ],
    },
    en: {
      title: "Reciting the Quran with AI: how it works and its limits",
      description:
        "How reciting aloud recognizes what you say and compares it with the ayahs word by word, the instant and AI engines, and what it cannot do.",
      lead: "As you recite from memory, the page turns your voice into words and compares them with the ayahs' words in order, finding each word right, wrong or skipped.",
      blocks: [
        {
          h: "Two engines to choose from",
          ul: [
            "Instant ⚡: your browser's speech recognition; words appear as you say them. The first choice.",
            "AI: more accurate with recitation and elongation, a little slower, and it keeps a clip of your voice at each mistake.",
            "If your browser has no instant engine, the AI is used.",
          ],
        },
        {
          h: "How words are matched",
          p: [
            "Letters are compared without vowel marks, and letters that sound alike (qaf and kaf, sad and sin, dad and dal) count as one sound, so a right word is not marked wrong for how it was written. Your place in the passage is followed as you recite.",
          ],
        },
        {
          h: "What it cannot do",
          ul: [
            "It does not judge tajweed: elongation, nasalization, articulation.",
            "It can slip in noisy places or with very fast recitation.",
            "A mistake very close to the right word may pass.",
          ],
        },
        { p: [NOTE_EN] },
      ],
      faq: [
        [
          "Which should I choose?",
          "Instant for speed in daily recitation; AI for more accuracy and your voice at each mistake.",
        ],
        ["Does it work offline?", "No, both engines need an internet connection."],
      ],
      cta: "Try reciting aloud",
      keywords: ["AI Quran recitation", "Quran recitation checker", "speech recognition Quran"],
    },
  },
  {
    slug: "review-and-plan",
    open: { tab: "plan" },
    date: "2026-12-12",
    ar: {
      title: "خطة حفظ القرآن ومراجعته: وِرد يومي ومراجعة في موعدها ومتابعة التقدّم",
      description:
        "ضع هدفًا لحفظ جزء أو سورة بمقدار يومي، وراجع كل آية في موعدها بالتكرار المتباعد، وتابع أخطاءك وتقدّمك وأوسمتك.",
      lead: "الحفظ يثبت بالمراجعة. صفحة الحفظ ترتّب لك ما تحفظه كل يوم، وما تراجعه كل يوم، وتريك أين تخطئ أكثر.",
      blocks: [
        {
          h: "ضع هدفك",
          ol: [
            "افتح «خطتي» ثم «هدف جديد».",
            "اختر جزءًا أو سورة.",
            "اختر المقدار كل يوم بالآيات أو بالصفحات.",
            "اختر الترتيب: من أول المقطع، أو من آخره كترتيب الكتّاب في جزء عمّ.",
            "حدّد موعدًا لإتمامه إن شئت، ثم «أضف الهدف».",
          ],
          p: ["يظهر لك وِرد اليوم مع زر لحفظه وزر لتسميعه، ويمكنك إضافة تذكير يومي إلى تقويم هاتفك."],
        },
        {
          h: "المراجعة في موعدها",
          p: [
            "كل آية تسمّعها تأخذ موعدًا للمراجعة يتباعد كلما أتقنتها: بعد يوم، ثم يومين، ثم أربعة، ثم أسبوع، حتى أربعة أشهر. وإن أخطأت فيها عادت إليك غدًا. افتح «راجع» كل يوم واضغط «ابدأ مراجعة اليوم».",
          ],
        },
        {
          h: "تابع تقدّمك",
          ul: [
            "الآيات المحفوظة، ونسبة الصحة في آخر أسبوع، والجلسات ودقائقها، وأطول مواظبة.",
            "منحنى دقتك في التسميع جلسة بعد جلسة.",
            "خريطة لسور القرآن كلها تمتلئ كل سورة فيها بقدر حفظك، اضغط سورة لتبدأ حفظها، ومربعات لأيام نشاطك.",
            "أكثر الآيات والكلمات التي تخطئ فيها، مع زر للتدرّب عليها.",
            "سجل جلساتك مع تسجيلاتها.",
            "سجّل تسميعك خارج الموقع، في الحلقة أو المسجد، ليدخل في تقدّمك.",
            "أوسمة على المواظبة والإتقان.",
          ],
        },
        {
          h: "لك ولأسرتك",
          p: [
            "أضف ملفًا لكل فرد من الأسرة على الجهاز نفسه، لكلٍّ خطته وتقدّمه. والتقدّم محفوظ على الجهاز، ويمكنك حفظه في ملف لنقله إلى جهاز آخر، وطباعة تقرير به.",
          ],
        },
        { p: [NOTE_AR] },
      ],
      cta: "ضع خطتك",
      keywords: [
        "خطة حفظ القرآن",
        "جدول حفظ القرآن",
        "مراجعة حفظ القرآن",
        "ورد يومي للحفظ",
        "متابعة حفظ القرآن",
        "حفظ القرآن للأطفال",
      ],
    },
    en: {
      title: "A Quran memorization and review plan: a daily portion, reviews on time, and progress",
      description:
        "Set a goal to memorize a juz or surah with a daily amount, review each ayah on time with spaced repetition, and follow your mistakes and progress.",
      lead: "Memorization stays through review. The page sets what to memorize and what to review each day, and shows where you slip most.",
      blocks: [
        {
          h: "Set your goal",
          ol: [
            "Open «My plan», then «New goal».",
            "Choose a juz or a surah.",
            "Choose how much a day, in ayahs or pages.",
            "Choose the order: from the start, or from the end as children learn Juz Amma.",
            "Set a date to finish by if you like, then «Add the goal».",
          ],
          p: [
            "Today's portion appears with buttons to memorize and recite it; add a daily reminder to your phone's calendar.",
          ],
        },
        {
          h: "Reviews on time",
          p: [
            "Every ayah you recite gets a review date that moves further as you master it: a day, two, four, a week, up to four months. A mistake brings it back tomorrow. Open «Review» each day and press «Start today's review».",
          ],
        },
        {
          h: "Follow your progress",
          ul: [
            "Ayahs memorized, last week's accuracy, sessions and minutes, best streak.",
            "Your accuracy session after session.",
            "A map of all the surahs, each filled as far as you know it (tap one to memorize it), and a square for each active day.",
            "The ayahs and words you miss most, with a button to practise them.",
            "Your sessions with their recordings.",
            "Log recitations done elsewhere, in a class or mosque.",
            "Badges for keeping at it.",
          ],
        },
        {
          h: "For you and your family",
          p: [
            "Add a profile for each family member on the same device, each with their own plan and progress, kept on the device; save it to a file to move it, and print a report.",
          ],
        },
        { p: [NOTE_EN] },
      ],
      cta: "Make your plan",
      keywords: [
        "Quran memorization plan",
        "Quran memorization schedule",
        "Quran revision",
        "spaced repetition Quran",
        "hifz tracker",
      ],
    },
  },
];

export const hifzArticle = (slug: string) => HIFZ_ARTICLES.find((a) => a.slug === slug);
