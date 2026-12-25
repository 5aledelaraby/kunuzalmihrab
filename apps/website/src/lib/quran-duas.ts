/**
 * The duas of the Quran one by one, in Arabic and English (pages/[locale]/duas/[slug].astro): the ayahs
 * as they stand, with the tafsir or the translation the site already shows. The two lines that
 * introduce a dua only repeat what its ayahs, or the ones beside them, say. A hadith is quoted whole and
 * only where it holds the same words (Sahih al-Bukhari and Sahih Muslim).
 */
import type { HadithRef } from "./surah-hadith";

interface Copy {
  /** The heading and the link's words. */
  name: string;
  title: string;
  about: string;
}
export interface QuranDua {
  slug: string;
  /** Ayah keys in order; a range is "20:25-36". */
  ayahs: string[];
  hadith?: HadithRef;
  /** The story of its people on the site (lib/stories.ts). */
  story?: string;
  ar: Copy;
  en: Copy;
}

export const QURAN_DUAS: QuranDua[] = [
  {
    slug: "yunus",
    ayahs: ["21:87-88"],
    story: "yunus",
    ar: {
      name: "دعاء يونس عليه السلام",
      title: "دعاء سيدنا يونس مكتوب: لا إله إلا أنت سبحانك إني كنت من الظالمين",
      about: "نادى به يونس عليه السلام ربه في الظلمات، فاستجاب الله له ونجّاه من الغم.",
    },
    en: {
      name: "The dua of Prophet Yunus (Jonah)",
      title: "Dua of Prophet Yunus: La ilaha illa anta subhanaka (Quran 21:87)",
      about:
        "Yunus called on his Lord with it in the darkness; Allah answered him and saved him from distress.",
    },
  },
  {
    slug: "rabbi-ishrah-li-sadri",
    ayahs: ["20:25-36"],
    story: "musa-firaun",
    ar: {
      name: "رب اشرح لي صدري",
      title: "رب اشرح لي صدري ويسر لي أمري: دعاء موسى مكتوب كاملًا",
      about: "دعا به موسى عليه السلام حين أمره الله أن يذهب إلى فرعون، فآتاه الله ما سأل.",
    },
    en: {
      name: "Rabbi ishrah li sadri: the dua of Musa",
      title: "Rabbi ishrah li sadri: the dua of Musa in full (Quran 20:25-36)",
      about: "Musa (Moses) made it when Allah told him to go to Pharaoh, and he was given what he asked for.",
    },
  },
  {
    slug: "rabbi-inni-lima-anzalta",
    ayahs: ["28:23-25"],
    story: "musa-firaun",
    ar: {
      name: "رب إني لما أنزلت إلي من خير فقير",
      title: "رب إني لما أنزلت إلي من خير فقير: دعاء موسى وتفسيره",
      about: "دعا به موسى عليه السلام عند ماء مدين، بعد أن سقى للمرأتين ثم تولى إلى الظل.",
    },
    en: {
      name: "Rabbi inni lima anzalta ilayya min khayrin faqir",
      title: "Rabbi inni lima anzalta ilayya min khayrin faqir (Quran 28:24)",
      about:
        "Musa (Moses) made it at the water of Madyan, after he watered the flock of the two women and went to the shade.",
    },
  },
  {
    slug: "ayyub",
    ayahs: ["21:83-84", "38:41-44"],
    story: "ayyub",
    ar: {
      name: "دعاء أيوب عليه السلام",
      title: "دعاء سيدنا أيوب مكتوب: أني مسني الضر وأنت أرحم الراحمين",
      about: "نادى به أيوب عليه السلام ربه حين مسّه الضر، فاستجاب الله له وكشف ما به من ضر.",
    },
    en: {
      name: "The dua of Prophet Ayyub (Job)",
      title: "Dua of Prophet Ayyub for relief from hardship (Quran 21:83)",
      about:
        "Ayyub called on his Lord with it when harm touched him; Allah answered him and removed the harm.",
    },
  },
  {
    slug: "zakariya",
    ayahs: ["3:38-39", "19:2-7", "21:89-90"],
    story: "zakariya",
    ar: {
      name: "دعاء زكريا عليه السلام",
      title: "دعاء سيدنا زكريا مكتوب: رب لا تذرني فردًا وأنت خير الوارثين",
      about: "دعا زكريا عليه السلام ربه أن يهب له ذرية بعد أن كبر، فاستجاب الله له ووهب له يحيى.",
    },
    en: {
      name: "The dua of Prophet Zakariya (Zechariah)",
      title: "Dua of Prophet Zakariya for a child (Quran 21:89, 3:38, 19:4-6)",
      about:
        "Zakariya asked his Lord for a child in his old age; Allah answered him and gave him Yahya (John).",
    },
  },
  {
    slug: "righteous-children",
    ayahs: ["3:38", "14:40", "25:74", "37:100", "46:15"],
    ar: {
      name: "أدعية الذرية الصالحة",
      title: "أدعية الذرية الصالحة من القرآن الكريم مكتوبة مع التفسير",
      about: "دعا بها زكريا وإبراهيم عليهما السلام وعباد الرحمن، ومن بلغ أربعين سنة فشكر ربه.",
    },
    en: {
      name: "Duas for righteous children",
      title: "Duas for righteous children and offspring from the Quran",
      about:
        "Made in the Quran by Zakariya and Ibrahim, by the servants of the Most Merciful, and by the one who reaches forty and thanks his Lord.",
    },
  },
  {
    slug: "ibrahim",
    ayahs: ["2:126-129", "14:35-41", "26:83-89", "37:100", "60:4-5"],
    story: "ibrahim-kaba",
    ar: {
      name: "أدعية إبراهيم عليه السلام",
      title: "أدعية سيدنا إبراهيم في القرآن الكريم مكتوبة كاملة",
      about: "دعا إبراهيم عليه السلام لمكة وأهلها ولذريته ولوالديه وللمؤمنين، وسأل ربه الحكم والجنة.",
    },
    en: {
      name: "The duas of Prophet Ibrahim (Abraham)",
      title: "All the duas of Prophet Ibrahim in the Quran, in Arabic and English",
      about:
        "Ibrahim prayed for Makkah and its people, for his offspring, for his parents and for the believers.",
    },
  },
  {
    slug: "rabbana-taqabbal-minna",
    ayahs: ["2:127-129"],
    story: "ibrahim-kaba",
    ar: {
      name: "ربنا تقبل منا إنك أنت السميع العليم",
      title: "ربنا تقبل منا إنك أنت السميع العليم: دعاء إبراهيم وإسماعيل",
      about: "دعا به إبراهيم وإسماعيل عليهما السلام وهما يرفعان القواعد من البيت.",
    },
    en: {
      name: "Rabbana taqabbal minna",
      title: "Rabbana taqabbal minna innaka antas-samiul-alim (Quran 2:127)",
      about: "Ibrahim and Ismail made it while they were raising the foundations of the House.",
    },
  },
  {
    slug: "nuh",
    ayahs: ["11:41", "23:28-29", "26:117-119", "54:10", "71:26-28"],
    story: "nuh",
    ar: {
      name: "أدعية نوح عليه السلام",
      title: "دعاء سيدنا نوح في القرآن مكتوب: رب اغفر لي ولوالدي",
      about:
        "دعا نوح عليه السلام ربه أن ينصره وينجّيه ومن معه، وسأله المغفرة له ولوالديه وللمؤمنين والمؤمنات.",
    },
    en: {
      name: "The duas of Prophet Nuh (Noah)",
      title: "The duas of Prophet Nuh in the Quran, in Arabic and English",
      about:
        "Nuh asked his Lord to help him and save those with him, and to forgive him, his parents and the believers.",
    },
  },
  {
    slug: "adam",
    ayahs: ["7:22-23"],
    story: "adam",
    ar: {
      name: "دعاء آدم عليه السلام",
      title: "دعاء سيدنا آدم: ربنا ظلمنا أنفسنا وإن لم تغفر لنا وترحمنا",
      about: "دعا به آدم وزوجه بعد أن ذاقا من الشجرة وناداهما ربهما.",
    },
    en: {
      name: "The dua of Prophet Adam",
      title: "Rabbana zalamna anfusana: the dua of Prophet Adam (Quran 7:23)",
      about: "Adam and his wife made it after they tasted of the tree and their Lord called to them.",
    },
  },
  {
    slug: "sulayman",
    ayahs: ["27:18-19", "38:35"],
    story: "sulayman",
    ar: {
      name: "دعاء سليمان عليه السلام",
      title: "دعاء سيدنا سليمان: رب أوزعني أن أشكر نعمتك التي أنعمت علي",
      about: "دعا به سليمان عليه السلام حين سمع قول النملة، وفي سورة ص سأل ربه المغفرة والملك.",
    },
    en: {
      name: "The dua of Prophet Sulayman (Solomon)",
      title: "Rabbi awzini an ashkura nimataka: the dua of Sulayman (Quran 27:19)",
      about:
        "Sulayman made it when he heard the words of the ant; in Surah Sad he asked for forgiveness and a kingdom.",
    },
  },
  {
    slug: "yusuf",
    ayahs: ["12:101"],
    story: "yusuf",
    ar: {
      name: "دعاء يوسف عليه السلام",
      title: "دعاء سيدنا يوسف مكتوب: توفني مسلمًا وألحقني بالصالحين",
      about: "دعا به يوسف عليه السلام بعد أن جمع الله شمله بأبويه وإخوته وآتاه من الملك.",
    },
    en: {
      name: "The dua of Prophet Yusuf (Joseph)",
      title: "Dua of Prophet Yusuf: to die a Muslim, among the righteous (Quran 12:101)",
      about:
        "Yusuf made it after Allah had given him of the kingdom and brought his parents and brothers to him.",
    },
  },
  {
    slug: "lut",
    ayahs: ["26:169-171", "29:30"],
    story: "lut",
    ar: {
      name: "دعاء لوط عليه السلام",
      title: "دعاء سيدنا لوط مكتوب: رب نجني وأهلي مما يعملون",
      about: "دعا به لوط عليه السلام على قومه المفسدين، فنجّاه الله وأهله أجمعين إلا امرأته.",
    },
    en: {
      name: "The dua of Prophet Lut (Lot)",
      title: "The dua of Prophet Lut in the Quran (26:169 and 29:30)",
      about:
        "Lut asked his Lord to save him and his family from what his people did, and to help him against them.",
    },
  },
  {
    slug: "shuayb",
    ayahs: ["7:89"],
    story: "shuayb",
    ar: {
      name: "دعاء شعيب عليه السلام",
      title: "دعاء سيدنا شعيب: ربنا افتح بيننا وبين قومنا بالحق وأنت خير الفاتحين",
      about: "دعا به شعيب عليه السلام حين هدده قومه بأن يخرجوه من قريتهم أو يعود في ملتهم.",
    },
    en: {
      name: "The dua of Prophet Shuayb",
      title: "The dua of Prophet Shuayb: Rabbana iftah baynana (Quran 7:89)",
      about:
        "Shuayb made it when his people threatened to drive him out unless he returned to their religion.",
    },
  },
  {
    slug: "people-of-the-cave",
    ayahs: ["18:10"],
    story: "kahf",
    ar: {
      name: "دعاء أصحاب الكهف",
      title: "دعاء أصحاب الكهف مكتوب: ربنا آتنا من لدنك رحمة وهيئ لنا من أمرنا رشدًا",
      about: "دعا به الفتية حين أووا إلى الكهف، وقصتهم في سورة الكهف.",
    },
    en: {
      name: "The dua of the People of the Cave",
      title: "Dua of the People of the Cave: Rabbana atina min ladunka rahmah (18:10)",
      about: "The young men made it when they took refuge in the cave; their story is in Surah Al-Kahf.",
    },
  },
  {
    slug: "wife-of-pharaoh",
    ayahs: ["66:11"],
    ar: {
      name: "دعاء امرأة فرعون",
      title: "دعاء امرأة فرعون مكتوب: رب ابن لي عندك بيتًا في الجنة",
      about: "ضرب الله بها مثلًا للذين آمنوا، وسألت ربها النجاة من فرعون وعمله ومن القوم الظالمين.",
    },
    en: {
      name: "The dua of the wife of Pharaoh",
      title: "Dua of the wife of Pharaoh: Rabbi ibni li indaka baytan fil-jannah (66:11)",
      about:
        "Allah gave her as an example to the believers; she asked to be saved from Pharaoh and the wrongdoers.",
    },
  },
  {
    slug: "saved-from-wrongdoers",
    ayahs: ["7:47", "10:85-86", "23:93-94", "28:21", "66:11"],
    ar: {
      name: "أدعية النجاة من القوم الظالمين",
      title: "رب نجني من القوم الظالمين: أدعية النجاة من الظلم في القرآن",
      about:
        "دعا بها موسى عليه السلام حين خرج من المدينة خائفًا، والذين آمنوا معه حين توكلوا على الله، وامرأة فرعون.",
    },
    en: {
      name: "Duas to be saved from the wrongdoers",
      title: "Rabbi najjini minal-qawmiz-zalimin: duas against oppression in the Quran",
      about:
        "Made by Musa when he left the city in fear, by those who believed with him, and by the wife of Pharaoh.",
    },
  },
  {
    slug: "rabbana-atina-fid-dunya",
    ayahs: ["2:200-202"],
    hadith: ["bukhari", 6389],
    ar: {
      name: "ربنا آتنا في الدنيا حسنة",
      title: "ربنا آتنا في الدنيا حسنة وفي الآخرة حسنة: أكثر دعاء النبي ﷺ",
      about: "الآية في سورة البقرة بعد ذكر مناسك الحج، وفي صحيح البخاري أنه كان أكثر دعاء النبي ﷺ.",
    },
    en: {
      name: "Rabbana atina fid-dunya hasanah",
      title: "Rabbana atina fid-dunya hasanah: Arabic and meaning (Quran 2:201)",
      about:
        "It comes in Surah Al-Baqarah after the rites of hajj; Sahih al-Bukhari (6389) says it was the dua the Prophet ﷺ made most.",
    },
  },
  {
    slug: "rabbana-la-tuzigh-qulubana",
    ayahs: ["3:7-9"],
    ar: {
      name: "ربنا لا تزغ قلوبنا",
      title: "ربنا لا تزغ قلوبنا بعد إذ هديتنا وهب لنا من لدنك رحمة مكتوب",
      about: "يدعو به الراسخون في العلم الذين يقولون آمنا به كلٌّ من عند ربنا.",
    },
    en: {
      name: "Rabbana la tuzigh qulubana",
      title: "Rabbana la tuzigh qulubana: Arabic and meaning (Quran 3:8)",
      about: "Those firm in knowledge make it, who say: we believe in it, all of it is from our Lord.",
    },
  },
  {
    slug: "rabbana-la-tuakhidhna",
    ayahs: ["2:286"],
    hadith: ["muslim", 126],
    ar: {
      name: "ربنا لا تؤاخذنا إن نسينا أو أخطأنا",
      title: "ربنا لا تؤاخذنا إن نسينا أو أخطأنا مكتوب كاملًا مع التفسير",
      about: "هو آخر آية في سورة البقرة، وفي صحيح مسلم أن الله قال عند كل دعوة فيه: قد فعلت.",
    },
    en: {
      name: "Rabbana la tuakhidhna",
      title: "Rabbana la tuakhidhna in nasina aw akhtana (Quran 2:286)",
      about: "It is the last ayah of Surah Al-Baqarah; Sahih Muslim (126) tells how its duas were answered.",
    },
  },
  {
    slug: "rabbi-zidni-ilma",
    ayahs: ["20:114"],
    ar: {
      name: "رب زدني علمًا",
      title: "رب زدني علمًا: دعاء طلب العلم من القرآن مكتوب مع التفسير",
      about: "أمر الله نبيه ﷺ أن يدعو به في سورة طه.",
    },
    en: {
      name: "Rabbi zidni ilma",
      title: "Rabbi zidni ilma: the dua for knowledge (Quran 20:114)",
      about: "Allah told His Prophet ﷺ to say it, in Surah Ta-Ha.",
    },
  },
  {
    slug: "parents",
    ayahs: ["14:41", "17:23-24", "46:15", "71:28"],
    ar: {
      name: "دعاء للوالدين من القرآن",
      title: "دعاء للوالدين من القرآن: رب ارحمهما كما ربياني صغيرًا",
      about: "أمر الله بالدعاء للوالدين بالرحمة في سورة الإسراء، ودعا إبراهيم ونوح عليهما السلام لوالديهما.",
    },
    en: {
      name: "Duas for parents from the Quran",
      title: "Dua for parents: Rabbi irhamhuma kama rabbayani saghira (Quran 17:24)",
      about: "Surah Al-Isra tells us to ask mercy for our parents; Ibrahim and Nuh prayed for theirs.",
    },
  },
  {
    slug: "forgiveness",
    ayahs: ["3:16", "3:147", "3:193", "7:23", "7:151", "23:109", "23:118", "28:16", "59:10"],
    ar: {
      name: "أدعية طلب المغفرة",
      title: "أدعية الاستغفار وطلب المغفرة من القرآن الكريم مكتوبة",
      about: "دعا بها الأنبياء والمؤمنون في القرآن، ومنها ما أمر الله نبيه ﷺ أن يقوله.",
    },
    en: {
      name: "Duas for forgiveness",
      title: "Duas for forgiveness from the Quran, in Arabic and English",
      about: "Made in the Quran by prophets and believers; one of them Allah told His Prophet ﷺ to say.",
    },
  },
  {
    slug: "patience",
    ayahs: ["2:250", "3:147", "7:126"],
    ar: {
      name: "ربنا أفرغ علينا صبرًا",
      title: "ربنا أفرغ علينا صبرًا وثبت أقدامنا: أدعية الصبر من القرآن",
      about: "دعا بها جنود طالوت حين برزوا لجالوت، والسحرة حين آمنوا فهددهم فرعون، ومن قاتلوا مع الأنبياء.",
    },
    en: {
      name: "Rabbana afrigh alayna sabran",
      title: "Rabbana afrigh alayna sabran: duas for patience (Quran 2:250, 7:126)",
      about:
        "Made by the army of Talut when it faced Jalut, and by the magicians when they believed and Pharaoh threatened them.",
    },
  },
  {
    slug: "hasbunallah",
    ayahs: ["3:173-174", "9:129", "39:38"],
    hadith: ["bukhari", 4563],
    ar: {
      name: "حسبنا الله ونعم الوكيل",
      title: "حسبنا الله ونعم الوكيل: الآيات التي وردت فيها ومن قالها",
      about:
        "قالها المؤمنون حين قيل لهم إن الناس قد جمعوا لكم، وفي صحيح البخاري أن إبراهيم عليه السلام قالها حين ألقي في النار.",
    },
    en: {
      name: "Hasbunallahu wa nimal wakil",
      title: "Hasbunallahu wa nimal wakil: where it comes in the Quran (3:173)",
      about:
        "The believers said it when told that people had gathered against them; Sahih al-Bukhari (4563) says Ibrahim said it when he was thrown into the fire.",
    },
  },
  {
    slug: "travel",
    ayahs: ["43:12-14", "11:41", "23:28-29"],
    hadith: ["muslim", 1342],
    ar: {
      name: "سبحان الذي سخر لنا هذا",
      title: "سبحان الذي سخر لنا هذا وما كنا له مقرنين: دعاء الركوب من القرآن",
      about:
        "يُقال عند الاستواء على ما يُركب، كما في سورة الزخرف، وفي صحيح مسلم أن النبي ﷺ كان يقوله إذا خرج إلى سفر.",
    },
    en: {
      name: "Subhanalladhi sakhkhara lana hadha",
      title: "Subhanalladhi sakhkhara lana hadha: the dua for travel (Quran 43:13)",
      about:
        "It is said on settling on one's mount; Sahih Muslim (1342) tells that the Prophet ﷺ said it when he set out on a journey.",
    },
  },
  {
    slug: "whispers-of-devils",
    ayahs: ["23:97-98"],
    ar: {
      name: "رب أعوذ بك من همزات الشياطين",
      title: "رب أعوذ بك من همزات الشياطين وأعوذ بك رب أن يحضرون مكتوب",
      about: "أمر الله نبيه ﷺ أن يستعيذ به في سورة المؤمنون.",
    },
    en: {
      name: "Rabbi audhu bika min hamazatish-shayatin",
      title: "Rabbi audhu bika min hamazatish-shayatin (Quran 23:97-98)",
      about: "Allah told His Prophet ﷺ to seek refuge with it, in Surah Al-Muminun.",
    },
  },
  {
    slug: "servants-of-the-most-merciful",
    ayahs: ["25:63-66", "25:74-75"],
    ar: {
      name: "ربنا هب لنا من أزواجنا وذرياتنا قرة أعين",
      title: "ربنا هب لنا من أزواجنا وذرياتنا قرة أعين: دعاء عباد الرحمن",
      about: "هو من دعاء عباد الرحمن في آخر سورة الفرقان، ومعه: ربنا اصرف عنا عذاب جهنم.",
    },
    en: {
      name: "Rabbana hab lana min azwajina",
      title: "Rabbana hab lana min azwajina: dua for spouse and children (Quran 25:74)",
      about: "It is a dua of the servants of the Most Merciful, at the end of Surah Al-Furqan.",
    },
  },
  {
    slug: "people-of-understanding",
    ayahs: ["3:190-195"],
    ar: {
      name: "دعاء أولي الألباب",
      title: "ربنا ما خلقت هذا باطلًا سبحانك: دعاء أولي الألباب مكتوب",
      about: "يدعو به الذين يذكرون الله ويتفكرون في خلق السماوات والأرض، وبعده: فاستجاب لهم ربهم.",
    },
    en: {
      name: "The dua of the people of understanding",
      title: "Rabbana ma khalaqta hadha batilan: Quran 3:190-195 in Arabic and English",
      about:
        "Those who remember Allah and reflect on the creation of the heavens and the earth make it, and their Lord answers them.",
    },
  },
  {
    slug: "entrusting-to-allah",
    ayahs: ["40:44-45"],
    ar: {
      name: "وأفوض أمري إلى الله",
      title: "وأفوض أمري إلى الله إن الله بصير بالعباد: الآية ومن قالها",
      about: "قالها مؤمن آل فرعون لقومه في سورة غافر، فوقاه الله سيئات ما مكروا.",
    },
    en: {
      name: "Wa ufawwidu amri ilallah",
      title: "Wa ufawwidu amri ilallah: who said it and its meaning (Quran 40:44)",
      about:
        "The believer from the family of Pharaoh said it to his people, and Allah protected him from what they plotted.",
    },
  },
  {
    slug: "rabbi-adkhilni",
    ayahs: ["17:80"],
    ar: {
      name: "رب أدخلني مدخل صدق",
      title: "رب أدخلني مدخل صدق وأخرجني مخرج صدق مكتوب مع التفسير",
      about: "أمر الله نبيه ﷺ أن يدعو به في سورة الإسراء.",
    },
    en: {
      name: "Rabbi adkhilni mudkhala sidqin",
      title: "Rabbi adkhilni mudkhala sidqin: Arabic and meaning (Quran 17:80)",
      about: "Allah told His Prophet ﷺ to say it, in Surah Al-Isra.",
    },
  },
  {
    slug: "rabbana-atmim-lana-nurana",
    ayahs: ["66:8"],
    ar: {
      name: "ربنا أتمم لنا نورنا",
      title: "ربنا أتمم لنا نورنا واغفر لنا إنك على كل شيء قدير مكتوب",
      about: "يقوله المؤمنون يوم القيامة ونورهم يسعى بين أيديهم وبأيمانهم، في سورة التحريم.",
    },
    en: {
      name: "Rabbana atmim lana nurana",
      title: "Rabbana atmim lana nurana: Arabic and meaning (Quran 66:8)",
      about:
        "The believers say it on the Day of Resurrection, when their light runs before them, in Surah At-Tahrim.",
    },
  },
  {
    slug: "malik-al-mulk",
    ayahs: ["3:26-27"],
    ar: {
      name: "قل اللهم مالك الملك",
      title: "قل اللهم مالك الملك تؤتي الملك من تشاء مكتوبة كاملة",
      about: "أمر الله نبيه ﷺ أن يقولها في سورة آل عمران، والآية التي بعدها تتمة لها.",
    },
    en: {
      name: "Qul Allahumma malikal-mulk",
      title: "Qul Allahumma malikal-mulk: Arabic and meaning (Quran 3:26-27)",
      about: "Allah told His Prophet ﷺ to say it in Surah Al Imran, and the next ayah goes on with it.",
    },
  },
  {
    slug: "those-before-us",
    ayahs: ["59:10"],
    ar: {
      name: "ربنا اغفر لنا ولإخواننا الذين سبقونا بالإيمان",
      title: "ربنا اغفر لنا ولإخواننا الذين سبقونا بالإيمان مكتوب مع التفسير",
      about: "يقوله الذين جاؤوا من بعد المهاجرين والأنصار، في سورة الحشر.",
    },
    en: {
      name: "Rabbana ighfir lana wa li-ikhwanina",
      title: "Rabbana ighfir lana wa li-ikhwanina: dua for those who died in faith (59:10)",
      about: "Those who came after the Muhajirun and the Ansar say it, in Surah Al-Hashr.",
    },
  },
];

/** "20:25-36" → every key in it. */
export const duaKeys = (dua: QuranDua): string[] =>
  dua.ayahs.flatMap((range) => {
    const [surah, places] = range.split(":") as [string, string];
    const [from, to = from] = places.split("-").map(Number) as [number, number?];
    return Array.from({ length: to! - from! + 1 }, (_, i) => `${surah}:${from! + i}`);
  });

/** The duas that have an ayah in this surah. */
export const duasOfSurah = (surah: number): QuranDua[] =>
  QURAN_DUAS.filter((dua) => dua.ayahs.some((range) => range.startsWith(`${surah}:`)));
