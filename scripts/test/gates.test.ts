/**
 * The data gates against data that is really broken.
 *
 * Each test makes a copy of the data folder, damages one thing in it, and runs the same command CI
 * and the deploy run. A gate passes its test only if the command stops (non-zero exit) and names the
 * damage. The untouched copy is the control: it has to pass every gate.
 */
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const ROOT = resolve(import.meta.dirname, "../..");
const made: string[] = [];
afterAll(() => made.forEach((dir) => rmSync(dir, { recursive: true, force: true })));

/** The data folder again, as links: a file is only copied when a test rewrites it. */
function mirror(from: string, to: string) {
  mkdirSync(to, { recursive: true });
  for (const name of readdirSync(from)) {
    const source = join(from, name);
    if (statSync(source).isDirectory()) mirror(source, join(to, name));
    else symlinkSync(source, join(to, name));
  }
}

class Copy {
  readonly data: string;
  constructor() {
    const dir = mkdtempSync(join(tmpdir(), "gates-"));
    made.push(dir);
    this.data = join(dir, "data");
    mirror(join(ROOT, "data"), this.data);
  }
  path = (file: string) => join(this.data, file);
  text = (file: string) => readFileSync(this.path(file), "utf8");
  /** Replaces the link with a file of its own: the repository's data is never written to. */
  write(file: string, content: string) {
    rmSync(this.path(file), { force: true });
    writeFileSync(this.path(file), content);
    return this;
  }
  remove(file: string) {
    rmSync(this.path(file));
    return this;
  }
  // The shapes differ from file to file and are damaged on purpose, so they stay untyped here.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  edit(file: string, change: (json: any) => void) {
    const json: unknown = JSON.parse(this.text(file));
    change(json);
    return this.write(file, JSON.stringify(json));
  }
  /** What a careless import would do: accept the changed file by writing its new checksum. */
  rehash(dataset: "quran" | "reciters", file: string) {
    return this.edit(`${dataset}/manifest.json`, (m) => {
      m.files.find((f: { path: string }) => f.path === file).sha256 = createHash("sha256")
        .update(this.text(`${dataset}/${file}`))
        .digest("hex");
    });
  }
}

type Gate = "verify-data" | "data-lock" | "data-quality" | "licence-register";
const run = (gate: Gate, copy: Copy) =>
  new Promise<{ stopped: boolean; output: string }>((done) =>
    execFile(
      process.execPath,
      ["--import", "tsx", join(ROOT, "scripts", `${gate}.ts`), "--data", copy.data],
      { cwd: ROOT, maxBuffer: 1 << 26 },
      (error, stdout, stderr) => done({ stopped: error !== null, output: stdout + stderr }),
    ),
  );

/** The gate has to stop, and say why in words that point at the damage. */
async function stops(gate: Gate, copy: Copy, reason: RegExp) {
  const { stopped, output } = await run(gate, copy);
  expect(output).toMatch(reason);
  expect(stopped).toBe(true);
}

type Verse = { key: string; surah: number; textUthmani: string };
const verse = (ayahs: Verse[], key: string) => ayahs.find((a) => a.key === key)!;
/** One fatha read as a kasra: the smallest change that alters the meaning. */
const oneMark = (ayahs: Verse[]) => {
  const v = verse(ayahs, "36:58");
  const changed = v.textUthmani.replace("\u064e", "\u0650");
  expect(changed).not.toBe(v.textUthmani);
  v.textUthmani = changed;
};

describe.concurrent("untouched data passes every gate", () => {
  it.each(["verify-data", "data-lock", "data-quality", "licence-register"] as const)("%s", async (gate) => {
    const { stopped, output } = await run(gate, new Copy());
    expect(output).not.toMatch(/✗|❌|CRITICAL/);
    expect(stopped).toBe(false);
  });
});

describe.concurrent("integrity gate (verify-data)", () => {
  it("one mark changed in one verse", () =>
    stops("verify-data", new Copy().edit("quran/ayahs.json", oneMark), /Checksum mismatch for ayahs\.json/));

  it("a file cut short while it was being written", () => {
    const copy = new Copy();
    copy.write("quran/ayahs.json", copy.text("quran/ayahs.json").slice(0, -5000));
    return stops("verify-data", copy, /Checksum mismatch for ayahs\.json/);
  });

  it("the private data was never fetched", () =>
    stops("verify-data", new Copy().remove("quran/ayahs.json"), /ENOENT.*ayahs\.json/));

  it("a verse missing, with the new checksum accepted", () =>
    stops(
      "verify-data",
      new Copy().edit("quran/ayahs.json", (a) => a.splice(3000, 1)).rehash("quran", "ayahs.json"),
      /ayah\.count.*found 6235/,
    ));

  it("a verse whose translation is missing", () =>
    stops(
      "verify-data",
      new Copy()
        .edit("quran/translation-en-saheeh.json", (t) => delete t.verses["2:255"])
        .rehash("quran", "translation-en-saheeh.json"),
      /translation\.missing.*2:255/,
    ));

  it("page markup inside a translation", () =>
    stops(
      "verify-data",
      new Copy()
        .edit("quran/translation-en-saheeh.json", (t) => (t.verses["1:1"] += "<sup>1</sup>"))
        .rehash("quran", "translation-en-saheeh.json"),
      /translation\.markup.*1:1/,
    ));

  it("a text file the manifest no longer has a checksum for", () =>
    stops(
      "verify-data",
      new Copy().edit("quran/manifest.json", (m) => {
        m.files = m.files.filter((f: { path: string }) => f.path !== "ayahs.json");
      }),
      /no checksum for ayahs\.json/,
    ));

  it("a comparison with a second source that failed", () =>
    stops(
      "verify-data",
      new Copy().edit("quran/manifest.json", (m) => (m.crossChecks[0].status = "failed")),
      /✗ cross-check/,
    ));

  it("a recitation with a riwayah nobody defined", () =>
    stops(
      "verify-data",
      new Copy()
        .edit("reciters/reciters.json", (r) => (r[0].recitations[0].riwayahId = 9999))
        .rehash("reciters", "reciters.json"),
      /recitation\.riwayah.*unknown riwayah 9999/,
    ));

  it("audio served without encryption", () =>
    stops(
      "verify-data",
      new Copy()
        .edit("reciters/reciters.json", (r) => (r[0].recitations[0].server = "http://example.com/"))
        .rehash("reciters", "reciters.json"),
      /https:/,
    ));

  it("a reciters file the manifest no longer has a checksum for", () =>
    stops(
      "verify-data",
      new Copy().edit("reciters/manifest.json", (m) => (m.files = [])),
      /no checksum for reciters\.json/,
    ));
});

describe.concurrent("canonical lock (data-lock)", () => {
  it("one mark changed, with the new checksum accepted: only the lock can see it", async () => {
    const copy = new Copy().edit("quran/ayahs.json", oneMark).rehash("quran", "ayahs.json");
    expect((await run("verify-data", copy)).stopped).toBe(false);
    await stops("data-lock", copy, /canonical text of uthmani changed in surah\(s\) 36/);
  });

  it("a translated verse changed, with the new checksum accepted", () =>
    stops(
      "data-lock",
      new Copy()
        .edit("quran/translation-en-saheeh.json", (t) => (t.verses["112:1"] += "."))
        .rehash("quran", "translation-en-saheeh.json"),
      /canonical text of en-saheeh changed in surah\(s\) 112/,
    ));

  it("the lock file is gone", () =>
    stops("data-lock", new Copy().remove("quran/canonical.lock.json"), /No canonical lock/));

  it("the lock file is there but empty", () =>
    stops(
      "data-lock",
      new Copy().edit("quran/canonical.lock.json", (l) => (l.editions = {})),
      /edition uthmani has no lock/,
    ));

  it("the lock lost one edition", () =>
    stops(
      "data-lock",
      new Copy().edit("quran/canonical.lock.json", (l) => delete l.editions.simple),
      /edition simple has no lock/,
    ));
});

describe.concurrent("licence register", () => {
  it("a new data file nobody registered", () =>
    stops(
      "licence-register",
      new Copy().write("quran/translation-xx-new.json", "{}"),
      /translation-xx-new\.json is not in the licence register/,
    ));

  it("a registered file that changed since it was reviewed", () =>
    stops(
      "licence-register",
      new Copy().edit("quran/tafsir-ar-muyassar.json", (t) => (t.verses["1:1"] += " ")),
      /tafsir-ar-muyassar\.json changed since its licence entry/,
    ));

  it("a registered file that is not there", () =>
    stops(
      "licence-register",
      new Copy().remove("quran/tafsir-ar-muyassar.json"),
      /tafsir-ar-muyassar\.json, which does not exist/,
    ));

  it("no register at all", () =>
    stops("licence-register", new Copy().remove("licence-register.json"), /ENOENT.*licence-register\.json/));
});

describe.concurrent("data quality report", () => {
  it("stops on changed Quran text even when every checksum was accepted", () =>
    stops(
      "data-quality",
      new Copy().edit("quran/ayahs.json", oneMark).rehash("quran", "ayahs.json"),
      /❌ No unexpected change to canonical Quran editions.*surah\(s\) 36[\s\S]*publication blocked/,
    ));

  it("stops on a changed tafsir", () =>
    stops(
      "data-quality",
      new Copy().edit("quran/tafsir-ar-muyassar.json", (t) => delete t.verses["2:255"]),
      /❌ Every data file has a licence entry.*tafsir-ar-muyassar/,
    ));

  it("stops on a verse missing from the text", () =>
    stops(
      "data-quality",
      new Copy().edit("quran/ayahs.json", (a) => a.splice(3000, 1)).rehash("quran", "ayahs.json"),
      /❌ Quran structure, numbering and text.*found 6235/,
    ));
});
