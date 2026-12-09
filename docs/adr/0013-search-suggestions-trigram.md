# ADR-0013: Trigram suggestions for names; no unbacked linguistic claims

**Status:** accepted · 2026-12-09 (Addendum V2 §6)

**Decision.** A trigram FTS5 index of surah and reciter names (Arabic, transliteration, English, normalized) feeds `/v1/search/suggest`; candidates are ranked by trigram similarity for typo tolerance. Facets (surah, juz), sort and anonymous aggregated statistics added to Quran search. Root/morphology search, synonyms and cross-language discovery are not claimed until a licensed resource exists and is evaluated.

**Consequences.** Verified on the local D1 runtime; re-verify trigram support on staging.
