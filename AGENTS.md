# Guide for an assistant working in this repository

Read this page, then [STATUS.md](STATUS.md), before a job. It says how things are on 26 December 2026. If another document here says something else, this page and STATUS.md are the newer ones.

The owner reads Arabic: answers to him are in Egyptian Arabic. Code, comments and commit messages are in English.

## What this is

The website <https://kunuzalmihrab.com> (كنوز المحراب): the Quran with recitation, tafsir, memorization and tajweed, hadith, prayer times and qibla, a library of 595 classical books and an encyclopedia of 179 topics. Arabic first, 19 languages; some sections exist in Arabic and English only.

| Repository                      | What it holds                                                                                       |
| ------------------------------- | --------------------------------------------------------------------------------------------------- |
| `kunuzalmihrab` (this, public)  | The website, its API and everything that builds them                                                |
| `kunuzalmihrab-data` (private)  | 122 licensed data files (Quran text, reciters, tajweed reference), copied in before each build      |
| `Kunuz-almihrab-reels` (public) | Makes and posts the Reels of the Facebook Page. The Reels files that are still in this repo are old |

## How a change goes live

**A merge to `main` publishes the site.** Nobody presses anything after it.

1. Work on a branch and open a pull request. GitHub runs `check`, `public-build` and `e2e` (CI) and `secrets`, `codeql` and `dependencies` (Security). A pull request that changes only `.md` files or `docs/` skips them.
2. The owner says yes, and the pull request is squash-merged.
3. Cloudflare sees the new commit on `main`, builds it with `tools/deploy/cloudflare-build.sh` and publishes it with `tools/deploy/cloudflare-deploy.sh`. That takes about 6 minutes, and builds wait for each other.

Did it go through? Look at the commit on `main` in GitHub: the check named **`Workers Builds: kunuz-al-mihrab`** is Cloudflare's own answer.

```bash
gh api repos/5aledelaraby/kunuzalmihrab/commits/main/check-runs \
  --jq '.check_runs[] | select(.name | startswith("Workers Builds")) | [.head_sha[0:7], .status, .conclusion, .completed_at] | @tsv'
```

- `success`: this commit is live. `failure`: it stopped, and the site normally stays on the version before (a failure after the upload, in the last checks of the live site, is the exception: the end of the script says which). No such check yet: the build is still waiting.
- Cloudflare does not wait for GitHub's tests, and GitHub does not stop a merge while they are red. So red tests are looked at before the merge, not after.
- The workflow **Deploy production** in Actions is the old way. It still works and publishes the same thing, but a normal change does not need it. Last used on 24 December.
- There is no staging site and no `staging` or `pending` branch here. That is how the store's repository works, not this one.

What runs in Cloudflare, in words for someone who sees only GitHub: [docs/cloudflare.md](docs/cloudflare.md).

## Undoing a change

Revert the pull request's commit on a new branch, merge it when it is green, and Cloudflare publishes the site as it was. Every pull request of 24 to 26 December is one commit on `main`: [docs/changes-2026-12.md](docs/changes-2026-12.md) has the list. A revert does not undo a database migration (none was added in those days).

## Building and testing

```bash
pnpm install
bash scripts/fetch-private-data.sh          # the 122 private files; needs access to kunuzalmihrab-data
pnpm check                                  # types, lint, unit tests, data gates
pnpm format:check                           # CI checks this too
pnpm db:seed:generate
pnpm --filter @mihrab/api db:local:reset
pnpm --filter @mihrab/website build
pnpm test:e2e                               # Playwright, Chrome as a computer and as a phone
```

Without access to the private repository the build stops; GitHub has the key and runs all of it on every pull request.

## Decisions the owner has made

Each one is his, with its date. The newest wins.

| Decision                                                                                                                                    | Date               |
| ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| Work on branches, never straight on `main`. Nothing is merged without his yes, because a merge publishes                                    | 18 and 24 Dec 2026 |
| Cloudflare's settings and secrets are not changed without him                                                                               | 18 Dec 2026        |
| The player (`AudioPlayer.tsx`) is touched only when he asked for that very work, and he tries it on a real iPhone                           | 18 Dec 2026        |
| The Quran's text is never changed, corrected or generated. No invented hadith, fatwa or reference. Audio, pictures and texts need a licence | 18 Dec 2026        |
| No page, address, language or feature is removed without his yes                                                                            | 18 Dec 2026        |
| A new look, a moved or a removed section comes to him first, with a picture                                                                 | 25 Dec 2026        |
| No new rule goes into the project, and no notice or disclaimer onto the site, before he is asked. Policy pages stay lean                    | Dec 2026           |
| The licence gate is off in production: [docs/licence-gate.md](docs/licence-gate.md)                                                         | 9 Dec 2026         |
| This repository stays public; the licensed data files live in the private one (#58)                                                         | 24 Dec 2026        |
| Cloudflare publishes by itself after each merge (#60)                                                                                       | 24 Dec 2026        |
| التسميع listens with the browser («الفوري»); the AI only when the reader chooses it (#94)                                                   | 25 Dec 2026        |
| The books' texts stay as their source has them                                                                                              | 25 Dec 2026        |

## Where things are

| Subject                                                 | File                                                                         |
| ------------------------------------------------------- | ---------------------------------------------------------------------------- |
| What is live, what is waiting, what changed last        | [STATUS.md](STATUS.md)                                                       |
| Things that broke before, and why (**worth 3 minutes**) | [docs/known-traps.md](docs/known-traps.md)                                   |
| Cloudflare: the Worker, database, jobs and free limits  | [docs/cloudflare.md](docs/cloudflare.md)                                     |
| 24 to 26 December, pull request by pull request         | [docs/changes-2026-12.md](docs/changes-2026-12.md)                           |
| Adding or replacing a book, the encyclopedia's topics   | [tools/books/README.md](tools/books/README.md)                               |
| Local work, data refresh, variables                     | [docs/operations.md](docs/operations.md)                                     |
| Which device the visitor holds                          | `apps/website/src/lib/device.ts`                                             |
| Words of the interface, 19 languages                    | `packages/i18n/src/messages/`                                                |
| Why the code is built this way                          | [architecture/](architecture/) and [docs/adr/](docs/adr/)                    |
| Reels                                                   | [the Reels repository](https://github.com/5aledelaraby/Kunuz-almihrab-reels) |
