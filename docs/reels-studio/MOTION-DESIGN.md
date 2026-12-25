# Motion design and rendering technology

> **Old plan (December 2026), kept as a record.** The Reels are made and posted by the repository [Kunuz-almihrab-reels](https://github.com/5aledelaraby/Kunuz-almihrab-reels), and its README is the one that holds. Nothing on this page is a task.

## 1. Decision

**Default engine: a headless Chrome page per template, stepped on a fixed clock, encoded by FFmpeg.** Layers: canvas 2D for painted worlds, DOM for Arabic text (real browser shaping, tashkeel and fonts), and optional WebGL/Three.js layers for effects. This is what the demo uses; all 8 templates render this way.

Why: Arabic text quality comes from the browser; determinism (frame = f(time)); zero licensing cost; we already ship Playwright and FFmpeg; adding a template means adding one `draw()` function or one HTML folder.

## 2. Comparison

| Tool                               | Strengths                                                        | Weaknesses for MIHRAB                                                                                                 | Verdict                                                                    |
| ---------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Canvas 2D + DOM + FFmpeg (current) | Fast to build, deterministic, Arabic text correct, free          | Frame capture is a screenshot per frame (about 1 to 2 minutes of rendering for 15 s on 2 CPU cores, measured roughly) | **Use**                                                                    |
| Remotion                           | Good timeline and audio API, React ecosystem, parallel rendering | Extra dependency; licence tracking (free for individuals, teams up to three, non-profits); the same Chrome underneath | Benchmark in Phase C; adopt only if it saves real work                     |
| Three.js / WebGL                   | True 3D, shaders, depth of field, volumetric light               | No GPU here, so software rendering (slower); more testing for determinism                                             | Use for selected effects (cosmos, light shafts) after a benchmark          |
| Motion Canvas                      | Nice code-driven timeline                                        | Own editor, canvas text, small ecosystem                                                                              | Not chosen                                                                 |
| Lottie (lottie-web)                | Vector animations from designers, tiny files                     | Needs authored animation files; no Arabic text pipeline                                                               | Use for ornamental animated elements if the owner or ChatGPT supplies them |
| Rive                               | Interactive vector animation                                     | Needs the Rive editor to author; runtime embedding in headless Chrome is possible                                     | Later, only if assets exist                                                |
| FFmpeg filters only                | Fast assembly, grading, grain, loudness                          | Not good for Arabic layout                                                                                            | Use for assembly, colour grading, LUTs and audio                           |
| After Effects / Blender            | Highest ceiling                                                  | Not scriptable in this environment, licensing                                                                         | Out of scope; designers can feed finished plates                           |

Quality, reliability, speed, cost and maintainability all favour the default; the optional layers add reach without changing the pipeline.

## 3. Motion vocabulary (implemented or planned)

| Behaviour                      | Status                                                         | Notes                                     |
| ------------------------------ | -------------------------------------------------------------- | ----------------------------------------- |
| Camera zoom / pan              | implemented (`niche` 3% push)                                  | per-template presets                      |
| Parallax depth                 | implemented (`dunes`, 5 layers at different speeds)            | image plates later                        |
| Moving clouds                  | implemented (`dunes`)                                          |                                           |
| Animated geometric patterns    | implemented (`geometry`, `minimal`)                            |                                           |
| Light and particles            | implemented (`light`, `night`)                                 | dust and star field                       |
| Text reveal                    | implemented (`typo`: rise, unblur, settle)                     | word times verified                       |
| Word highlight                 | implemented (all others)                                       | dim, gold active, ivory spoken            |
| Audio-reactive motion          | implemented (`wave` 24 bands; glows use the loudness envelope) | measured from the final mix, not invented |
| Smooth transitions             | implemented (ayah cross-cuts of about 200 ms)                  | richer transitions per template next      |
| Layered cinematic compositions | partly                                                         | needs photographic or illustrated plates  |

Rules: slow and calm (nothing faster than 0.6 s for a visible change except the word highlight), no flashing, glow never reduces text contrast, and the recitation stays the centre.

## 4. Performance and reproducibility

- Output is deterministic for a given `(template, version, seed, audio, timing)`.
- Frames are captured as JPEG quality 93, encoded x264 CRF 18, yuv420p, keyframe every 2 s, AAC 192 kbps 48 kHz.
- Timing is measured on this sandbox (2 CPU cores, no GPU). A render host with 4 vCPU roughly halves it.
- Planned speed-ups if needed: render at half rate and interpolate light layers; parallel workers per video; cache the static layers.

## 5. Open questions

- Benchmark Remotion against this approach on the same template.
- Evaluate a WebGL light-shaft layer on software GL for time cost.
- Decide the grain/LUT grade (FFmpeg) that gives a filmic look without hurting legibility.

## 6. Real footage (`plate` template)

The headless Chromium used for rendering cannot be relied on to decode H.264, so background video is not played inside the page. The page renders the text, scrims and brand band on a transparent layer (PNG frames), and FFmpeg composites that layer over the background clip (scaled to cover 1080 x 1920, loop if shorter, mild grade, 0.5 s fades). Rendering with PNG frames is slower than the painted worlds; expect roughly 2 to 3 minutes per 15 s video on 2 CPU cores. The same compositing path will serve illustrated parallax layers.
