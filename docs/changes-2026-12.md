# What changed from 24 to 26 December 2026

Every line is live. One pull request is one commit on `main`, so each can be reverted alone; where a later one builds on it, that is said. For anything newer, GitHub's own list is the truth: [merged pull requests, newest first](https://github.com/5aledelaraby/kunuzalmihrab/pulls?q=is%3Apr+is%3Amerged+sort%3Aupdated-desc).

## How the site is built and published

| PR       | What changed                                                                                           |
| -------- | ------------------------------------------------------------------------------------------------------ |
| #58      | 122 licensed data files moved to the private repository `kunuzalmihrab-data`; every build fetches them |
| #60      | Cloudflare builds and publishes by itself after each merge                                             |
| #61      | The data gates are tested against broken data, and run before every publish                            |
| #73      | [licence-gate.md](licence-gate.md) says plainly that the gate is off in production                     |
| #57 #103 | Two browser tests brought in line with the site                                                        |

## The player, recitation and voice

| PR             | What changed                                                                                          |
| -------------- | ----------------------------------------------------------------------------------------------------- |
| #81            | Player: keyboard and screen readers; its options close over a book without reloading the page         |
| #108           | «استمع من هنا» moves at once when that surah already plays                                            |
| #70 #94        | التسميع keeps listening, goes on from surah to surah, and uses the AI only when the reader chooses it |
| #107 #109      | Search in every list of reciters, opened by a press on the reciter's name                             |
| #115 #124 #129 | Search by voice in those lists; #124 and #129 make it work every time on an iPhone                    |

## Reading

| PR             | What changed                                                                            |
| -------------- | --------------------------------------------------------------------------------------- |
| #120 #131 #133 | «كمّل القراءة» on the home page opens the ayah where the reader stopped                  |
| #132           | The last line of a surah is whole in the mushaf view                                    |
| #125           | The reading bar no longer trembles                                                      |
| #122           | The look has three choices: auto, light, dark. The beige reading colours come with auto |
| #121           | The Quran.com account is one line in the settings                                       |

## Books, encyclopedia, hadith

| PR          | What changed                                                                              |
| ----------- | ----------------------------------------------------------------------------------------- |
| #85 #90 #98 | 595 classical books with a reader and search. Source and licence: `tools/books/README.md` |
| #93         | The encyclopedia: 179 topics with their chapters in the books                             |
| #99 #100    | Addresses that answered 404; the reader's bar stays clear of the player                   |
| #89         | One broken letter restored in each of 76 hadith                                           |

## Search engines and languages

| PR                          | What changed                                                                                     |
| --------------------------- | ------------------------------------------------------------------------------------------------ |
| #64                         | `robots.txt` had shut the Turkish and Thai pages                                                 |
| #65 #101                    | Dead links and addresses without a language                                                      |
| #66 #68 #69 #71 #74 #77 #78 | Titles, surah facts, topics, stories, hadith books and juz pages in the words people search with |
| #75 #97                     | Prayer times of 73 Egyptian and 91 Gulf cities; qibla and prayer pages in 19 languages           |
| #83 #84 #86 #87 #91 #96 #97 | Tajweed, memorization, Hijri date, adhkar, 188 topics in English, names of Allah, Quran duas     |
| #67 #82 #88                 | Interface words in all 19 languages                                                              |

## Look, ease of use, speed

| PR                                 | What changed                                                                                    |
| ---------------------------------- | ----------------------------------------------------------------------------------------------- |
| #59 #102 #105                      | 3D section icons, and their motion on the home page                                             |
| #62 #63 #79 #106 #117 #123         | First load, offline reading, slow connections, a lighter Arabic font                            |
| #72 #80 #92 #95 #113 #114          | Keyboard, contrast, Back on iPhone, styles after a publish                                      |
| #110 #111 #112                     | Search in long lists, and first-visit bubbles in every section                                  |
| #116 #118 #119 #126 #127 #128 #130 | Type, cards, footer, top of the home page, titles, back-to-top button, install steps per device |
| #76                                | Contact messages and visit counts are not lost                                                  |

Closed without merging: #104 (the same fix as #103).
