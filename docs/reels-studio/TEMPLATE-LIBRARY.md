# Template library

> **Old plan (December 2026), kept as a record.** The Reels are made and posted by the repository [Kunuz-almihrab-reels](https://github.com/5aledelaraby/Kunuz-almihrab-reels), and its README is the one that holds. Nothing on this page is a task.

Status: engine and 8 working templates (internal demos, 2026-12-19). Nothing is published. Source: `tools/reels-studio/demo-templates.mjs`.

One Quranic identity, many creative worlds. Every template shares the same **frame contract** and differs in its world, motion and type treatment.

## 1. The contract every template must satisfy

| Rule           | Detail                                                                                                                                                                                 |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Canvas         | 1080x1920, 30 fps constant, safe area x 72 to 1008, y 260 to 1480 for essential text                                                                                                   |
| Inputs         | `{ayat[{key, words[{text, from, to}]}], envelope[], bands[24][], reciter, surah, seed, palette}`                                                                                       |
| Text           | Drawn from the canonical text only. The engine reports what it drew; the gate compares it with the canonical text (letters and marks must be identical; only stray spaces are ignored) |
| Always present | verse, reference (surah:ayah), reciter name, surah and range line, MIHRAB band («كنوز المحراب» + domain)                                                                               |
| Timing         | Word highlight or reveal only from verified word segments; if the segments do not match the words 1:1 the job stops                                                                    |
| Time           | A single clock `setTime(t)`; no wall-clock, no randomness except seeded                                                                                                                |
| Motion limits  | no luminance change above 20% within 250 ms; no strobing; slow camera drift only                                                                                                       |
| No             | music, sound effects, text inside background images, depictions of unseen religious matters                                                                                            |

## 2. Implemented (demo status)

| Id         | Direction (brief)      | What it is                                                                   | Audio-reactive              | Text mode      | Assets needed                         |
| ---------- | ---------------------- | ---------------------------------------------------------------------------- | --------------------------- | -------------- | ------------------------------------- |
| `niche`    | B Islamic Architecture | Five receding mihrab arches, gold lines, light inside the niche              | glow follows the recitation | word highlight | none (code)                           |
| `geometry` | C Animated Geometry    | 8-point star tessellation drifting slowly, calm centre, mihrab arch window   | glow                        | word highlight | none (code)                           |
| `light`    | E Abstract Atmosphere  | Soft drifting light fields, gold dust, thin arch                             | glow                        | word highlight | none (code)                           |
| `dunes`    | A Cinematic Nature     | Dawn desert: stars, sunrise glow, drifting clouds, five parallax dune layers | sun glow                    | word highlight | none (code); photo/video plates later |
| `night`    | A / E Celestial        | Night sky, rotating star field, crescent moon, deep blue palette             | halo                        | word highlight | none (code)                           |
| `wave`     | H Audio Visual         | 48-bar spectrum from 24 measured frequency bands, pulsing rings              | bars and rings              | word highlight | none (code)                           |
| `minimal`  | G Minimal Premium      | Ivory paper tone, ink-green text, fine gold arch, faint star                 | slight                      | word highlight | none (code)                           |
| `typo`     | D Quran Typography     | Words rise out of blur one by one on a dark ground, gold rules               | glow                        | word reveal    | none (code)                           |

Not yet built: **F Illustrated Storytelling** (needs layered illustrations, see CHATGPT-COLLABORATION R5), photo/video-plate versions of A and B, and the occasion variants.

## 3. More directions proposed (to evaluate)

1. **Rain on glass**: blurred lights behind raindrops (canvas particles), gentle. Needs no asset.
2. **Lattice light**: mashrabiya screen with moving sun patches on the floor; strong "Islamic interior" feel; procedural.
3. **Illuminated manuscript**: ornamental border (tazhib-style vector frame) around the verse, page-turn transition. Needs a vector frame from the owner or ChatGPT.
4. **Calligraphy bloom**: a single key word (from the verse's own words) enlarged as a ghost behind the verse. Words taken from the verse itself only; no interpretation.
5. **Paper-cut layers**: layered paper silhouettes (hills, domes, minarets) with parallax; minimal and illustrative; vector assets.
6. **Tessellation morph**: pattern that morphs between two geometric families at ayah boundaries.
7. **Cosmos zoom** (3D, Three.js): slow camera through a star field and orbits; only after a render benchmark.
8. **Reciter focus**: large reciter name typography with a waveform; for series that celebrate a reciter.

## 4. Creative selection engine

Goal: pick the template (and palette, seed and composition) for a recitation without random choice and without inventing meanings.

Inputs (all verifiable):

- surah, ayah range, clip duration, reciter, riwayah;
- **owner-approved theme tags** per surah or ayah range from `data/reels/verse-tags.json` (for example `nature`, `heavens`, `mercy`, `oneness`, `dua`). Each tag record has `tagged_by` (the owner, a named source) and `source`; no AI-assigned meanings. Untagged passages use neutral templates (`minimal`, `light`, `geometry`, `typo`);
- history of the last N videos (template, palette, background asset, composition, motion preset);
- day context: Friday, Ramadan, Dhul-Hijjah, night/day slot.

Scoring (explainable, stored with each job):

```
score(template) = fit(tags, duration) + novelty(history) + palette_diversity + weekday_bonus
fit:        template.tags ∩ passage.tags  (0 if none; neutral templates get a baseline)
duration:   short clips (< 12 s) prefer minimal/typo; long clips prefer slow worlds (dunes, night, light)
novelty:    penalty for same template in the last 4, same palette in the last 3, same background asset in the last 14 days
```

Examples of how a tag could steer (creative suggestions, not interpretations): a passage the owner tagged `nature` may use `dunes`; `heavens` may use `night`; `mercy` a warm palette of `light` or `minimal`; a very short ayah a focused `minimal` or `typo`. The tag list, not the engine, decides what a passage is "about".

Output: `{template, palette, seed, composition, reason[]}` saved in `reel_jobs`, so any choice can be audited and re-rendered identically.

## 5. Anti-repetition and variety

Tracked per video: template id, palette id, background asset id, pattern seed, motion preset, composition variant, text mode. Rules (starting values, tunable):

- same template not twice in a row, at most 2 of the last 6;
- same palette not within the last 3;
- same background asset not within 14 days; procedural worlds use a new seed each time;
- each template has 3 to 5 **variants** (palette, camera path, ornament density, type layout) so 8 templates yield dozens of distinct looks;
- the planner reports a diversity score weekly (share of each template and palette).

## 6. Creative quality control (the gate)

Run on every render before a video becomes eligible:

| Check                 | Method                                                                                                                | Status                                                                    |
| --------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Quran text integrity  | drawn text compared with the canonical text (sha256)                                                                  | implemented in the demo                                                   |
| Word timing validity  | segment count equals word count, strictly increasing, no overlaps                                                     | implemented in the demo                                                   |
| Verse boundaries      | clip starts at the first word of an ayah and ends at the last                                                         | implemented by construction (whole ayat); needs a test for partial ranges |
| Audio sync            | word times come from provider segments; offsets verified on a sampled frame                                           | to add (sampled frame check)                                              |
| Spec                  | ffprobe: 1080x1920, 30 fps, AAC 48 kHz stereo, duration                                                               | done by hand in Phase B; to automate                                      |
| Loudness              | EBU R128 integrated near -16 LUFS (measured -17.1 in the demos)                                                       | to automate, tune target                                                  |
| Legibility            | contrast at least 7:1 behind the verse (sampled frames), text inside the safe area                                    | to add                                                                    |
| Overlap / clipping    | bounding boxes reported by the template do not collide                                                                | to add                                                                    |
| Visual consistency    | the brand band, reference and reciter line present and in place                                                       | to add (template reports)                                                 |
| Asset licence         | every asset id used has `status: cleared` in the asset library                                                        | to add                                                                    |
| Rights                | the recording's rights record is publishable (CONTENT-RIGHTS)                                                         | to add                                                                    |
| Inappropriate imagery | closed set of approved assets and procedural worlds; any generated or stock plate needs human review before `cleared` | policy                                                                    |

Rule: the design adapts to the text, never the reverse. If a verse does not fit, the template scales type, splits at word boundaries inside the ayah, or picks another template. Nothing is cut, abbreviated or altered.

## 7. Data findings

- 110 ayat in `data/quran/ayahs.json` carry stray leading or doubled spaces in `textUthmani` (for example 112:1 starts with a space). They do not affect display and the data was not changed. The gate ignores whitespace only and compares everything else.
