# Play Store listing copy

Draft for the app `com.kunuzalmihrab.app`. Nothing here is submitted yet. Limits are Google's:
title 30 characters, short description 80, full description 4000
(https://support.google.com/googleplay/android-developer/answer/9866151).

## 1. App name (30 characters max)

Arabic (default language): `كنوز المحراب: القرآن الكريم` (27)

English: `Kunuz Al Mihrab: Quran` (22)

## 2. Short description (80 characters max)

Arabic (76):
```
قرآن كامل، ٢٤٤ قارئًا، بحث عربي، حفظ وتسميع، وتحميل للسور للعمل بدون إنترنت.
```

English (75):
```
The full Quran, offline: 244 reciters, Arabic search, memorisation, no ads.
```

## 3. Full description (4000 characters max)

### Arabic

```
كنوز المحراب: القرآن الكريم بين يديك.

اقرأ المصحف كاملًا، واستمع لأشهر القراء، واحفظ وردك، وابحث في الآيات، من غير إعلانات ومن غير حساب.

المصحف
• ١١٤ سورة، ٣٠ جزءًا، ٦٠٤ صفحات، بالرسم العثماني والرسم الميسّر.
• علامات الأجزاء والأحزاب وأرباع الأجزاء ومواضع السجدة.
• وضع ليلي، وأحجام خط، وإعدادات قراءة تُحفظ على جهازك.

الاستماع
• ٢٤٤ قارئًا و٢٩٩ رواية، مع تصفية حسب الرواية والقارئ.
• مشغّل كامل: قائمة تشغيل، تكرار، تشغيل عشوائي، سرعة، مؤقّت نوم، واستكمال من حيث توقفت.
• أزرار التحكم على شاشة القفل، والتشغيل يكمل والشاشة مقفولة.
• إذاعة القرآن: محطات تُشغّل التلاوات وحدها بلا توقف.

بدون إنترنت
• نزّل السور التي تريدها بصوت قارئك المفضّل واستمع لها بدون شبكة.
• المصحف وصفحاته الرئيسية تُحفظ على جهازك بعد أول زيارة.

البحث والحفظ
• بحث عربي يعمل بالتشكيل وبدونه، وبالعبارة الكاملة أو بداية الكلمة.
• الحفظ والتسميع: استمع وكرّر، أخفِ الآيات واكشفها، وسمّع بصوتك ليُظهر لك الصواب والخطأ.
• دروس التجويد خطوة بخطوة، بأمثلة ملوّنة من المصحف تسمعها بصوت القارئ.

كل يوم
• مواقيت الصلاة حسب مدينتك، والوقت المتبقي على الصلاة القادمة، واتجاه القبلة.
• علامات مرجعية وسجل قراءة و«أكمل القراءة».

الثقة
• صفحة توثيق تبيّن مصدر النص والقراءات.
• بدون إعلانات، وبدون تتبّع شخصي، وبدون حساب. تسجيل الدخول بحساب Quran ID اختياري للمزامنة فقط.

كنوز المحراب صدقة جارية. نسأل الله أن ينفع به.
```

### English

```
Kunuz Al Mihrab: the Quran in your pocket.

Read the full mushaf, listen to the reciters you love, memorise your daily portion and search
the verses. No ads and no account.

THE MUSHAF
• 114 surahs, 30 juz, 604 pages, in Uthmani and simplified script.
• Juz, hizb and quarter markers, and sajdah marks.
• Dark mode, text sizes and reading settings saved on your device.

LISTENING
• 244 reciters and 299 recitations, filterable by reciter and riwayah.
• A full player: queue, repeat, shuffle, speed, sleep timer, and resume where you stopped.
• Lock screen controls, so playback keeps going with the screen off.
• Quran radio: stations that play recitations back to back.

OFFLINE
• Download the surahs you want and listen with no connection.
• The mushaf and the main pages are saved on your device after the first visit.

SEARCH AND MEMORISATION
• Arabic search with or without tashkeel, exact phrase or word start.
• Memorisation: listen and repeat, hide and reveal verses, and recite aloud to have the app
  show you what is right and what is wrong.
• Tajweed lessons step by step, with colour-coded examples from the mushaf you can hear.

EVERY DAY
• Prayer times for your city, a countdown to the next prayer, and the qibla direction.
• Bookmarks, reading history and continue reading.

TRUST
• A provenance page that shows where the text and the recitations come from.
• No ads, no personal tracking, no account. Signing in with Quran ID is optional and only for sync.

Kunuz Al Mihrab is an ongoing charity. May Allah make it beneficial.
```

## 4. Category and tags

- Category: Education. (Books and Reference is the reasonable alternative; pick one and keep it.)
- Tags: Quran, Islam, Books, Education, Audio.
- Contact: the developer email on the listing has to be one he reads. The site publishes a
  WhatsApp number and a Facebook page, not an email.

## 5. Content rating (IARC questionnaire)

Answers that fit this app: no violence, no sexuality, no profanity, no gambling, no drugs or
alcohol, no user-generated content or chat, no sharing of the user's location with other users,
no ads, no in-app purchases. Religious text and education are not a rating trigger. Expect
Everyone / 3+. The questionnaire itself is filled in Play Console; these are the answers to give it.

## 6. Data safety (draft answers)

- No advertising and no ad SDKs.
- No account needed. The optional Quran ID sign-in stores a first name and sign-in data to sync
  with the reader's Quran.com account.
- Analytics: Cloudflare Web Analytics, cookieless, no personal tracking (as the site's privacy
  page states).
- Data is encrypted in transit; the whole site is HTTPS.
- Audio is streamed from third-party reciter hosts, so the app makes network requests to them.
- Nothing is sold.

## 7. Missing before submission

- A public contact email for the listing.
- The privacy policy needs an account-deletion section plus a web deletion page, because the
  optional Quran ID sign-in counts as account creation under the User Data policy
  (https://support.google.com/googleplay/android-developer/answer/10144311).
- A 1024x500 feature graphic.
- 2 to 8 phone screenshots, PNG or JPEG, each side between 320 and 3840 px.
