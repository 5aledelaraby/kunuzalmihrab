# Integrations

All providers are reached through typed adapters in `packages/sources` (Zod-validated responses, timeouts, retries with backoff on network/5xx/429, no retry on schema errors, typed `ProviderError`). The application never calls a provider directly at runtime except for audio streaming.

| Provider                           | Used for                                                                                                             | How                                                  | Terms status              | Notes                                                                                                                                                 |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Quran.com API v4                   | Surah metadata, Uthmani and simple script, verse layout (juz/hizb/rub/page/sajdah), Saheeh International translation | Import (`pnpm data:import`)                          | **pending**               | Confirm which Quran.Foundation terms apply to the public v4 endpoints and the attribution required; record the original publisher of the text edition |
| AlQuran.cloud API v1               | Independent cross-check of counts, juz starts, sajdah, pages                                                         | Import only (nothing stored)                         | **pending**               | —                                                                                                                                                     |
| MP3Quran API v3                    | Reciters, recitations, riwayat, surah availability, audio file locations; radio (adapter ready)                      | Import + browser streams audio from MP3Quran servers | **pending**               | Audio is linked, not copied or rebroadcast; confirm permission/attribution for linking and directory display                                          |
| Saheeh International (translation) | English meanings                                                                                                     | Via Quran.com                                        | **pending** — copyrighted | Permission of the rights holder likely needed for production                                                                                          |

## Planned integrations (to evaluate before use)

| Need                 | Candidates to evaluate                                                                                      | What to verify                                                                                                     |
| -------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Tafsir               | Quran.com tafsir resources (Ibn Kathir, al-Tabari, al-Qurtubi, al-Sa'di, al-Muyassar, al-Baghawi, al-Wasit) | Licence per work, edition, accuracy of digitisation                                                                |
| Hadith               | Licensed hadith databases with gradings and grader attribution                                              | Redistribution rights, grading attribution, isnad data                                                             |
| Prayer times & Qibla | Calculation libraries (e.g. adhan-js, MIT) run locally                                                      | Method parameters per country; Egyptian General Authority of Survey method as default for Egypt (owner to confirm) |
| Hijri calendar       | `Intl` Islamic calendars (`islamic-umalqura`, `islamic-civil`)                                              | Which convention to display; moon-sighting announcements differ by country                                         |
| Radio                | MP3Quran radios endpoint                                                                                    | Stream permissions, health checks                                                                                  |

## Health and fallbacks

- Imports fail closed: nothing is written when a provider fails or returns unexpected data.
- Audio: the player retries network errors with backoff, waits while offline, moves to a fallback source when one exists, and shows a clear error with a retry button otherwise. Recording more than one server per recitation (mirrors) is in the backlog.
- Planned: a scheduled Worker that HEAD-checks a sample of audio URLs and radio streams daily and records failures for the admin dashboard.
