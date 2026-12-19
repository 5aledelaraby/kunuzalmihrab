# Operations

Status: **design for Phase F. Nothing is deployed.**

## 1. Schedule

- Start: 2 Reels a day, one in each of two slots (proposal: 05:00 UTC and 17:00 UTC; to be tuned with measured data).
- Hard ceiling in code: 4 per day while the studio is young; Meta's own limit is 30 API-published Reels per rolling 24 hours.
- The worker cron (already hourly at minute 17) wakes up, checks the pause flag, finds the slot's job, and publishes it if the job is `held` and its gate record passed.
- The existing three picture posts a day continue independently. Pausing Reels does not pause pictures and the reverse (separate flags).

## 2. Pausing

| Speed                           | How                                                                                                            | Effect                                                           |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Instant, everything on Facebook | Delete the `FB_PAGE_TOKEN` secret in Cloudflare (Workers & Pages, the worker, Settings, Variables and Secrets) | Both pictures and Reels stop at once; re-add the token to resume |
| Reels only                      | Set KV key `reels_paused` to `1` (Workers KV, namespace WATCH)                                                 | The next cron tick skips publishing and logs `paused`            |
| One video                       | Delete it from the Facebook page; set its job to `skipped`                                                     | Others continue                                                  |

Nothing is published while paused; jobs wait and expire after 7 days.

## 3. Failure handling

- Each stage logs `{job_id, stage, ok, ms}`; failures include the provider's error code.
- Retries: up to 3 with backoff per stage; render failures re-render from the same seed.
- A failed slot is **skipped**; no emergency substitute (a missing video is better than a wrong or unlicensed one).
- A failed gate stops the job and sends one Telegram message: job id, check name, expected vs found.
- Duplicate prevention: unique `(platform, slot_date, slot)` row inserted before publishing; resume from the recorded step.

## 4. Monitoring

- Read-only status endpoint (jobs, status, last error), no secrets.
- Weekly report (a short scheduled task): published count, failures, skipped slots, per-template and per-reciter plays, average watch time, retention at 3 s and at 50%, shares. Facts only; with small samples the report says "not enough data" instead of a conclusion.

## 5. Secrets and permissions

| Secret                             | Where                              | Notes                                                                                                               |
| ---------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `FB_PAGE_TOKEN`                    | Cloudflare Worker secret (exists)  | Needs `read_insights` added for analytics; regenerate in Graph API Explorer as before and keep the same secret name |
| `QF_CLIENT_ID`, `QF_CLIENT_SECRET` | Cloudflare Worker secrets (exist)  | Quran Foundation content API                                                                                        |
| Render host credentials            | the render host's own secret store | Only a signed, short-lived job token; no Meta token                                                                 |

Never paste tokens in chat or commit them.

## 6. Deployment and rollback

- Studio code lands on a feature branch, passes the repository's gates, and is merged to `main` only with the owner's explicit approval; the existing deployment workflow is unchanged.
- Studio features ship behind flags (`REELS_ENABLED`, default off).
- Rollback: set `REELS_ENABLED` to off (or pause), or revert the merge commit; published Reels stay on the page unless the owner removes them.
- Render image and templates are versioned; a job records the versions so any video can be reproduced.

## 7. Runbook starters

- **A Reel did not appear:** open the status endpoint; if the job is `publishing` for over 30 minutes, query `GET /{video_id}?fields=status` and look at `processing_phase` / `publishing_phase` errors; Meta error 1363040/1363127/1363128/1363129 point to aspect ratio, resolution, duration, frame rate.
- **A permission was withdrawn:** set that reciter's rights status to `forbidden`; the planner stops using it immediately; delete old videos on the owner's decision.
- **Quran Foundation notice:** follow their notice; the one-week retention rule applies to every file on the render host.

## 8. Costs (estimates to be confirmed in Phase C)

Cloudflare Workers Paid USD 5/month if Containers are used (usage included covers roughly 190 renders a month at 2 vCPU-minutes each); R2 temporary storage is negligible; everything else uses existing free tiers. Remotion, if adopted, is free for the owner's current situation (an individual or a team of up to three).

## Correction 2026-12-19: no draft mode is documented

Meta's Reels publishing guide (read 2026-12-19) lists only `video_state=PUBLISHED`, says publishing to a Page is public, and does not describe a draft or test mode. So the first upload to the live Page is a real public Reel. The Page token needs `pages_show_list`, `pages_read_engagement` and `pages_manage_posts`, which is what the current Cloudflare secret already has. Status fields match the guide: `video_status`, `uploading_phase`, `processing_phase`, `publishing_phase`, each with `status`; errors under `error.message`.
