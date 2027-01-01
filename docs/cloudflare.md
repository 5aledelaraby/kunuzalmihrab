# What runs in Cloudflare

For an assistant that sees GitHub and not Cloudflare. As of 26 December 2026. No keys or account numbers are written here; secrets live in Cloudflare and in GitHub's repository secrets.

GitHub holds the files. Cloudflare serves the site: it takes `main` after each merge, builds it and puts the result on its network. So the code in `main` and the live site are the same thing a few minutes apart, and nothing on the live site is edited in Cloudflare by hand.

## The site's one Worker

`kunuz-al-mihrab` is everything visitors reach at kunuzalmihrab.com. Its settings are in `apps/api/wrangler.production.jsonc`.

| Part                       | What it does                                                                                                                                   | Where it is in the code             |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Static files               | All pages, pictures, fonts and scripts. Served without running any code                                                                        | `apps/website` (built into `dist/`) |
| Worker code                | The API under `/v1`, Quran.com sign-in, the audio helpers, speech to text, and redirects. It runs only for the addresses in `run_worker_first` | `apps/api/src/site.ts`              |
| Database (D1)              | `kunuz-al-mihrab-production`: Quran text, reciters and search. Migrations run by themselves in the deploy; it is filled only when empty        | `packages/database/migrations`      |
| Key-value store            | `kunuz-al-mihrab-watch`: the memory of the hourly check                                                                                        | `apps/api/src/watch.ts`             |
| Durable Object `NotifyHub` | Collects visit counts and sends the owner his notices                                                                                          | `apps/api/src/notify-hub-do.ts`     |
| Hourly job, minute 17      | Opens the live site and tells the owner when something is down                                                                                 | `apps/api/src/watch.ts`             |
| Workers AI                 | Speech to text for التسميع (only when the reader chooses AI) and for the voice search on iPhone                                                | `apps/api/src/recite.ts`            |

`staging.kunuzalmihrab.com` (the workflow **Deploy private preview**) is written in the code but does not exist in Cloudflare.

## The build

Cloudflare's Workers Builds is connected to this repository and listens to `main` only; branches and pull requests are not built there. The build fetches the private data, runs `pnpm data:verify` (a changed Quran text stops it), builds the site and checks the result. The deploy then runs the migrations, uploads, opens the live site and tells the search engines.

## Reading the result in GitHub

| On the commit in `main`              | Meaning                                                                                    |
| ------------------------------------ | ------------------------------------------------------------------------------------------ |
| `Workers Builds: kunuz-al-mihrab` ✅ | That commit is live                                                                        |
| `Workers Builds: kunuz-al-mihrab` ❌ | The build or the deploy stopped. The full log is only in Cloudflare; the owner can open it |
| `Workers Builds: …` missing          | Not started yet: one build at a time, shared with the store's builds                       |
| `check`, `public-build`, `e2e` ❌    | A test failed. Cloudflare may have published the commit all the same                       |

The live site can also be looked at from outside: <https://kunuzalmihrab.com/v1/health> answers `ok` when the API and the database are well. A page that was opened during a deploy can look wrong for a minute.

## The free plan's limits

The account is on Cloudflare's free plan, and the store (vicuna-eg.com) is in the same account.

| Limit                                    | What it means here                                                                                    |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| 20,000 files in a site                   | About 19,470 on 25 December. A new set of pages needs room first                                      |
| 100,000 Worker requests a day, all sites | The store shares it. Static files do not count, so pages stay out of `run_worker_first` when they can |
| 10,000 AI units a day                    | About 214 minutes of speech for all visitors together. New day at 00:00 UTC                           |
| 100 redirect rules with a star           | The rules in `apps/website/astro.config.mjs`; the ones with a star come last                          |
| 5 scheduled jobs in the account          | Three are used: one here, two in the store                                                            |
