# ADR-0004: A Quranic typeface for verse text

**Status:** accepted · 2026-12-09

**Context.** The brief specifies IBM Plex Sans Arabic / Noto Sans Arabic for the interface. Uthmani orthography uses marks (small high letters, dagger alef, pause signs) that UI sans faces render poorly or not at all.

**Decision.** UI text uses IBM Plex Sans Arabic (Arabic) and Inter (Latin) as specified. Verse text uses Amiri Quran (SIL Open Font License), self-hosted. The KFGQPC Uthmanic Script font is an alternative once its licence terms are confirmed.

**Consequences.** One extra font file on reading pages; correct rendering of Uthmani marks.
