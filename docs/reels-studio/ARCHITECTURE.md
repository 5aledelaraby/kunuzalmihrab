# Architecture

> **Old plan (December 2026), kept as a record.** The Reels are made and posted by the repository [Kunuz-almihrab-reels](https://github.com/5aledelaraby/Kunuz-almihrab-reels), and its README is the one that holds. Nothing on this page is a task.

Principle: reuse what MIHRAB already has (Cloudflare Worker, KV, D1, Quran Foundation client, timing proxy, canonical text, Facebook publisher) and add only what video needs. No parallel platform.

## 1. Pipeline and boundaries

```
plan → rights gate → audio fetch → timing check → compose → render → quality gate → hold → publish → measure
```

| Stage        | Responsibility                                                                                                        | Lives in                                    | Never does                                                                          |
| ------------ | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------- |
| plan         | pick the next item: reciter, surah, ayah range, template, slot; avoid repeats; seasonal series                        | worker + D1 ledger                          | touch audio or text                                                                 |
| rights gate  | refuse any recording whose rights record is not publishable                                                           | `packages/reels-rights` (pure code, tested) | fetch anything                                                                      |
| audio fetch  | download the surah file from the source for this one job, cut the clip, delete the surah file after the job           | render host                                 | keep restricted audio longer than the source terms allow (Quran Foundation: 1 week) |
| timing check | verse and word timing from the provider (Quran Foundation `segments`, MP3Quran `ayat_timing`); validate, never invent | render host                                 | use AI alignment as truth                                                           |
| compose      | a template (web page) receives `{text, timing, reciter, ref, seed}` and exposes `setTime(t)`                          | `apps/reels/templates/*`                    | change the text                                                                     |
| render       | headless Chrome draws frames, FFmpeg encodes video and the clip audio                                                 | render host                                 | publish                                                                             |
| quality gate | automated checks; failure stops the job and reports                                                                   | render host                                 | be skipped                                                                          |
| hold         | finished MP4 waits in temporary storage (7-day expiry) for its slot                                                   | R2 with lifecycle rule, or the render host  | live in git or a public repo                                                        |
| publish      | Reels API three steps, status polling, retries, ledger update                                                         | worker                                      | publish a job without a passing gate record                                         |
| measure      | pull `video_insights` per Reel, store, report                                                                         | worker cron                                 | claim causes from small samples                                                     |

## 2. Render technology: evaluation

| Option                                       | Arabic text                                                                             | Determinism                                                   | Dependencies                                                                                                                                   | Verdict                                                                         |
| -------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| **Headless Chrome frames + FFmpeg (custom)** | Best (real browser shaping, our self-hosted fonts, already proven in `social-posts.ts`) | Full: a `setTime(t)` contract, frames captured at fixed clock | Playwright, FFmpeg (both already present)                                                                                                      | **Default**                                                                     |
| Remotion                                     | Same (Chrome)                                                                           | Full, good timeline and audio tooling                         | React, Remotion packages, licence tracking (free for individuals, teams of up to 3, non-profits; Company licence at 4+ people in a for-profit) | Benchmark in Phase C; adopt only if it saves real work                          |
| Motion Canvas                                | Canvas text (less tooling for complex Arabic)                                           | Full                                                          | Own editor, small ecosystem                                                                                                                    | Not chosen                                                                      |
| WebGL / shaders                              | n/a (effects only)                                                                      | Needs controlled time                                         | GPU or SwiftShader (slow, fine for 30 s)                                                                                                       | Use as an effect layer inside the Chrome pages (light, glow, grain)             |
| FFmpeg filter graphs only                    | Poor for Arabic                                                                         | Full                                                          | none                                                                                                                                           | Use for assembly, loudness, encode                                              |
| AI video generation                          | Cannot be trusted with text; provenance risks                                           | Not deterministic                                             | External paid services                                                                                                                         | Not for text. Possibly for abstract backgrounds later, with provenance recorded |

Template contract (keeps the engine extensible): a template is a folder with `index.html`, `template.json` (id, version, supported aspect ratios, parameters, fonts) and exposes `window.setTime(seconds)`, `window.layout(ctx)` and returns `{wordsShown, textHash}` so the gate can verify what was drawn. New template = new folder; no engine change.

Render settings to start (Meta spec): 1080x1920, **30 fps constant**, H.264 High, yuv420p, closed GOP 2 s, AAC-LC 48 kHz stereo 192 kbps, loudness normalised to about -16 LUFS integrated with a true-peak limit of -1.5 dBTP, 90 s hard maximum (target 20 to 45 s). Versioned in `render-profile.json`; every video records the profile and template versions it used (reproducibility).

## 3. Render hosting options

| Host                           | Cost                                                                                                     | Pros                                                                                                             | Cons                                                                               |
| ------------------------------ | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| **Cloudflare Containers**      | Needs Workers Paid (USD 5/month); included 375 vCPU-minutes/month; extra CPU USD 0.00002 per vCPU-second | Everything inside Cloudflare, secrets stay there, billed only while rendering; a 45 s Reel is a few vCPU-minutes | Beta-stage product; ephemeral disk; needs a Dockerfile (Chromium + FFmpeg + fonts) |
| Small VPS                      | roughly USD 5 to 10/month                                                                                | Simple, predictable, easy to debug                                                                               | Another machine to keep patched; needs its own secret store                        |
| Owner's computer               | free                                                                                                     | no new infrastructure                                                                                            | Not reliable (sleep, offline)                                                      |
| GitHub Actions                 | blocked by the account's billing                                                                         |                                                                                                                  | not available now                                                                  |
| Claude sessions (this sandbox) | n/a                                                                                                      | Chrome, FFmpeg, 8 GB RAM, reaches the audio hosts; ideal for building, reviewing and a first review batch        | Cannot hold the Meta token; not a production scheduler                             |

Recommendation: build and review in sessions now; production on **Cloudflare Containers** if the owner accepts Workers Paid, otherwise a small VPS. The render container image is host-agnostic (Docker), so moving later is cheap.

## 4. Publishing

- Meta Reels Publishing API: start → upload → finish with `video_state=PUBLISHED`, then poll `GET /{video_id}?fields=status` until the publishing phase reports published. Prefer **binary upload** from the worker (no public URL for the MP4); if `file_url` is used, the file sits in R2 with a 7-day lifecycle and `robots.txt` must allow `facebookexternalhit`.
- Hard cap: 30 API Reels per 24 h; we plan 2.
- Duplicate prevention: the ledger row (`reel_jobs`) is inserted **before** publishing with a unique key `(platform, slot_date, slot)`; a retry reads the row and resumes from the recorded step (never starts a second upload if a `video_id` exists).
- Retries: exponential backoff, at most 3 per step; after that the job is `failed`, alerts, and the slot is **skipped, not substituted**.
- Pause: KV flag `reels_paused` (checked before every publish) and, as the instant kill switch, deleting the `FB_PAGE_TOKEN` secret. Documented in OPERATIONS.
- Platform-independent: a `Publisher` interface (`prepare`, `publish`, `status`, `insights`) with `FacebookReels` first; Instagram Reels and YouTube Shorts later implement the same interface and declare their own limits (they do not share identical features).
- Captions: Arabic text of the ayah (verbatim from the canonical source), `[Surah: ayah]`, reciter name, source credit line in the caption (for Quran Foundation: "Audio: Quran Foundation", plus the reciter), link to the ayah page on the site.

## 5. Data model (D1 migration to be drafted in Phase C)

- `recordings`: id, source (`quran-foundation`|`mp3quran`|…), source_recording_id, reciter_id, reciter_name_ar/en, riwayah, surah, audio_ref, **rights_status**, rights_evidence (URL or document id), attribution_text, checked_at, checked_by.
- `reel_jobs`: id, slot_date, slot, recording_id, surah, ayah_from, ayah_to, template_id, template_version, render_profile, seed, status (`planned|rights_ok|rendered|gated|held|publishing|published|failed|skipped`), step, platform_video_id, error, timestamps.
- `reel_quality`: job_id, checks (JSON), passed, text_hash, audio_lufs, duration_ms, width, height, fps.
- `reel_insights`: job_id, fetched_at, metrics (JSON of what the API returned, unmodified).

## 6. Quality gate (must all pass)

1. Text: the characters drawn equal the canonical text for the range (the template reports its text; compare byte for byte after the same Unicode form the data uses).
2. Order and boundaries: clip starts at an ayah start and ends at an ayah end according to provider timing; no mid-ayah cut; 150 to 300 ms fades only.
3. Timing coverage: every ayah in the range has timing; if word timing is claimed, segments cover the ayah without overlaps or gaps over 500 ms.
4. Spec: width, height, fps, duration 3 to 90 s, codecs, audio 48 kHz stereo (`ffprobe`).
5. Loudness and clipping: -16 LUFS ±1.5, true peak under -1.0 dBTP.
6. Visual: no black frames, text inside safe areas (checked on the bounding boxes the template reports), minimum contrast.
7. Rights: the recording's rights record is publishable, the reciter is shown in the video, and the attribution string is present in the caption.

Any failure stops the job and writes the reason; nothing falls back to a different recording silently.

## 7. Security

- Tokens only as Cloudflare secrets; the render host never sees the Meta token (the worker publishes). The Quran Foundation client credentials stay in the worker; the render host asks the worker for a short-lived signed audio URL.
- No raw restricted audio in git, R2 beyond its expiry, or public paths; `social/` public assets contain only finished, published material.
- Log redaction: tokens, signed URLs and secrets never logged.

## 8. Observability

- Worker logs use the existing structured JSON pattern; one line per stage with `job_id`.
- `GET /studio/status` (read-only, no secrets): last 20 jobs with status and error codes.
- Failure notification: Telegram channel hook already exists (`TELEGRAM_CHANNEL`); a failure alert is one message per failed job.

## 9. Open technical questions for Phase C

- Benchmark: Remotion vs custom (render seconds per output second, peak memory, Arabic glyph fidelity, determinism across two runs).
- Whether Quran Foundation permits caching surah files for the 1-week window on the render host in addition to the worker's 7-day edge cache.
- Whether `scheduled_publish_time` works on `video_reels`; if yes, the worker could schedule a day ahead instead of publishing at the slot.

## Status of the core modules (2026-12-19)

`apps/api/src/reels/` holds pure, tested modules (rights gate, text and timing, planner, quality gate, caption, job state machine, Facebook Reels publisher). They are not imported by the worker: no route, cron or binding uses them. The D1 schema is a draft at `docs/reels-studio/drafts/0010_reels.sql.draft` and is deliberately outside `packages/database/migrations`.
