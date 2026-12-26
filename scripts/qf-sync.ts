/**
 * Weekly check against Quran Foundation's Content API (owner's app credentials, 2026-12-10).
 *
 *   QF_CLIENT_ID=… QF_CLIENT_SECRET=… pnpm qf:sync
 *
 * Fetches every surah's metadata, Uthmani and simple text and the Saheeh International translation
 * (resource 20) from https://apis.quran.foundation and compares them, character by character, with
 * the copy in data/quran. The Quran text in this repository is never changed by this script:
 * if Quran Foundation's text differs, it lists the differences and exits with code 1, so a person
 * reviews them. Exit 0 means our copy matches Quran Foundation's current content.
 * Credentials come only from the environment (GitHub secrets) and are never printed.
 */
import { compareEditions, correctSurahName } from "@mihrab/quran";
import { editionTexts, loadQuranDataset } from "@mihrab/quran/node";
import { QuranComProvider, stripTranslationMarkup } from "@mihrab/sources";

// New apps may hold pre-production ("prelive") credentials first; production is tried first.
const ENVIRONMENTS = [
  {
    name: "production",
    auth: "https://oauth2.quran.foundation/oauth2/token",
    api: "https://apis.quran.foundation/content/api/v4",
  },
  {
    name: "prelive",
    auth: "https://prelive-oauth2.quran.foundation/oauth2/token",
    api: "https://apis-prelive.quran.foundation/content/api/v4",
  },
] as const;
let AUTH: string = ENVIRONMENTS[0].auth;
let API: string = ENVIRONMENTS[0].api;
const OLD_API = "https://api.quran.com/api/v4";
const TRANSLATION = 20;

async function token(id: string, secret: string): Promise<string> {
  const basic = Buffer.from(`${id}:${secret}`).toString("base64");
  // Older apps hold the broad "content" scope; new server apps get invalid_scope for it and need
  // granular scopes (Quran text and translations). Without a scope the token may carry none,
  // which the Content API answers with 403.
  const scopes = [
    "content",
    "content.quran.read content.translations.read content.metadata.read",
    "content.quran.read content.translations.read",
    "content.quran.read",
    null,
  ];
  for (const scope of scopes) {
    const body = new URLSearchParams({ grant_type: "client_credentials", ...(scope ? { scope } : {}) });
    const res = await fetch(AUTH, {
      method: "POST",
      headers: { authorization: `Basic ${basic}`, "content-type": "application/x-www-form-urlencoded" },
      body,
    });
    if (res.ok) return ((await res.json()) as { access_token: string }).access_token;
    if (scope === null || res.status !== 400) throw new Error(`token request failed: HTTP ${res.status}`);
  }
  throw new Error("unreachable");
}

async function main() {
  const id = process.env.QF_CLIENT_ID;
  const secret = process.env.QF_CLIENT_SECRET;
  if (!id || !secret) throw new Error("QF_CLIENT_ID and QF_CLIENT_SECRET must be set");
  let access = "";
  for (const env of ENVIRONMENTS) {
    AUTH = env.auth;
    API = env.api;
    try {
      access = await token(id, secret);
      console.log(`Quran Foundation ${env.name} credentials accepted.`);
      break;
    } catch (err) {
      console.log(`Quran Foundation ${env.name}: ${String(err instanceof Error ? err.message : err)}`);
    }
  }
  if (!access)
    throw new Error("the credentials were not accepted by Quran Foundation (production or prelive)");

  let reported = false;
  // The existing Quran.com v4 client, pointed at the authenticated Quran Foundation API.
  const qf = new QuranComProvider({
    retries: 3,
    fetch: async (url, init) => {
      const target = url.replace(OLD_API, API);
      const send = () =>
        fetch(target, {
          ...init,
          headers: { ...(init?.headers ?? {}), "x-auth-token": access, "x-client-id": id },
        });
      let res = await send();
      if (res.status === 401) {
        access = await token(id, secret); // tokens last an hour; re-request once
        res = await send();
      }
      if (!res.ok && !reported) {
        // Show why once (the body is Quran Foundation's error message, never our credentials).
        reported = true;
        const text = await res.clone().text();
        console.log(
          `Quran Foundation answered HTTP ${res.status} for ${new URL(target).pathname}: ${text.slice(0, 300)}`,
        );
      }
      return res;
    },
  });

  const local = loadQuranDataset();
  const chapters = await qf.chapters();
  const remote = {
    uthmani: new Map<string, string>(),
    simple: new Map<string, string>(),
    translation: new Map<string, string>(),
  };
  const metaDiffs: string[] = [];
  for (const c of chapters) {
    const mine = local.surahs.find((s) => s.number === c.id);
    if (
      !mine ||
      mine.nameArabic !== correctSurahName(c.id, c.name_arabic) ||
      mine.versesCount !== c.verses_count ||
      mine.revelationPlace !== c.revelation_place ||
      mine.revelationOrder !== c.revelation_order
    )
      metaDiffs.push(`surah ${c.id}`);
    for (const v of await qf.versesByChapter(c.id, [TRANSLATION])) {
      remote.uthmani.set(v.verse_key, v.text_uthmani);
      remote.simple.set(v.verse_key, v.text_imlaei_simple);
      const tr = v.translations?.find((t) => t.resource_id === TRANSLATION);
      if (tr) remote.translation.set(v.verse_key, stripTranslationMarkup(tr.text));
    }
  }

  const localTranslation = new Map(
    Object.entries(local.translations.find((t) => t.id === "en-saheeh")?.verses ?? {}),
  );
  const ours = {
    uthmani: editionTexts(local, "uthmani"),
    simple: editionTexts(local, "simple"),
    translation: localTranslation,
  };
  const results = {
    uthmani: compareEditions(ours.uthmani, remote.uthmani),
    simple: compareEditions(editionTexts(local, "simple"), remote.simple),
    translation: compareEditions(localTranslation, remote.translation),
  };
  let ok = metaDiffs.length === 0;
  console.log(`Quran Foundation: ${chapters.length} surahs, ${remote.uthmani.size} verses fetched.`);
  console.log(
    `Surah metadata: ${metaDiffs.length === 0 ? "identical" : `differs for ${metaDiffs.join(", ")}`}`,
  );
  for (const [name, r] of Object.entries(results)) {
    const same = r.identical;
    console.log(
      `${name}: ${r.compared} verses compared — ${same ? "identical" : `${r.changed.length} differ, ${r.onlyInA.length + r.onlyInB.length} missing`}`,
    );
    // Sort the differences: spacing only, Quran pause marks (waqf signs) only, or real text.
    const spaces = (t: string) => t.replace(/\s+/g, " ").trim();
    const WAQF = /[\u06D6-\u06DC\u06DE\u06E9]/g;
    const a = ours[name as keyof typeof ours];
    const b = remote[name as keyof typeof remote];
    const kinds = { spacing: 0, pauseMarks: 0, text: [] as string[] };
    for (const d of r.changed) {
      const x = a.get(d.key) ?? "";
      const y = b.get(d.key) ?? "";
      if (spaces(x) === spaces(y)) kinds.spacing++;
      else if (spaces(x.replace(WAQF, "")) === spaces(y.replace(WAQF, ""))) kinds.pauseMarks++;
      else kinds.text.push(d.key);
    }
    // Owner decision 2026-12-11: spacing alone is not a difference.
    ok &&= kinds.pauseMarks === 0 && kinds.text.length === 0;
    if (!same)
      console.log(
        `  kinds: ${kinds.spacing} spacing only, ${kinds.pauseMarks} pause marks only, ${kinds.text.length} other (${kinds.text.slice(0, 15).join(" ")})`,
      );
    const real = r.changed.filter((d) => spaces(a.get(d.key) ?? "") !== spaces(b.get(d.key) ?? ""));
    for (const d of real.slice(0, 10)) console.log(`  ${d.key} at ${d.at}: ours …${d.a}… / QF …${d.b}…`);
  }
  console.log(
    ok
      ? "RESULT: our copy matches Quran Foundation."
      : "RESULT: differences found; review before changing anything.",
  );
  process.exitCode = ok ? 0 : 1;
}

main().catch((err: unknown) => {
  console.error(String(err instanceof Error ? err.message : err));
  process.exitCode = 2;
});
