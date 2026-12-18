/**
 * Tells IndexNow search engines (Bing, Yandex, Naver, Seznam, Yep…) about pages that are new or
 * changed, from the live sitemaps. Google reads the sitemap itself (Search Console).
 *
 *   pnpm seo:indexnow /tajweed /hadith     → every live URL whose path has one of these
 *   pnpm seo:indexnow --all                → every URL in the sitemaps (use rarely)
 *
 * The key file is apps/website/public/<key>.txt (served at the site root).
 */
const SITE = "https://kunuzalmihrab.com";
const KEY = "390ade345c88a195f86464f7a64335ba";
const args = process.argv.slice(2);
if (!args.length) {
  console.error("Give path parts (such as /tajweed) or --all.");
  process.exit(1);
}
const all = args.includes("--all");
const parts = args.filter((a) => a !== "--all");

const locs = (xml: string): string[] => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!);
const index = await (await fetch(`${SITE}/sitemap-index.xml`)).text();
const urls = [];
for (const map of locs(index)) urls.push(...locs(await (await fetch(map)).text()));
const pick = all ? urls : urls.filter((u) => parts.some((p) => new URL(u).pathname.includes(p)));
console.log(`${pick.length} of ${urls.length} URLs`);
for (let i = 0; i < pick.length; i += 1000) {
  const r = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({
      host: new URL(SITE).host,
      key: KEY,
      keyLocation: `${SITE}/${KEY}.txt`,
      urlList: pick.slice(i, i + 1000),
    }),
  });
  console.log(`batch ${i / 1000 + 1}: ${r.status}`);
}

export {};
