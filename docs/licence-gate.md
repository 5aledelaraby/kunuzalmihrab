# The licence gate in production

**Production runs with the licence gate switched off.** The site and its API show content whose source licence is still `pending`, by the owner's decision of 2026-12-09. The gate exists, is tested and works in every other environment; on kunuzalmihrab.com it does not decide what visitors see.

This page is the one place that states how things are. If another document says that production shows only verified sources, that document is out of date.

## What is shown without a verified licence

The four sources below are `pending` in the dataset manifests (`data/quran/manifest.json`, `data/reciters/manifest.json`). Nobody has yet recorded a publisher's permission or a reading of the terms that settles our use.

| Source                            | What it gives the site                     | State     |
| --------------------------------- | ------------------------------------------ | --------- |
| `quran-com-api-v4`                | Quran text, surah list, Muyassar tafsir    | `pending` |
| `quran-com-api-v4-translation-20` | English translation (Saheeh International) | `pending` |
| `alquran-cloud-api-v1`            | Cross-check while importing; nothing shown | `pending` |
| `mp3quran-api-v3`                 | Reciter directory and links to the audio   | `pending` |

The licence register (`data/licence-register.json`) says `compliant` for these files. That records the owner's own statement of 2026-12-23 that he holds the permissions; the entries themselves say that it is not a document from the publisher. `data/sources/tanzil-quran-uthmani-marks-1.1.txt` is `unknown` there.

## The switches

All three have to say the same. `scripts/test/licence-gate.test.ts` fails when they differ, or when this page no longer matches them.

| Switch                                                       | File                                      | Now      | Used by                                    |
| ------------------------------------------------------------ | ----------------------------------------- | -------- | ------------------------------------------ |
| `MIHRAB_PUBLISH_PENDING`                                     | `tools/deploy/cloudflare-build.sh`        | `true`   | the website build of every merge to `main` |
| `MIHRAB_PUBLISH_PENDING`                                     | `.github/workflows/deploy-production.yml` | `true`   | the manual deploy                          |
| `ALLOW_UNVERIFIED_LICENSES`, `PUBLISH_PENDING_IN_PRODUCTION` | `apps/api/wrangler.production.jsonc`      | `"true"` | the API and search                         |

`MIHRAB_PUBLISH_PENDING` in `.github/workflows/ci.yml` only makes the checks build the same site.

Every production build prints the state in its log, in a line that starts with `licence gate:`.

## What still holds while the gate is off

- `restricted` and `unknown` sources are never shown, and an importer refuses them.
- A file that the licence register marks `not_allowed` for display is withheld, whatever the switches say.
- No environment variable can put a licence notice on a public page (owner decision 2026-12-10).
- `pnpm data:verify` still checks the text against its lock and checksums before every deploy.

## What the gate does not check

A dataset file with no entry in the register is not withheld: `licenceDecision` (`packages/content/src/licence.ts`) calls it `unknown`, and only `not_allowed` hides a file. The files in `apps/website/public/data` are not in the register at all.

## Turning the gate on

1. For each source: follow the checklist in [source-policy.md](source-policy.md) and set it to `verified`.
2. Set the four values in the table to `false`, and change this page and the test with them.
3. Deploy. The website build then asks the production API which editions passed review and shows only those; a source that is not `verified` disappears from the pages, the sitemap and the search, and the API answers `451` for it.

Doing step 2 before step 1 empties the Quran pages, the translation, the reciters and the search.
