# Sacred text integrity layer

Quranic text is a protected data domain (Addendum V2 §5). Canonical text is stored exactly as received, versioned, checksummed, and protected at every layer.

## Layers of protection

| Layer              | Mechanism                                                                                                                                                                                                                                           | Where                                                           | Status                                                                       |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Import             | Text stored as received; schema + structural checks; cross-check with an independent provider; fail closed                                                                                                                                          | `scripts/import-data.ts`, `verifyQuranDataset`                  | Implemented and tested                                                       |
| Change detection   | `data/quran/canonical.lock.json`: sha256 per edition and per surah; import refuses a text change unless `--new-edition-version`; `pnpm data:lock` and the quality report fail on any unexpected change                                              | `@mihrab/quran/node` (`buildEditionLock`, `checkCanonicalLock`) | Implemented and tested (one changed harakah is detected and its surah named) |
| Edition versioning | Editions carry `version`, `script`, `orthography`, `supersedes`; a text change creates a new version                                                                                                                                                | manifest, `quran_editions`                                      | Implemented (schema + import); multi-version runtime selection designed      |
| Database           | Texts can be added only to a **draft** edition; activation requires the 64-char checksum; active editions are locked (only active → superseded); texts of active editions cannot be updated or deleted; verse and surah structure cannot be updated | migration 0005 triggers                                         | Implemented and tested                                                       |
| Checksums in DB    | Each edition's `text_checksum` equals the sha256 of its exact text                                                                                                                                                                                  | seed + quality report                                           | Implemented and tested                                                       |
| Comparison tool    | Verse-by-verse diff with code points of the first difference (`compareEditions`, `pnpm quran:compare A B [edition]`)                                                                                                                                | `@mihrab/quran`                                                 | Implemented and tested                                                       |
| Search separation  | Normalized copies only in `ayah_search`/`name_search`; display reads `ayah_texts`                                                                                                                                                                   | `@mihrab/search`, `@mihrab/database`                            | Implemented and tested (byte-for-byte round trip)                            |
| Restricted editing | No API or tool edits verse text; the only path is a new edition via an approved import                                                                                                                                                              | —                                                               | Implemented by absence + triggers                                            |

## Stable verse identifiers

`ayahs.id` = mushaf position 1..6,236; key `surah:ayah`; entity id `ayah:s:a`. These never change between editions of the same numbering (Hafs, Kufan count).

## Script and orthography metadata

| Edition      | Script        | Orthography (as recorded)                                                                                                 |
| ------------ | ------------- | ------------------------------------------------------------------------------------------------------------------------- |
| uthmani v1   | uthmani       | As provided by Quran.com (`text_uthmani`); the underlying printed mushaf edition is **to be confirmed** with the provider |
| simple v1    | imlaei-simple | As provided by Quran.com (`text_imlaei_simple`)                                                                           |
| en-saheeh v1 | latin         | English translation; footnote markers removed                                                                             |

## Hadith

Original matn, collection references (with numbering scheme), variants (separate hadith records linked by `has_variant`), isnad chains (ordered person links) and gradings (grader + source mandatory, several per hadith) are distinct records. A single original Arabic matn per hadith is enforced by a partial unique index; matn rows cannot be edited. See `@mihrab/hadith` and migration 0006.

## What automated checks do not prove

They prove the text is unchanged from the recorded source and structurally consistent. They do not prove that the source edition itself is correct — that requires verification of the source and scholarly review.
