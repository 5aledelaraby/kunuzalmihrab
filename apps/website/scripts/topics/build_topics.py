"""
Builds src/lib/topics-more.ts: Arabic Quran topics whose ayahs are chosen from the Quran text itself.

Three kinds of topic, so nothing is written of our own beyond the topic's name:
  - words:   the ayahs in which one of the topic's words occurs (data/quran/ayahs.json, simple text;
             a word may carry the prefixes و ف ب ل ك, and ال after ل becomes لل);
  - phrases: the ayahs that contain one of the topic's phrases;
  - passage: well-known passages given by surah and ayah numbers (a story, a group of commands).
Broad topics keep at most CAP ayahs, spread evenly over the Quran. Each topic lists its rule in the
generated file. Run: python3 scripts/topics/build_topics.py (from apps/website).
"""
import json, re, sys, os

ROOT = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(os.environ.get("MIHRAB_DATA_DIR") or os.path.join(ROOT, "..", "..", "..", "..", "data"), "quran", "ayahs.json")
OUT = os.path.join(ROOT, "..", "..", "src", "lib", "topics-more.ts")
CAP = 40

raw = json.load(open(DATA, encoding="utf-8"))
AYAHS = raw if isinstance(raw, list) else raw["ayahs"]
KEYS = [a["key"] for a in AYAHS]
TEXT = {a["key"]: a["textSimple"] for a in AYAHS}
ORDER = {k: i for i, k in enumerate(KEYS)}

def token_re(stems):
    alts = []
    for s in stems:
        if s.startswith("="):
            alts.append(f"(?:{s[1:]})")
            continue
        variants = [s]
        if s.startswith("ال"):
            variants.append("ل" + s[1:])  # ل + ال → لل
        alts.append("(?:[وف]?[بلك]?(?:" + "|".join(variants) + "))")
    return re.compile("^(?:" + "|".join(alts) + ")$")

def passage(spec):
    out = []
    for part in spec.split(","):
        part = part.strip()
        s, rng = part.split(":")
        if "-" in rng:
            a, b = rng.split("-")
            out += [f"{s}:{i}" for i in range(int(a), int(b) + 1)]
        else:
            out.append(f"{s}:{rng}")
    for k in out:
        assert k in TEXT, k
    return out

def spread(keys, cap):
    if len(keys) <= cap:
        return keys
    return [keys[round(i * (len(keys) - 1) / (cap - 1))] for i in range(cap)]

def build(t):
    keys = set()
    if t.get("words"):
        rx = token_re(t["words"])
        for k in KEYS:
            if any(rx.match(w) for w in TEXT[k].split()):
                keys.add(k)
    if t.get("phrases"):
        rx = re.compile("(?:^| )[وف]?(?:" + "|".join(t["phrases"]) + ")(?: |$)")
        for k in KEYS:
            if rx.search(TEXT[k]):
                keys.add(k)
    if t.get("keep"):
        rx = re.compile(t["keep"])
        keys = {k for k in keys if rx.search(TEXT[k])}
    if t.get("notIn"):
        rx = re.compile(t["notIn"])
        keys = {k for k in keys if not rx.search(TEXT[k])}
    for k in t.get("exclude", []):
        keys.discard(k)
    keys = sorted(keys, key=ORDER.get)
    if t.get("passage"):
        keys = sorted(set(keys) | set(passage(t["passage"])), key=ORDER.get)
    total = len(keys)
    return spread(keys, t.get("cap", CAP)) if not (t.get("passage") and not t.get("words") and not t.get("phrases")) else keys, total

C_AQ, C_IB, C_AKH, C_US, C_ANB, C_QS, C_KAW = "aqidah", "ibadat", "akhlaq", "usrah", "anbiya", "qasas", "kawn"
T = [
  # --- faith ---
  dict(slug="ya-ayyuha-alladhina-amanu", ar="نداء «يا أيها الذين آمنوا»", cat=C_AQ, phrases=["يا ايها الذين امنوا"], cap=90),
  dict(slug="ya-ayyuha-alnas", ar="نداء «يا أيها الناس»", cat=C_AQ, phrases=["يا ايها الناس"]),
  dict(slug="ya-bani-adam", ar="نداء «يا بني آدم»", cat=C_AQ, phrases=["يا بني ادم"]),
  dict(slug="ahl-alkitab", ar="أهل الكتاب", cat=C_AQ, phrases=["اهل الكتاب"]),
  dict(slug="la-ilaha-illa-allah", ar="كلمة التوحيد «لا إله إلا الله»", cat=C_AQ, phrases=["لا اله الا"]),
  dict(slug="tasbih", ar="التسبيح", cat=C_AQ, words=["سبحان","سبحانه","سبحانك","سبح","سبحوه","يسبح","تسبح","نسبح","يسبحون","يسبحونه","تسبيحه","تسبيحهم","المسبحين","المسبحون"], exclude=["21:33","36:40"]),
  dict(slug="istighfar", ar="الاستغفار", cat=C_AQ, words=["استغفر","استغفروا","استغفروه","استغفرت","يستغفر","يستغفرون","يستغفروا","تستغفر","تستغفروا","تستغفروه","المستغفرين","استغفار","استغفري","نستغفر","ساستغفر","استغفرهم","يستغفروه"]),
  dict(slug="malaika", ar="الملائكة", cat=C_AQ, words=["الملائكة","ملائكة","ملائكته","جبريل","ميكال"]),
  dict(slug="jinn", ar="الجن", cat=C_AQ, words=["الجن","الجان","جان"], exclude=["27:10","28:31"]),
  dict(slug="shaytan", ar="الشيطان وإبليس", cat=C_AQ, words=["الشيطان","الشياطين","شيطان","شيطانا","شياطين","شياطينهم","ابليس"]),
  dict(slug="yawm-alqiyamah", ar="يوم القيامة واليوم الآخر", cat=C_AQ, phrases=["يوم القيامة","اليوم الاخر","يوم الدين","يوم الحساب","يوم الفصل","يوم البعث","يوم التغابن","يوم الحسرة"]),
  dict(slug="jahannam", ar="جهنم وأسماء النار", cat=C_AQ, words=["جهنم","الجحيم","جحيما","السعير","سعيرا","سقر","لظى","الحطمة","هاوية"]),
  dict(slug="alsirat-almustaqim", ar="الصراط المستقيم", cat=C_AQ, phrases=["صراط مستقيم","الصراط المستقيم","صراطا مستقيما","صراطي مستقيما","صراطك المستقيم","الصراط السوي"]),
  dict(slug="alquran-fi-alquran", ar="القرآن في القرآن", cat=C_AQ, words=["القران","قران","قرانا","قرانه"]),
  dict(slug="altafakkur", ar="التدبر والتفكر والتعقل", cat=C_AQ, words=["يتدبرون","يدبروا","يتفكرون","تتفكرون","يتفكروا","تتفكروا","يعقلون","تعقلون","الالباب"]),
  dict(slug="alkutub", ar="الكتب السماوية: التوراة والإنجيل والزبور", cat=C_AQ, words=["التوراة","الانجيل","الزبور","زبورا","صحف"]),
  dict(slug="alwahy", ar="الوحي", cat=C_AQ, words=["الوحي","وحي","اوحينا","اوحى","يوحى","يوحي","اوحيت","اوحي","اوحيناه","اوحيتم","اوحينا"]),
  dict(slug="alamthal", ar="الأمثال في القرآن", cat=C_AQ, phrases=["ضرب الله مثلا","ضربنا للناس","يضرب الله الامثال","نضربها للناس","وتلك الامثال","كمثل","مثلهم كمثل","مثل الذين"]),
  dict(slug="alshirk", ar="الشرك بالله", cat=C_AQ, words=["الشرك","يشرك","يشركون","تشركوا","تشركون","اشركوا","اشركتم","اشرك","نشرك","المشركين","المشركون","المشركات","مشرك","مشركين","مشركون","مشركة"]),
  dict(slug="alnifaq", ar="النفاق والمنافقون", cat=C_AQ, words=["المنافقين","المنافقون","المنافقات","منافقين","نافقوا","النفاق","نفاقا"]),
  dict(slug="alhidayah", ar="الهداية", cat=C_AQ, words=["الهدى","هدى","هداكم","هدانا","هداهم","يهدي","يهديه","يهديهم","اهدنا","يهدين","المهتدين","مهتدون","المهتدون","اهتدى","اهتدوا"]),
  dict(slug="alnur", ar="النور", cat=C_AQ, words=["النور","نور","نورا","نوره","نورهم","نورنا"]),
  dict(slug="alsalam", ar="السلام", cat=C_AQ, words=["السلام","سلام","سلاما"]),
  dict(slug="albarakah", ar="البركة", cat=C_AQ, words=["بارك","باركنا","مبارك","مباركا","مباركة","بركات","بركاته","تبارك"]),
  dict(slug="alshifa", ar="الشفاء في القرآن", cat=C_AQ, words=["شفاء","يشفين","يشف"]),
  dict(slug="alruh", ar="الروح", cat=C_AQ, words=["الروح","روح","روحنا","روحه","روحا"], exclude=["12:87","56:89"]),
  dict(slug="alqalb", ar="القلب في القرآن", cat=C_AQ, words=["القلوب","قلوب","قلوبهم","قلوبكم","قلوبنا","قلبه","قلبك","قلبي","قلب","قلبين"]),
  # --- worship ---
  dict(slug="almasajid", ar="المساجد", cat=C_IB, words=["المسجد","مسجد","مسجدا","المساجد","مساجد"]),
  dict(slug="albayt-alharam", ar="الكعبة والبيت الحرام", cat=C_IB, words=["الكعبة","بكة","مكة"], phrases=["البيت الحرام","المسجد الحرام","البيت العتيق"], passage="2:125,2:127,2:158,3:96,3:97,14:37,22:26,22:29,106:3"),
  dict(slug="altaharah", ar="الطهارة والوضوء", cat=C_IB, words=["المتطهرين","المطهرين","يتطهرون","يتطهروا","فاطهروا","تطهيرا","ليطهركم","يطهركم","طهورا","فتيمموا","المطهرون","يطهرن","تطهرن"], passage="4:43,5:6"),
  dict(slug="qiyam-allayl", ar="قيام الليل", cat=C_IB, passage="3:17,17:79,25:64,32:16,39:9,51:17-18,52:49,73:1-6,73:20,76:26"),
  dict(slug="laylat-alqadr", ar="ليلة القدر", cat=C_IB, passage="2:185,44:3-4,97:1-5"),
  dict(slug="aljumuah", ar="صلاة الجمعة", cat=C_IB, passage="62:9-11"),
  dict(slug="alashhur-alhurum", ar="الأشهر الحرم", cat=C_IB, phrases=["الاشهر الحرم","الشهر الحرام","اربعة حرم","والشهر الحرام"]),
  dict(slug="alhady", ar="الهدي والأضاحي", cat=C_IB, words=["الهدي","هديا","البدن","القلائد"], phrases=["بهيمة الانعام"], passage="22:36-37,108:2"),
  dict(slug="alsadaqah", ar="الصدقة", cat=C_IB, words=["صدقة","الصدقات","صدقات","صدقاتكم","صدقاتهم","تصدقوا","تصدق","يتصدقوا","المتصدقين","المتصدقات","=فاصدق"]),
  dict(slug="alinfaq", ar="الإنفاق في سبيل الله", cat=C_IB, words=["ينفقون","ينفقونها","انفقوا","تنفقوا","تنفقون","ينفق","انفقتم","المنفقين","نفقة","نفقات","انفق","ينفقوا"]),
  dict(slug="amal-salih", ar="العمل الصالح", cat=C_IB, phrases=["عملوا الصالحات","عمل صالحا","يعمل من الصالحات","عملا صالحا","يعملون الصالحات","اعمل صالحا","اعملوا صالحا"]),
  # --- manners and dealings ---
  dict(slug="alamanah", ar="الأمانة", cat=C_AKH, words=["الامانة","الامانات","امانته","اماناتكم","اماناتهم","امانتهم"], phrases=["رسول امين"], passage="12:54,27:39,28:26"),
  dict(slug="alwafa-bilahd", ar="الوفاء بالعهد", cat=C_AKH, words=["بالعهد","العهد","بعهدي","بعهدكم","بعهدهم","عهدهم","عهده","عاهدوا","عاهدتم","عاهد","عاهدت","بعهده","عهدا"]),
  dict(slug="alkadhib", ar="الكذب", cat=C_AKH, words=["الكذب","كذبا","الكاذبين","الكاذبون","لكاذبون","كاذبين","كاذب","كاذبة","كاذبون"]),
  dict(slug="alkibr", ar="الكبر والاستكبار", cat=C_AKH, words=["المتكبرين","متكبر","استكبر","استكبروا","استكبرتم","يستكبرون","يستكبر","تستكبرون","المستكبرين","مستكبرين","مستكبرا","استكبارا","الكبرياء"]),
  dict(slug="alhasad", ar="الحسد", cat=C_AKH, words=["حاسد","يحسدون","حسدا","تحسدوننا","حسد"]),
  dict(slug="alzulm", ar="الظلم", cat=C_AKH, words=["الظلم","بظلم","ظلما","ظلموا","ظلمت","ظلمنا","ظلمهم","يظلمون","تظلمون","ظالم","ظالمي","الظالمين","الظالمون","ظالمين","ظالمون"]),
  dict(slug="alfasad", ar="الفساد في الأرض", cat=C_AKH, words=["الفساد","فسادا","تفسدوا","يفسدون","يفسد","المفسدين","مفسدين","المفسدون","مفسدون"]),
  dict(slug="alihsan", ar="الإحسان", cat=C_AKH, words=["الاحسان","احسان","احسانا","احسنوا","المحسنين","المحسنون","محسن","محسنون","محسنين","يحسنون"]),
  dict(slug="albirr", ar="البر", cat=C_AKH, words=["البر","برا","الابرار","ابرار","تبروا","بررة"], notIn="البحر|بحر"),
  dict(slug="alislah", ar="الإصلاح", cat=C_AKH, words=["اصلاح","الاصلاح","فاصلحوا","اصلحوا","الصلح","يصلحا","المصلحين","مصلحون","المصلح","تصلحوا"]),
  dict(slug="altijarah", ar="التجارة والبيع", cat=C_AKH, words=["تجارة","التجارة","تجارتهم","البيع","بيع","تبايعتم","ببيعكم"]),
  dict(slug="alkayl-walmizan", ar="الكيل والميزان", cat=C_AKH, words=["الكيل","المكيال","الميزان","القسطاس","المطففين","كالوهم","وزنوهم","اكتالوا"]),
  dict(slug="alriba", ar="الربا", cat=C_AKH, words=["الربا"], passage="30:39"),
  dict(slug="alkhamr", ar="الخمر والميسر", cat=C_AKH, words=["الخمر","الميسر"]),
  dict(slug="alghibah", ar="الغيبة والنميمة والسخرية", cat=C_AKH, passage="49:11-12,68:10-11,104:1"),
  dict(slug="adab-almajalis", ar="آداب الاستئذان والمجالس", cat=C_AKH, passage="24:27-29,24:58-59,33:53,58:11"),
  dict(slug="adab-alhujurat", ar="الآداب في سورة الحجرات", cat=C_AKH, passage="49:1-13"),
  dict(slug="ibad-alrahman", ar="صفات عباد الرحمن", cat=C_AKH, passage="25:63-77"),
  dict(slug="sifat-almuminin", ar="صفات المؤمنين", cat=C_AKH, passage="8:2-4,9:71,23:1-11,48:29"),
  dict(slug="wasaya-alanam", ar="الوصايا في سورة الأنعام", cat=C_AKH, passage="6:151-153"),
  dict(slug="wasaya-alisra", ar="الوصايا في سورة الإسراء", cat=C_AKH, passage="17:22-39"),
  dict(slug="wasaya-luqman", ar="وصايا لقمان لابنه", cat=C_AKH, passage="31:12-19"),
  # --- family and society ---
  dict(slug="alzawaj", ar="الزواج", cat=C_US, words=["النكاح","نكاحا","تنكحوا","تنكحوهن","فانكحوا","انكحوا","ينكح","ينكحن","ينكحها","انكحك","زوجناكها","نكحتم","نكح","يستنكحها"]),
  dict(slug="altalaq", ar="الطلاق والعدة", cat=C_US, words=["الطلاق","طلقتم","طلقها","طلقكن","المطلقات","العدة","عدتهن","فطلقوهن","طلقتموهن"]),
  dict(slug="almawarith", ar="المواريث والوصية", cat=C_US, words=["السدس","الثلث","ثلثا","الثلثان","النصف","الربع","الثمن","وصية","الوصية","يوصيكم","الكلالة","كلالة"]),
  dict(slug="aldhurriyyah", ar="الذرية والأبناء", cat=C_US, words=["ذرية","الذرية","ذريته","ذريتي","ذريتنا","ذرياتنا","ذرياتهم","ذريتهم","ذريتها"]),
  dict(slug="alfuqara", ar="الفقراء والمساكين", cat=C_US, words=["المساكين","مسكين","مسكينا","الفقراء","الفقير","فقيرا","فقراء"], phrases=["ابن السبيل"]),
  dict(slug="alhijab", ar="الحجاب والستر", cat=C_US, passage="7:26,24:30-31,33:53,33:59"),
  dict(slug="alhijrah", ar="الهجرة في سبيل الله", cat=C_US, words=["هاجروا","يهاجروا","المهاجرين","المهاجرون","مهاجرا","مهاجرات","المهاجرات","يهاجر","هاجر","مهاجر"]),
  # --- prophets ---
  dict(slug="adam", ar="آدم عليه السلام", cat=C_ANB, words=["ادم"]),
  dict(slug="nuh", ar="نوح عليه السلام", cat=C_ANB, words=["نوح","نوحا"]),
  dict(slug="ibrahim", ar="إبراهيم عليه السلام", cat=C_ANB, words=["ابراهيم"]),
  dict(slug="ismail", ar="إسماعيل عليه السلام", cat=C_ANB, words=["اسماعيل"]),
  dict(slug="ishaq-yaqub", ar="إسحاق ويعقوب عليهما السلام", cat=C_ANB, words=["اسحاق","يعقوب"]),
  dict(slug="yusuf", ar="يوسف عليه السلام", cat=C_ANB, words=["يوسف"]),
  dict(slug="lut", ar="لوط عليه السلام", cat=C_ANB, words=["لوط","لوطا"]),
  dict(slug="hud", ar="هود عليه السلام", cat=C_ANB, words=["هود"], phrases=["اخاهم هودا","يا هود"]),
  dict(slug="salih", ar="صالح عليه السلام", cat=C_ANB, phrases=["اخاهم صالحا","يا صالح","قوم صالح","ان صالحا مرسل"]),
  dict(slug="shuayb", ar="شعيب عليه السلام", cat=C_ANB, words=["شعيب","شعيبا"]),
  dict(slug="musa", ar="موسى عليه السلام", cat=C_ANB, words=["موسى"]),
  dict(slug="harun", ar="هارون عليه السلام", cat=C_ANB, words=["هارون"]),
  dict(slug="dawud", ar="داود عليه السلام", cat=C_ANB, words=["داوود"]),
  dict(slug="sulayman", ar="سليمان عليه السلام", cat=C_ANB, words=["سليمان"]),
  dict(slug="ayyub", ar="أيوب عليه السلام", cat=C_ANB, words=["ايوب"], passage="38:41-44"),
  dict(slug="yunus", ar="يونس عليه السلام", cat=C_ANB, words=["يونس"], phrases=["ذا النون","صاحب الحوت"], passage="37:139-148"),
  dict(slug="zakariyya-yahya", ar="زكريا ويحيى عليهما السلام", cat=C_ANB, words=["زكريا","يحيى"], exclude=["8:42","20:74","87:13"]),
  dict(slug="isa", ar="عيسى عليه السلام", cat=C_ANB, words=["عيسى","المسيح"], phrases=["ابن مريم"]),
  dict(slug="maryam", ar="مريم عليها السلام", cat=C_ANB, words=["مريم"]),
  dict(slug="ilyas-idris-alyasa", ar="إلياس وإدريس واليسع وذو الكفل", cat=C_ANB, words=["الياس","الياسين","ادريس","اليسع"], phrases=["ذا الكفل"]),
  dict(slug="muhammad", ar="محمد ﷺ في القرآن", cat=C_ANB, words=["محمد","احمد"]),
  # --- stories and events ---
  dict(slug="qissat-yusuf", ar="قصة يوسف عليه السلام", cat=C_QS, passage="12:4-101"),
  dict(slug="ashab-alkahf", ar="قصة أصحاب الكهف", cat=C_QS, passage="18:9-26"),
  dict(slug="musa-walkhidr", ar="قصة موسى والخضر", cat=C_QS, passage="18:60-82"),
  dict(slug="dhu-alqarnayn", ar="قصة ذي القرنين", cat=C_QS, passage="18:83-98"),
  dict(slug="sahib-aljannatayn", ar="قصة صاحب الجنتين", cat=C_QS, passage="18:32-44"),
  dict(slug="malikat-saba", ar="قصة سليمان وملكة سبأ", cat=C_QS, passage="27:20-44"),
  dict(slug="qarun", ar="قصة قارون", cat=C_QS, passage="28:76-82", words=["قارون"]),
  dict(slug="firawn", ar="فرعون في القرآن", cat=C_QS, words=["فرعون"]),
  dict(slug="ashab-alfil", ar="قصة أصحاب الفيل", cat=C_QS, passage="105:1-5"),
  dict(slug="ashab-alukhdud", ar="قصة أصحاب الأخدود", cat=C_QS, passage="85:4-10"),
  dict(slug="ashab-alsabt", ar="قصة أصحاب السبت", cat=C_QS, passage="2:65-66,7:163-166"),
  dict(slug="baqarat-bani-israil", ar="قصة بقرة بني إسرائيل", cat=C_QS, passage="2:67-73"),
  dict(slug="talut-wajalut", ar="قصة طالوت وجالوت", cat=C_QS, passage="2:246-251"),
  dict(slug="ibnay-adam", ar="قصة ابني آدم", cat=C_QS, passage="5:27-31"),
  dict(slug="ashab-alqaryah", ar="قصة أصحاب القرية", cat=C_QS, passage="36:13-29"),
  dict(slug="almaidah", ar="قصة المائدة", cat=C_QS, passage="5:112-115"),
  dict(slug="alisra-walmiraj", ar="الإسراء والمعراج", cat=C_QS, passage="17:1,53:1-18"),
  dict(slug="ghazwat-badr", ar="غزوة بدر", cat=C_QS, passage="3:123-127,8:5-19,8:41-48"),
  dict(slug="ghazwat-uhud", ar="غزوة أحد", cat=C_QS, passage="3:121-122,3:139-175"),
  dict(slug="ghazwat-alahzab", ar="غزوة الأحزاب (الخندق)", cat=C_QS, passage="33:9-27"),
  dict(slug="ghazwat-hunayn", ar="غزوة حنين", cat=C_QS, passage="9:25-27"),
  dict(slug="sulh-alhudaybiyah", ar="صلح الحديبية وسورة الفتح", cat=C_QS, passage="48:1-29"),
  dict(slug="hadith-alifk", ar="حادثة الإفك", cat=C_QS, passage="24:11-26"),
  # --- the universe and nature ---
  dict(slug="alma", ar="الماء", cat=C_KAW, words=["الماء","ماء","ماءها","ماءكم"]),
  dict(slug="almatar", ar="المطر والغيث", cat=C_KAW, words=["المطر","مطرا","مطر","الغيث","غيث","الودق","مدرارا"]),
  dict(slug="alriyah", ar="الرياح", cat=C_KAW, words=["الرياح","الريح","ريحا","ريح"], exclude=["8:46","12:94"]),
  dict(slug="albahr", ar="البحر", cat=C_KAW, words=["البحر","البحار","البحرين","بحر"]),
  dict(slug="aljibal", ar="الجبال", cat=C_KAW, words=["الجبال","الجبل","جبال","جبالا","جبل"]),
  dict(slug="alshams-walqamar", ar="الشمس والقمر", cat=C_KAW, words=["الشمس","القمر"]),
  dict(slug="alnujum", ar="النجوم والكواكب", cat=C_KAW, words=["النجوم","الكواكب","كوكب","كوكبا","بمصابيح","البروج","بروجا"]),
  dict(slug="allayl-walnahar", ar="الليل والنهار", cat=C_KAW, phrases=["الليل والنهار","النهار والليل","الليل على النهار","النهار على الليل","الليل في النهار","النهار في الليل","الليل النهار"]),
  dict(slug="khalq-alsamawat", ar="خلق السماوات والأرض", cat=C_KAW, phrases=["خلق السماوات","السماوات والارض في ستة"]),
  dict(slug="alnabat", ar="النبات والثمار", cat=C_KAW, words=["النخل","نخل","نخيل","النخيل","نخلة","النخلة","الزيتون","زيتونة","الرمان","رمان","التين","الاعناب","اعناب","عنب","عنبا","الزرع","زرع","زرعا","النبات","نبات","نباتا","الثمرات","ثمرات","فاكهة","الفاكهة"]),
  dict(slug="alanam", ar="الأنعام والدواب", cat=C_KAW, words=["الانعام","انعاما","الابل","ابل","البقر","الغنم","غنم","الضان","المعز","الخيل","البغال","الحمير","دابة","الدواب"]),
  dict(slug="altayr", ar="الطير", cat=C_KAW, words=["الطير","طيرا","طير","الهدهد","غرابا"]),
  dict(slug="alhasharat", ar="النحل والنمل والعنكبوت", cat=C_KAW, words=["النمل","نملة","النحل","العنكبوت","الذباب","ذبابا","بعوضة","الجراد","القمل","الفراش"]),
  dict(slug="almaadin", ar="الحديد والمعادن", cat=C_KAW, words=["الحديد","حديد","حديدا","النحاس","نحاس","القطر","الذهب","الفضة","فضة"]),
  dict(slug="allibas", ar="اللباس والزينة", cat=C_KAW, words=["لباس","لباسا","اللباس","لباسهم","ثيابك","ثيابهم","ثياب","زينة","زينتكم","زينتهن","الزينة"]),
  dict(slug="altaam", ar="الطعام والطيبات", cat=C_KAW, phrases=["كلوا واشربوا","كلوا من الطيبات","كلوا من طيبات","الطيبات من الرزق","فكلوا مما","كلوا مما"]),
  # --- added 2026-12-11 ---
  dict(slug="albasmalah", ar="البسملة في القرآن", cat=C_AQ, phrases=["بسم الله"]),
  dict(slug="alhamd", ar="الحمد لله", cat=C_AQ, phrases=["الحمد لله","له الحمد","فلله الحمد"]),
  dict(slug="alistiadhah", ar="الاستعاذة بالله", cat=C_AQ, words=["اعوذ","فاستعذ","عذت","يعوذون","اعيذها","معاذ"]),
  dict(slug="asma-allah-alhusna", ar="الأسماء الحسنى", cat=C_AQ, passage="7:180,17:110,20:8,59:22-24"),
  dict(slug="alrida", ar="الرضا ورضوان الله", cat=C_AQ, words=["رضوان","رضوانا","رضوانه","مرضاة","مرضات","رضي","راضية","مرضية","رضيت","يرضاه","ترضاه"]),
  dict(slug="alsakinah", ar="السكينة", cat=C_AQ, words=["السكينة","سكينته","سكينة"]),
  dict(slug="alsihr", ar="السحر في القرآن", cat=C_AQ, words=["السحر","سحر","ساحر","الساحر","السحرة","سحرة","الساحرون","ساحرون","ساحران","لساحران","سحار","مسحورا","مسحورون","المسحرين","تسحرون"], exclude=["54:34"]),
  dict(slug="yajuj-majuj", ar="يأجوج ومأجوج", cat=C_AQ, words=["ياجوج","ماجوج"]),
  dict(slug="alruya", ar="الرؤى والأحلام", cat=C_AQ, words=["رؤياك","رؤياي","الرؤيا","احلام","الاحلام"]),
  dict(slug="alhayat-aldunya", ar="الحياة الدنيا", cat=C_AQ, phrases=["الحياة الدنيا"]),
  dict(slug="almal-walawlad", ar="المال والأولاد", cat=C_AQ, phrases=["اموالكم واولادكم","اموالهم واولادهم","اموالهم ولا اولادهم","المال والبنون","الاموال والاولاد","مال وبنون","اموال وبنين"]),
  dict(slug="alsalah-ala-alnabi", ar="الصلاة على النبي ﷺ", cat=C_AQ, passage="33:56"),
  dict(slug="taat-allah-walrasul", ar="طاعة الله والرسول", cat=C_AQ, phrases=["اطيعوا الله","يطع الله","يطع الرسول","اطيعوا الرسول","اطاع الله"]),
  dict(slug="alkhushu", ar="الخشوع", cat=C_AQ, words=["خاشعون","الخاشعين","خاشعين","خاشعا","الخاشعات","خشوعا","تخشع","خشعت"]),
  dict(slug="alikhlas", ar="الإخلاص في العبادة", cat=C_AQ, phrases=["مخلصين له الدين","مخلصا له الدين","مخلصا له ديني","اخلصوا دينهم","له مخلصون","الدين الخالص"]),
  dict(slug="khawatim-albaqarah", ar="خواتيم سورة البقرة", cat=C_IB, passage="2:285-286"),
  dict(slug="almuawwidhat", ar="المعوذات: الإخلاص والفلق والناس", cat=C_IB, passage="112:1-4,113:1-5,114:1-6"),
  dict(slug="awwal-ma-nazal", ar="أول ما نزل من القرآن", cat=C_IB, passage="96:1-5"),
  dict(slug="awakhir-alhashr", ar="أواخر سورة الحشر", cat=C_IB, passage="59:21-24"),
  dict(slug="alkaffarat", ar="الكفارات", cat=C_IB, words=["كفارة","كفارته"]),
  dict(slug="almuharramat-mina-altaam", ar="المحرمات من الطعام", cat=C_IB, passage="2:173,5:3,6:145,16:115"),
  dict(slug="tahwil-alqiblah", ar="تحويل القبلة", cat=C_IB, passage="2:142-150"),
  dict(slug="kazm-alghayz", ar="كظم الغيظ والعفو عن الناس", cat=C_AKH, passage="3:133-136,42:36-43"),
  dict(slug="albukhl", ar="البخل والشح", cat=C_AKH, words=["البخل","يبخلون","بخلوا","يبخل","بخل","الشح","شح","اشحة"]),
  dict(slug="alisraf", ar="الإسراف والتبذير", cat=C_AKH, words=["المسرفين","المسرفون","مسرف","تسرفوا","يسرفوا","اسرفوا","تبذر","المبذرين","تبذيرا","اسرافا"]),
  dict(slug="alshura", ar="الشورى", cat=C_AKH, words=["شورى","وشاورهم","تشاور"]),
  dict(slug="ayat-aldayn", ar="آية الدَّين وتوثيق الحقوق", cat=C_AKH, passage="2:282-283"),
  dict(slug="silat-alrahim", ar="صلة الرحم وذوو القربى", cat=C_US, phrases=["ذي القربى","ذوي القربى","ذا القربى","اولي القربى","اولو الارحام","ارحامكم","به والارحام"]),
  dict(slug="alradaah", ar="الرضاعة", cat=C_US, words=["الرضاعة","ارضعنكم","يرضعن","ارضعيه","المراضع","مرضعة","ترضعوا","ارضعن"]),
  dict(slug="alqisas", ar="القصاص", cat=C_US, words=["القصاص","قصاص"]),
  dict(slug="ad-wathamud", ar="عاد وثمود", cat=C_QS, words=["عاد","عادا","ثمود"], exclude=["2:173","2:275","5:95","6:145","16:115","36:39"]),
  dict(slug="madyan-walaykah", ar="أصحاب مدين والأيكة", cat=C_QS, words=["مدين","الايكة","ليكة"]),
  dict(slug="sulayman-walnamlah", ar="قصة سليمان والنملة", cat=C_QS, passage="27:15-19"),
  dict(slug="ibrahim-walasnam", ar="قصة إبراهيم وتحطيم الأصنام", cat=C_QS, passage="21:51-70"),
  dict(slug="qissat-aldhabih", ar="قصة الذبيح: رؤيا إبراهيم وفداء ابنه", cat=C_QS, passage="37:99-111"),
  dict(slug="mumin-al-firawn", ar="مؤمن آل فرعون", cat=C_QS, passage="40:28-45"),
  dict(slug="wiladat-isa", ar="قصة مريم وولادة عيسى عليهما السلام", cat=C_QS, passage="19:16-34"),
  dict(slug="ashab-aljannah", ar="قصة أصحاب الجنة (البستان)", cat=C_QS, passage="68:17-33"),
  dict(slug="naqat-salih", ar="ناقة صالح", cat=C_QS, phrases=["ناقة الله"], words=["الناقة"]),
  dict(slug="alard-almuqaddasah", ar="الأرض المقدسة وتيه بني إسرائيل", cat=C_QS, passage="5:20-26"),
  dict(slug="harut-marut", ar="هاروت وماروت", cat=C_QS, passage="2:102"),
  dict(slug="safinat-nuh", ar="سفينة نوح والطوفان", cat=C_QS, passage="11:36-48"),
  dict(slug="alhijrah-alnabawiyyah", ar="الهجرة النبوية والغار", cat=C_QS, passage="8:30,9:40"),
  dict(slug="alshuhada", ar="الشهداء أحياء عند ربهم", cat=C_QS, passage="2:154,3:169-171"),
  dict(slug="albarq-walraad", ar="البرق والرعد والسحاب", cat=C_KAW, words=["البرق","برق","الرعد","رعد","السحاب","سحاب","سحابا"]),
  dict(slug="atwar-khalq-alinsan", ar="أطوار خلق الإنسان", cat=C_KAW, passage="22:5,23:12-14,40:67,75:37-39,86:5-7"),
  # --- added 2026-12-25: what people search for ("آيات عن الرزق") and had no page ---
  dict(slug="alrizq", ar="الرزق", cat=C_AQ, words=["الرزق","رزق","رزقا","رزقه","رزقها","رزقهم","رزقهن","رزقكم","رزقنا","رزقوا","رزقناه","رزقناهم","رزقناكم","رزقني","يرزق","يرزقكم","يرزقها","يرزقه","يرزقون","ترزق","ترزقانه","نرزقك","نرزقكم","نرزقهم","ليرزقنهم","لرزقنا","ارزق","ارزقنا","ارزقهم","ارزقوهم","الرازقين","رازقين","الرزاق"]),
  dict(slug="alyusr", ar="اليسر بعد العسر", cat=C_AQ, words=["يسرا","اليسر","لليسرى","ميسرة","العسر","العسرة"], exclude=["51:3"]),
  dict(slug="alibtila", ar="الابتلاء والبلاء", cat=C_AQ, words=["بلاء","البلاء","يبلوكم","ليبلوكم","ليبلو","ليبلونكم","ليبلوني","لنبلونكم","نبلوهم","لنبلوهم","نبلوكم","نبلو","بلوناهم","بلونا","ابتلاه","ابتلى","ابتلي","مبتليكم","ليبتليكم","ليبتلي","لتبلون","لمبتلين"]),
  dict(slug="alhuzn", ar="الحزن", cat=C_AQ, words=["يحزنون","تحزن","يحزنك","ليحزنك","تحزنوا","تحزنون","الحزن","تحزني","حزنا","حزني","ليحزنني","يحزنهم","يحزن","ليحزن"]),
  dict(slug="alyas", ar="اليأس والقنوط", cat=C_AQ, words=["يئس","يياس","يئسوا","ليئوس","يئوس","يئوسا","استياسوا","استياس","تياسوا","يئسن","يقنط","يقنطون","تقنطوا","قنطوا","قنوط","القانطين"], exclude=["5:3","65:4"]),
  dict(slug="man-yuhibbuhum-allah", ar="من يحبهم الله ومن لا يحبهم", cat=C_AKH, phrases=["الله يحب","لا يحب","يحبهم ويحبونه","يحببكم الله"]),
  dict(slug="alnasr", ar="النصر", cat=C_AQ, words=["النصر","نصر","نصرا","نصره","بنصره","بنصر","نصركم","نصرنا","نصرناه","نصرناهم","ينصركم","لينصرن","لينصرنه","ينصرك","ينصره","ينصرنا","ينصرني","انصرنا","انصرني","لننصر","لننصرنكم","تنصروا"]),
  dict(slug="alfalah", ar="الفلاح والفوز", cat=C_AKH, words=["المفلحون","المفلحين","تفلحون","تفلحوا","يفلح","يفلحون","افلح","الفوز","فوزا","الفائزون","افوز"]),
  dict(slug="alqabr", ar="القبر والبرزخ", cat=C_AQ, words=["القبور","قبره","المقابر","فاقبره","برزخ","الاجداث"], exclude=["25:53","55:20"]),
  dict(slug="albaath", ar="البعث بعد الموت", cat=C_AQ, words=["البعث","مبعوثون","لمبعوثون","بمبعوثين","لتبعثن","يبعثون","تبعثون","يبعثوا","يبعثهم","بعثناكم","بعثنا","النشور","نشورا","بمنشرين","انشره"], keep=r"البعث|بعوث|لتبعثن|بعثون|يبعثوا|يبعثهم|بعثناكم من|من بعثنا|نشور|بمنشرين|انشره", exclude=["25:3","25:47"]),
  dict(slug="alhisab", ar="الحساب والميزان", cat=C_AQ, words=["الحساب","حساب","حسابا","حسابه","حسابهم","حسابيه","الموازين","موازينه"], exclude=["10:5","17:12","55:7"]),
  dict(slug="alnisa", ar="النساء والمرأة", cat=C_US, words=["النساء","نساء","نساءكم","نساءهم","نساءنا","للنساء","نسوة","النسوة","امراة","امرات","امراته","امراتك","امراتي","امراتان","امراتين","لامراته"]),
  dict(slug="alamr-bilmaruf", ar="الأمر بالمعروف والنهي عن المنكر", cat=C_AKH, phrases=["يامرون بالمعروف","تامرون بالمعروف","يامرهم بالمعروف","الامرون بالمعروف","امروا بالمعروف","امر بالمعروف"]),
  dict(slug="aldawah-ila-allah", ar="الدعوة إلى الله", cat=C_AKH, passage="3:104,12:108,16:125,28:87,33:45-46,41:33-35"),
  dict(slug="alukhuwwah", ar="الأخوة بين المؤمنين", cat=C_US, passage="3:103,9:11,15:47,49:10,59:10"),
]

# How often a hand-picked topic's word occurs in the whole Quran, with every form of it: people ask
# "كم مرة ذكر الصبر في القرآن". Written to topics-more.ts as WORD_COUNTS.
COUNTS = {
  "sabr": dict(rx=r"صا?بر|صبار|صطبر"),
  "shukr": dict(rx=r"شكر|شكور|شاكر"),
  "tawbah": dict(words="تاب تابا تابوا يتوب يتوبوا يتوبون ليتوبوا توبوا تبت تبتم اتوب تتوبا يتب تب التواب تواب توابا التوابين التوبة توبة توبتهم التوب التائبون تائبات متاب متابا", exclude=["111:1"]),
  "alrizq": dict(rx=r"رزق|رازق|رزاق"),
}

def count_words(c):
    n, keys = 0, 0
    rx = re.compile(c["rx"]) if c.get("rx") else re.compile("^[وف]?(?:" + "|".join(c["words"].split()) + ")$")
    for k in KEYS:
        if k in c.get("exclude", []):
            continue
        hits = sum(1 for w in TEXT[k].split() if rx.search(w))
        n += hits
        keys += hits > 0
    return n, keys

def main():
    seen = set()
    rows = []
    for t in T:
        assert t["slug"] not in seen, t["slug"]
        seen.add(t["slug"])
        keys, total = build(t)
        rule = []
        if t.get("words"): rule.append("words: " + "، ".join(w.lstrip("=") for w in t["words"]))
        if t.get("phrases"): rule.append("phrases: " + "، ".join(t["phrases"]))
        if t.get("passage"): rule.append("passage: " + t["passage"])
        rows.append((t, keys, total, " | ".join(rule)))
        if "-v" in sys.argv:
            print(f"{len(keys):3d}/{total:<3d} {t['slug']:28s} {t['ar']}")
            if "-vv" in sys.argv:
                for k in keys[:3]: print("       ", k, TEXT[k][:90])
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("/**\n * Arabic Quran topics built by scripts/topics/build_topics.py from the Quran text (do not edit by hand):\n")
        f.write(" * each topic is the ayahs in which its words or phrases occur, or a well-known passage given by surah\n")
        f.write(" * and ayah numbers. Pages are made in Arabic and English (pages/[locale]/topics/[slug].astro).\n */\n")
        f.write('import type { TopicCategory } from "./topics";\n\n')
        f.write("export interface WordTopic {\n  slug: string;\n  ar: string;\n  cat: TopicCategory;\n  kind: \"words\" | \"passage\";\n  /** All the ayahs that match; keys holds at most 40 of them, spread over the Quran. */\n  total: number;\n  keys: string[];\n}\n\n")
        f.write("export const MORE_TOPICS: WordTopic[] = [\n")
        for t, keys, total, rule in rows:
            kind = "passage" if t.get("passage") and not t.get("words") and not t.get("phrases") else "words"
            f.write(f"  // {rule}\n")
            f.write("  { slug: " + json.dumps(t["slug"]) + ", ar: " + json.dumps(t["ar"], ensure_ascii=False) + ", cat: " + json.dumps(t["cat"]) + ", kind: " + json.dumps(kind) + ", total: " + str(total) + ", keys: " + json.dumps(keys) + " },\n")
        f.write("];\n\n")
        f.write("/** Topics whose word was counted in the whole Quran with all its forms: occurrences and ayahs. */\n")
        f.write("export const WORD_COUNTS: Record<string, { times: number; ayahs: number }> = {\n")
        for slug, c in COUNTS.items():
            times, n = count_words(c)
            f.write(f"  {slug}: {{ times: {times}, ayahs: {n} }},\n")
        f.write("};\n")
    print(len(rows), "topics written to", os.path.relpath(OUT))

main()
