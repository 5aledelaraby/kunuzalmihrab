# MIHRAB Reels Studio: master plan

> **Old plan (December 2026), kept as a record.** The Reels are made and posted by the repository [Kunuz-almihrab-reels](https://github.com/5aledelaraby/Kunuz-almihrab-reels), and its README is the one that holds. Nothing on this page is a task.

Status: **Phase A (research and audit) complete, 2026-12-19. Nothing here is deployed or published.**
Owner approval is required before any public video is published or any production setting is changed.

This is the long-term knowledge base for the studio. The other documents go deeper:
[ARCHITECTURE](ARCHITECTURE.md) · [VISUAL-IDENTITY](VISUAL-IDENTITY.md) · [CONTENT-RIGHTS](CONTENT-RIGHTS.md) · [OPERATIONS](OPERATIONS.md) · [CHATGPT-COLLABORATION](CHATGPT-COLLABORATION.md)

## 1. Goal

A Quranic short-video studio inside the existing platform: recitation audio is the centre, the verse text on screen is exactly the canonical text, the look is original and recognisable, and publishing is reliable, logged and pausable. First target: **two Reels a day on the Facebook page**, several reciters, controlled visual variation.

## 2. Phase A report

### 2.1 What was investigated

- The repository: `packages/audio`, `packages/sources`, `apps/api` (worker, cron, KV, Quran Foundation proxy, audio timing), `data/licence-register.json`, brand and design-system docs, risk register, source policy.
- Current rules of the Meta Reels Publishing API and Page Insights.
- The Quran Foundation developer terms (updated 2026-11-20) and Content API audio endpoints; MP3Quran's public API pages and terms.
- Render technologies (Remotion licence and pricing, headless Chrome plus FFmpeg, Motion Canvas, WebGL, FFmpeg filters).
- Render hosting options (Cloudflare Containers pricing and limits, VPS, owner's computer, CI).
- The competitive landscape of Quran video tools and channels (limits stated in 2.2).
- Whether the build sandbox can reach the audio hosts and the Graph API.

### 2.2 What was found

**Already in the repository (do not rebuild):**

- Quran Foundation OAuth client in the worker (`apps/api/src/qf-proxy.ts`), with the `content.audio.read` scope. `chapter_recitations/{id}/{surah}?segments=true` already returns **ayah timing and word-by-word timing** for 14 Hafs recitations (al-Afasy, al-Husary murattal and muallim, al-Minshawi, Abdul Basit murattal and mujawwad, al-Sudais, ash-Shuraym, al-Ghamdi, ash-Shatri, ar-Rifai, al-Ajamy, al-Muaiqly, ad-Dussary; list in `apps/website/src/lib/qf-reciters.ts`).
- MP3Quran `ayat_timing` (ayah-level) through `apps/api/src/audio-proxy.ts`; 244 reciters / 299 recitations in `data/reciters`.
- Canonical Quran text with integrity checks (`@mihrab/quran`, `verifyQuranDataset`, byte-for-byte tests).
- Facebook page posting from the hourly cron (`apps/api/src/facebook-post.ts`, picture posts), page token as a Cloudflare secret with `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`.
- Brand: emerald `#123F35`, jade `#16866C`, gold `#D3B77A`, ivory `#F6F2E9`; Amiri Quran for Quran text, IBM Plex Sans Arabic for the rest; mark = mihrab arch + gem.
- A proven Chrome-plus-FFmpeg frame pipeline (`apps/website/scripts/social-posts.ts`, and a silent-video prototype, not merged).

**Constraints discovered (these shape the design):**

1. **Meta Reels API specs**: 9:16, 1080x1920 recommended (540x960 minimum), **24 to 60 fps**, 3 to 90 s, H.264/H.265 4:2:0 with closed GOP of 2 to 5 s, **AAC-LC 48 kHz stereo at 128 kbps or more**. **30 API-published Reels per Page per rolling 24 h.** Hosted files must allow the `facebookexternalhit` user agent; a binary upload (offset and file size headers) is also supported, which avoids hosting the file at all.
2. **Quran Foundation terms (2026-11-20)**: a social-media video that uses their content is an end-user use, not redistribution, if Quran Foundation **and the reciter** are credited where viewers can see it; finished videos may stay published; recording files and videos served from our own app may be kept **no longer than 1 week**; no rehosting of direct audio URLs; recitation audio in a public repository counts as redistribution; no AI training or evaluation; rights holders "vary by recitation, recording, and translation edition".
3. **MP3Quran has no published terms** for the API or the audio. Until written permission arrives its audio is not used in videos.
4. **Quran text risk (R17, critical, already in the risk register):** `data/quran/ayahs.json` was built from Quran Foundation API responses and is stored beyond what their terms allow (the licence register marks it `non_compliant`). Videos and pictures that show this text inherit the problem. Decision needed (section 4).
5. The build sandbox **can** download from the audio hosts (verses.quran.com, audio.qurancdn.com, download.quranicaudio.com, cdn.mp3quran.net, everyayah.com) and reaches graph.facebook.com. No Arabic system fonts are installed; fonts come from the self-hosted npm font packages (works).
6. Analytics: Reels metrics (plays, unique reach, average watch time, retention curve, view time) are available through `video_insights`; reading them needs the `read_insights` permission (not in the current token) and `pages_read_engagement`. Page-level insights need 100+ page likes and several Page metrics were deprecated on 2026-06-15, so per-video insights are the dependable source.
7. Remotion is free for individuals, teams of up to three and non-profits (all features); a Company licence is needed from four people in a for-profit.
8. Cloudflare Containers need the Workers Paid plan (USD 5/month, usage included: 375 vCPU-minutes, 25 GiB-hours memory, 200 GB-hours disk), custom instances up to 4 vCPU and 12 GiB; it is a beta-stage product.

**Competitive picture (honest limits):** channel-level watch-time and retention data for other pages is not public, and no analytics were available to study. What the public sources show: (a) a crowded layer of "Quran reel maker" apps and bulk generators (pick surah and range, reciter, stock background video, auto-synced text), so the generic look is a commodity; (b) the largest Quran apps ship verse-synced, word-by-word text with blur and background animation; (c) academic work on religious video is mostly about YouTube speaking-style videos and does not give Quran-recitation benchmarks. Conclusion: do not claim any competitor numbers; differentiate on **identity, typography, verified synchronisation, rights hygiene and measured iteration**.

### 2.3 What was designed

A modular pipeline with hard boundaries: **plan → rights gate → audio fetch → timing validation → compose → render → quality gate → hold → publish → measure** (see ARCHITECTURE). A source-aware rights record on every recording (CONTENT-RIGHTS). An original visual system built around the mihrab arch and procedural Islamic geometry (VISUAL-IDENTITY).

### 2.4 What was implemented

Documentation only. Earlier interim work (silent videos and Reel posting) was **stopped and parked, never published**: it did not meet the Meta spec (20 fps and 64 kbps/44.1 kHz audio) and it did not use recitation, so it is superseded.

### 2.5 Files changed

`docs/reels-studio/*` (this folder). No code, data, worker or site files.

### 2.6 Tests performed

Connectivity checks from the sandbox (audio hosts, Graph API reachable). No product tests, because nothing was built.

### 2.7 Tests that failed

None run. (One flaky audio-player e2e test passed on rerun earlier today; unrelated.)

### 2.8 Remaining risks

- R17 (Quran text storage terms) is critical and independent of this project.
- MP3Quran and King Fahd Complex permissions are pending (requests drafted 2026-12-19, sent by the owner).
- Quran Foundation "rights holders vary by recording": we need their answer on which reciters are cleared.
- Render hosting is undecided; Cloudflare Containers is beta.
- Meta can change limits; the 30-per-day cap and spec table must be re-read before each release.
- Word-level timing exists only for 14 recitations; others get ayah-level highlighting.

### 2.9 Additional opportunities

- Signature **"light follows the recitation"**: a soft light sweep inside the arch, driven by the real audio envelope and the verified ayah/word timing.
- **Procedural geometry worlds**: seeded Islamic geometric patterns generated in code give endless variation, zero licensing risk, tiny assets and deterministic renders.
- **"One ayah, two voices"** and **"Surah of the week"** series, Friday al-Kahf, Ramadan and Dhul-Hijjah treatments.
- Every caption links to the ayah page on the site (tafsir and listening), so the Page feeds the site.
- A **quality gate** that re-reads the canonical text and compares it to what was drawn, checks the cut points sit on ayah boundaries, loudness (-16 LUFS), spec, black frames and clipping, before anything can be published.
- A **content ledger** (D1) so reciter, surah, range and template rotate without repeats, plus a human review queue.

### 2.10 What is needed from the owner or ChatGPT

See section 4 and CHATGPT-COLLABORATION.

## 3. Roadmap

| Phase | Scope                  | Output                                                                                                                                                            | Needs approval                          |
| ----- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| A     | Research and audit     | these docs                                                                                                                                                        | done                                    |
| B     | Creative direction     | 3 directions as rendered stills and a 10 s motion test each, a recommendation                                                                                     | owner picks direction                   |
| C     | Technical architecture | benchmark Remotion vs custom Chrome+FFmpeg (render time, memory, Arabic fidelity), render host decision, rights schema, D1 migration draft                        | owner picks render host and text source |
| D     | Implementation         | engine, 3 templates, audio fetch + clip, timing validation, quality gate, publisher, analytics collector, pause switch; all behind a feature flag, nothing public | review of test videos                   |
| E     | QA                     | real test videos reviewed by eye and ear, duplicate/retry/failure tests, security review                                                                          | owner watches and approves              |
| F     | Production readiness   | runbooks, secrets, monitoring, rollback; first public video only after explicit go-ahead                                                                          | explicit go-ahead                       |

Quality gates for every code change are the repository's existing ones (format, lint, `pnpm check`, API tests, build, Playwright when pages or scripts change). Work goes on feature branches; main and production are changed only with explicit approval.

## 4. Decisions needed

1. **Quran text source for videos** (and for the existing picture posts): keep `ayahs.json` as is and accept R17 for now, move to a licensed source that allows storage (the register suggests Tanzil, verbatim, with its attribution), or use Quran Foundation Content Sync. Recommendation: Tanzil text for anything published on social media, because the studio will publish it permanently.
2. **Permissions in flight:** replies from MP3Quran, Quran Foundation and the King Fahd Complex (letters drafted and sent). Until then only recitations that the Quran Foundation terms cover are candidates, and only after Quran Foundation confirms the reciters.
3. **Render host:** Cloudflare Containers (needs Workers Paid, USD 5/month) vs a small VPS vs owner's computer. Recommendation in ARCHITECTURE.
4. **`read_insights` permission** on the Meta token (owner regenerates the token; same steps as before) when analytics is built.
5. **Visual policy:** people, animals, birds, trees and nature are allowed in backgrounds. **Decided by the owner, 2026-12-19.** Still open: whether specific sacred sites may appear as scenery (not used until decided).
6. Confirm the two-a-day start and the daily slots. Proposed: 05:00 UTC (07:00 Cairo, 08:00 Riyadh) and 17:00 UTC (19:00 Cairo, 20:00 Riyadh). To be revisited with measured data (the audience's countries are not known yet).

## Progress log

| Date       | Done                                                                                                                                                                                       | Next                                                                                                  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| 2026-12-19 | Phase A docs; 8 template demos with real word timing; core modules (rights, text and timing, planner, gate, caption, jobs, Facebook publisher); Tanzil text source; D1 draft; measure tool | Scene 01 first run (owner, Colab); rights evidence from Quran Foundation; owner confirms Tanzil terms |
| open       | Remotion benchmark not started: its licence terms for our case are not read yet (the licence page lists sub-pages only)                                                                    | Read Remotion "License & Pricing" before any benchmark                                                |

Nothing is wired into the worker, deployed or public. Publishing stays off until the owner authorises it.

## Owner decision 2026-12-19: rotation pool

The pool is **all templates** in the library and **all chapter reciters** the Quran Foundation catalogue offers with word timing (Afasy, Sudais, Shuraym, Rifai, Shatri, Husary, Minshawi, Abdul Basit, Dussary, Tunaiji). The planner rotates through all of them without repeating the last template, palette or reciter. A reciter is only scheduled for publishing once it has a `publishable` rights record; until then it is planning and preview only. The quality gate enforces this.
