# Asset library

> **Old plan (December 2026), kept as a record.** The Reels are made and posted by the repository [Kunuz-almihrab-reels](https://github.com/5aledelaraby/Kunuz-almihrab-reels), and its README is the one that holds. Nothing on this page is a task.

Principle: nothing is used unless it has a record. Procedural and original assets come first; third-party assets are the exception and need evidence.

## 1. Asset classes and order of preference

1. **Procedural** (code): geometry, light, stars, dunes, rain. No licence question beyond our own code. All 8 current templates.
2. **Original vector (SVG)**: ornament frames, arches, silhouettes. Made by us or supplied by the owner/ChatGPT with provenance.
3. **Original generated art** (image or video plates from ChatGPT or other tools): recorded with tool, date, prompt and the tool's terms for commercial use.
4. **Licensed stock** (photo or video): only with a licence that allows commercial social-media use and no model/property issues; licence receipt stored.
5. **Fonts**: Amiri Quran, IBM Plex Sans Arabic, Inter (self-hosted from npm, open licences already recorded in `THIRD_PARTY_NOTICES.md`).

Never: an image found on the web without a licence, screenshots of other apps or videos, brand logos, real identifiable people without a release.

## 2. Record schema (`data/reels/assets.json`, to be added in Phase D)

```json
{
  "id": "plate-dune-dawn-01",
  "type": "image | video | svg | texture | font | lottie",
  "path": "apps/reels/assets/plates/dune-dawn-01.webp",
  "source": "procedural | original | chatgpt | stock | owner",
  "tool_or_vendor": "…",
  "created": "2026-12-20",
  "licence": {
    "status": "cleared | pending | rejected",
    "terms": "URL or document id",
    "commercial_social": true,
    "attribution": null
  },
  "content_review": {
    "people_or_animals": "none | generated | licensed (record the release)",
    "no_text": true,
    "reviewed_by": "owner",
    "date": "2026-12-20"
  },
  "technical": { "w": 2160, "h": 3840, "fps": 24, "duration_s": 12, "bytes": 4100000 },
  "usage": { "templates": ["dunes"], "last_used": null, "times_used": 0 }
}
```

A render fails the gate if any asset it used is not `cleared` or lacks a content review.

## 3. Repetition control

Each use updates `last_used` and `times_used`. The selector (TEMPLATE-LIBRARY, section 4) avoids a plate within 14 days and prefers the least used cleared asset. Plates are small sets of **variants** (crops, grades) so one plate can look different.

## 4. Storage

- Light assets (SVG, small images, procedural presets) live in the repository.
- Heavy plates (video) live in object storage, not git; the repository holds only the record and a checksum.
- No Quran audio in the asset library (see CONTENT-RIGHTS).
- No personal data or private photos in any public repository.

## 5. Current inventory

| Id                                                                                              | Class      | Status                                   |
| ----------------------------------------------------------------------------------------------- | ---------- | ---------------------------------------- |
| 8 procedural worlds (`niche`, `geometry`, `light`, `dunes`, `night`, `wave`, `minimal`, `typo`) | procedural | cleared (own code)                       |
| brand mark (`public/brand/mark.svg`)                                                            | original   | cleared (owner's brand)                  |
| fonts (3 families)                                                                              | font       | cleared, recorded in third-party notices |
| image/video plates                                                                              | none yet   | requested in CHATGPT-COLLABORATION       |
