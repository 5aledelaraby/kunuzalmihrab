# ADR-0006: Imported data is cross-checked; differences become review items

**Status:** accepted · 2026-12-09

**Context.** Sacred text must not be altered and structural data must be accurate. Independent sources sometimes legitimately differ (e.g. the number of prostration verses differs between schools).

**Decision.** Imports compare structure with a second provider. Corruption-type mismatches (counts, juz boundaries, pages) fail the import and write nothing. Legitimate scholarly differences are recorded as `needs_review` cross-checks and `reviewItems` in the manifest, shown on the Sources page, and presented with attribution until a qualified reviewer decides.

**Consequences.** Data in the repo is always internally consistent; open scholarly questions are visible instead of silently resolved. First item: sajdah 22:77 (AlQuran.cloud lists it; Quran.com does not).
