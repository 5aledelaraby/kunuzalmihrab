# Brand migration — MIHRAB → كنوز المحراب · Kunuz Al Mihrab (2026-12-09)

## Changed

- **Name and copy:** Arabic «كنوز المحراب», English «Kunuz Al Mihrab» (was "Kunuz al-Mihrab") in the interface, page titles, Open Graph, JSON-LD, the web app manifest, the OpenAPI title and the audio player's media session.
- **Tagline and description:** «كنوز العلم والهداية بين يديك», and the platform description in `brand.description`, now the default meta description.
- **Mark:** new mihrab arch with a gem, replacing the arch with the letter م. Full logo set, icons and social images (see [BRAND_GUIDELINES.md](BRAND_GUIDELINES.md)).
- **SEO:** Organization schema on the home page, WebPage schema on every page, a 1200 × 630 share image per language, `summary_large_image` cards. Quran, juz and page pages are `noindex` whenever their text is not shown, and the search page shows a notice instead of a search box until the content may be shown.
- **Technical names:** Worker and D1 names now use `kunuz-al-mihrab-…`, browser storage uses the `kunuz:v1:` prefix, API problem types use `urn:kunuz-al-mihrab:problem:…`, and the root package is `kunuz-al-mihrab`. None of these existed in Cloudflare or in visitors' browsers yet, so nothing needed migrating.
- **README and product vision** now lead with the new name.

## Not changed

- Names listed under "Names kept on purpose" in [NAMING_CONVENTIONS.md](NAMING_CONVENTIONS.md).
- Data, Quran text, translations, recordings, sources, licences, migrations, approvals and review rules.
