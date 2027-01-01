# Known traps

Things that broke here before, or that look right in the tests and are wrong on a phone. Each line is a fact found in December 2026, with the pull request that holds the details.

## iPhone and Safari

- **CI runs Chrome only.** Every browser on an iPhone uses Safari's engine, and it showed faults that Chrome hides (#95). To run the tests on it: a Playwright config that spreads `playwright.config.ts` with a project on `devices["iPhone 15 Pro"]`, after `playwright install --with-deps webkit`. Tests with Chrome's fake microphone and the offline test cannot run there.
- **An iPhone can say it is a Mac.** With "Request Desktop Website" on, the browser's name says `Macintosh`. Ask `apps/website/src/lib/device.ts` (`appleTouch()`, `iosVersion()`), never the name alone (#129). An inline script cannot import it: `Base.astro` writes the answer on `<html data-device>` (#130).
- **The microphone hears once in a tab.** From iOS 27.0, only the first round of the browser's speech recognition in a tab hears. التسميع therefore keeps one round open from surah to surah (`scripts/hifz/phone.ts`, #94), and the search by voice records a few seconds instead (`scripts/voice-clip.ts`, #124). WebKit fixed it on 14 December; no iOS release has the fix yet.
- **Back is heard in another order.** Safari gives `popstate` to capturing listeners before the page router, Chrome does not. Swallow the event only while your panel is really open (#95). A history entry of your own copies the state: `history.pushState({ ...history.state, mine: true }, "")` (#92).
- **A closed `<details>` still takes room** in Safari. Give a wide panel inside it `display: none` while it is closed (#95).

## The player

- `components/player/AudioPlayer.tsx` stays alive while the visitor moves between pages (`transition:persist`). So **a tab that was open before a publish keeps the old player**, next to new pages. Test a player change in a new tab.
- A running clock is the sign that it plays. Safari's engine may give no `playing` event after a jump inside a file (#108).
- Reciters from Quran.com cannot play in a test build, because its address is not https. Use one of the last group of the list in tests.
- A list of reciters is opened in tests with `openReciters()` from `e2e/helpers.ts`; its rows are `.sl-row[data-value]` (#109).

## Publishing

- **Don't open the live site in the first minute after a publish.** A page opened during it could get a 404 for its new style file, and the browser kept that answer for a year. #114 makes the page ask again; the minute is still the safer way to look.
- **Data in the database does not follow the files.** The production database was filled once. A deploy runs new migrations, but does not fill in changed `db:seed` data.
- **Rules in `apps/api/src/site.ts` work only for addresses listed in `run_worker_first`** (`apps/api/wrangler.production.jsonc`). Any other address is a static file, and its redirect belongs in `_redirects`, written by `apps/website/astro.config.mjs` (#99, #101).
- **The site is close to 20,000 files**, the free plan's limit ([cloudflare.md](cloudflare.md)). Count before adding a set of pages: `find apps/website/dist -type f | wc -l`.

## Pages and styles

- Import a page's own styles **after** `Base`. Above it, the shared sheet wins over them (#95).
- A script that folds or opens something at one scroll line can shake for ever, when the fold itself moves the page back over the line. Fold and open at two different lines (`scripts/reader-bar.ts`, #125).
- The Arabic interface font has the weights 400 and 600 only (#62). It holds the basic Arabic block; the Quran's own font is another one and was not touched (#123).
- Some sections exist in Arabic and English only. Link to them with `sectionHref(locale, path)` from `lib/site.ts`, so that the other languages reach the English page (#83).
- A new interface word has to be in all 19 files of `packages/i18n/src/messages/`, or the type check fails. Words of pages that exist only in Arabic and English go in `AR_EN_ONLY` (`translated.ts`, #67).
- Long lists use one shared piece with search: `searchSelect()` in `scripts/list-panel.ts`, or `data-pick-list` on a `<select>` (#109, #112).

## Saved copies on the visitor's device

- `apps/website/public/sw.js` saves pages. Raising `VERSION` throws every saved copy away on the next visit; `kunuz-audio` and `kunuz-books` are the visitor's own downloads and stay.
- A batch of books in `data/books` is never rewritten once it is live, because phones keep its files. A better copy goes into a new batch ([tools/books/README.md](../tools/books/README.md)).

## Tests

- The first-visit bubbles are off in the browser tests (`storageState` in `playwright.config.ts`), except in `tour.spec.ts`.
- `audio.spec.ts` «resumes the last session after reload (paused)» fails now and then on Safari's engine. It did so before the December work too.

## Left from older work

- `.github/workflows/reels.yml` and `tools/reels-studio` here are the old Reels. The posting runs from the [Reels repository](https://github.com/5aledelaraby/Kunuz-almihrab-reels); a `publish` run started here would post beside it.
- #16 and its branch `feature/android-twa` (the Android app) are not ready: neither to be merged nor to be run. Why: [STATUS.md](../STATUS.md).
- Branches named `lab/*` and `lab-results/*` were test benches of December. Nothing on the site comes from them.
