# Quran text source: Content Sync or Tanzil (2026-12-09)

> **State on 26 December 2026.** The owner has not chosen between the two, so the plan below is not under way. The site runs on the current text by his decision of 9 December. On 24 December the data files left this public repository for a private one (#58). As the page itself says, removing any copy needs his approval.

Facts from the published pages on the dates read; not legal advice. The decision is the owner's,
after scholarly review of the text.

|                     | Quran Foundation Content Sync                                                                                                                                                              | Tanzil                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| Covers              | `quran_core` (Uthmani verse text, word-level text incl. Imla'i, surah metadata, juz/hizb/rub), mushafs, translations, tafsirs, recitations                                                 | Arabic text only (Uthmani, several simple variants)                                            |
| Account             | Developer Console, production credentials, `content.sync.read`                                                                                                                             | none; accept the terms of use before download                                                  |
| Storage             | only through Content Sync; sync at least every 7 days and apply every update, row delete, invalidation and resource delete                                                                 | verbatim copies allowed                                                                        |
| Changes to the text | not allowed                                                                                                                                                                                | not allowed                                                                                    |
| Redistribution      | not allowed (no datasets, feeds, downloadable files, public repository)                                                                                                                    | verbatim copies with the copyright notice                                                      |
| Attribution         | for fonts, mushaf images, videos                                                                                                                                                           | cite Tanzil, link tanzil.net, keep the notice in every copy and derived file                   |
| AI                  | no training, fine-tuning or evaluation                                                                                                                                                     | not addressed                                                                                  |
| Revocation          | revocable at any time; delete on termination                                                                                                                                               | CC BY 3.0, not revocable                                                                       |
| Fit with MIHRAB     | text cannot live in git; a scheduled sync job with secrets; every upstream change becomes a new draft edition needing review, and the old text must be hidden meanwhile; restore = re-sync | fits as is: verbatim file in git, new draft edition, code-point comparison, review, activation |

Sources: <https://api-docs.quran.foundation/legal/developer-terms/> (updated 2026-11-19),
<https://api-docs.quran.foundation/docs/tutorials/content-sync/getting-started/>,
<https://tanzil.net/docs/text_license>.

**Deadline.** Content fetched from the regular API may be cached for one week. The current files
were fetched on 2026-12-09, so by **2026-12-16** they must either be re-obtained through Content
Sync or every copy removed (repository files, archives sent to the owner, local D1 state, generated
seed SQL, built site pages). Removal needs the owner's approval.

## Migration plan (non-destructive)

1. Owner picks the source and accepts its terms.
2. Download into a staging folder outside `data/`, byte for byte, with the notice; record SHA-256.
3. Structural check: 114 surahs, 6,236 verses, keys match.
4. Code-point comparison with the current text (`pnpm quran:compare`), report of every differing verse.
5. Scholarly review of the differences and of the whole text; identify the printed mushaf.
6. Owner approval of the import (owner track).
7. Import as a new edition (`uthmani@2`) in its own verbatim file, with a licence-register entry and a
   canonical-lock entry. The current edition stays.
8. Production shows the new edition only after it is published (editorial + scholarly approvals).
9. Only then retire the old edition and remove Quran Foundation data from the repository and its
   history, with the owner's approval.

## Canonical and derived data

| Derived artefact | From                      | Transform                 | Displayed | Verified by                         |
| ---------------- | ------------------------- | ------------------------- | --------- | ----------------------------------- |
| `ayah_search`    | simple text, translations | `normalizeArabic`         | never     | `db:verify` recomputes every row    |
| `name_search`    | surah and reciter names   | `normalizeName`, trigrams | never     | rebuilt by the seed                 |
| built site pages | data files                | rendered verbatim         | yes       | e2e tests; licence and review gates |

## Code-point comparison with Tanzil (2026-12-09, owner approved the download)

Tanzil Uthmani 1.1 (`uthmani.xml`, SHA-256 `5ea5cbab…468a`) and Simple Clean 1.1
(`simple-clean.xml`, SHA-256 `bfcc1516…c47f`), kept verbatim outside the repository; XML form,
where the basmala is a separate attribute (112 surahs), so no text is altered. Rerun:
`pnpm review:tanzil -- <folder>` → `reports/review/tanzil-compare.json`.

**Uthmani: no letter or diacritic differs.** 2,687 verses identical; the other 3,549 differ only by
tatweel before superscript alef (3,290, Quran.com only), the rub el hizb sign inside the verse text
(199, Quran.com only), and stray leading/trailing spaces in the Quran.com data (60).

**Simple:** different convention (Quran.com writes bare alef for hamza and omits pause marks).
Beyond that, 6 verses differ in imla'i spelling: «بعدما / بعد ما» (2:181, 8:6, 13:37),
«ويلتا / ويلتى» (5:31), «الزنا / الزنى» (17:32), «حسرتا / حسرتى» (39:56). A search index built from
Tanzil would match the current one in 6,230 of 6,236 verses.

For the scholarly reviewer: confirm tatweel and rub el hizb are presentation only; choose the
spelling of the six words; confirm the printed mushaf behind Tanzil Uthmani.
