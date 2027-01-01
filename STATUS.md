# Status

**As of 26 December 2026.** `main` is at `b41685b` (#135), and it is what visitors see: Cloudflare published it on 25 December at 21:54 UTC.

This page is written by hand, so it can fall behind. What GitHub itself shows is always newer: [merged](https://github.com/5aledelaraby/kunuzalmihrab/pulls?q=is%3Apr+is%3Amerged+sort%3Aupdated-desc), [open](https://github.com/5aledelaraby/kunuzalmihrab/pulls), and the check `Workers Builds: kunuz-al-mihrab` on the newest commit of [`main`](https://github.com/5aledelaraby/kunuzalmihrab/commits/main) for "is it live". How that works: [AGENTS.md](AGENTS.md).

## Published

Everything in `main`. The sections: Quran and mushaf view, reciters and player, radio, tafsir, التسميع and memorization, tajweed, hadith (10 collections), 595 books, encyclopedia (179 topics), stories, topics, adhkar and duas, names of Allah, prayer times, qibla, Hijri date, search, video maker, install page.

## Waiting

| What                                                                                                                                                                             | Where                                                                                      | Waits for                                                                                                                                                                                                            |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A reminder 15 minutes before Fajr on the prayer page                                                                                                                             | #134, draft                                                                                | The owner's yes                                                                                                                                                                                                      |
| New pictures from Blender, in this order: about 25 section icons, the home page's hero, a share card per surah, the app icon and splash. Then a home page that opens like an app | no picture in the code yet                                                                 | The owner's word on the first step, shown to him as pictures: one icon, the hero and a mock-up of the home page                                                                                                      |
| Blender on GitHub: scripts that make the site's 3D icons, and a workflow for whoever can't run Blender                                                                           | #137, draft. How to use it: `tools/blender/README.md` on its branch, `tools/blender-icons` | The owner's yes. The scripts run from the branch before the merge; the **Run workflow** button shows only once it is on `main`                                                                                       |
| Ayah of the day and khatma reminders                                                                                                                                             | not started                                                                                | After the Fajr reminder                                                                                                                                                                                              |
| Android app                                                                                                                                                                      | #16, open since 23 December                                                                | The Google Play account. #16 speaks of making a new signing key, while `tools/android/README.md` says that the key exists and is with the owner: the two have to be settled before #16 is merged or its workflow run |
| iPhone app                                                                                                                                                                       | not started                                                                                | The owner's decision                                                                                                                                                                                                 |
| The interface's words in 17 languages, and the bubbles, read by native speakers                                                                                                  | in `main`                                                                                  | Reviewers                                                                                                                                                                                                            |
| `data/sources/tanzil-quran-uthmani-marks-1.1.txt`, `unknown` in the licence register: keep or take out                                                                           | in `main`                                                                                  | The owner's decision                                                                                                                                                                                                 |
| #52, share pictures of ayah pages                                                                                                                                                | open                                                                                       | Closing: its change went live with #74                                                                                                                                                                               |

Live, and tried on a computer only so far: #132 (last line of a surah), #133 («كمّل القراءة»), #135 (still icons), #126 to #130 (home page, install steps, back-to-top).

## Latest changes

Dates as GitHub shows them (UTC).

| Date                   | What                                                                         | PR                             |
| ---------------------- | ---------------------------------------------------------------------------- | ------------------------------ |
| 25 Dec, 21:51          | The home page's section icons stand still                                    | #135                           |
| 25 Dec, 17:43 to 18:47 | «كمّل القراءة» lands on the exact ayah; the last line of every surah is whole | #131 #132 #133                 |
| 25 Dec, 13:21 to 17:03 | Continue reading, account in one line, three looks, lighter font             | #120 #121 #122 #123            |
| 25 Dec, 12:48 to 16:43 | Home page top, install steps, titles, back-to-top button                     | #126 #127 #128 #130            |
| 25 Dec                 | Search by voice, search in every list, first-visit bubbles                   | #107, #109 to #115, #124, #129 |
| 25 Dec                 | Player: «استمع من هنا», keyboard and screen readers                          | #81 #108                       |
| 24 and 25 Dec          | Books and encyclopedia                                                       | #85 #90 #93 #98                |
| 24 Dec                 | Data moved to the private repository; Cloudflare publishes by itself         | #58 #60                        |

All of 24 to 26 December (Hanoi time), by subject: [docs/changes-2026-12.md](docs/changes-2026-12.md).
