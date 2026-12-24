/**
 * Per-file licence register (data/licence-register.json).
 *
 *   pnpm data:register            → check: every data file is registered and unchanged
 *   pnpm data:register --refresh  → update sha256 / record counts of registered files after an
 *                                   import. Never changes a licence, right or status: those are
 *                                   edited by hand, and a status only moves to "compliant" when the
 *                                   owner has verified the licence.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { dataDir } from "./data-dir";

interface Entry {
  path: string;
  sha256: string | null;
  hashed: boolean;
  records: number | null;
  status: "own_work" | "compliant" | "non_compliant" | "unknown";
  rights: Record<string, { value: string; note: string }>;
}
interface Register {
  files: Entry[];
}

/** Paths in the register start with "data/". */
const registerFile = (data: string) => join(data, "licence-register.json");
const onDisk = (data: string, path: string) => join(data, relative("data", path));

const sha = (p: string) => createHash("sha256").update(readFileSync(p)).digest("hex");
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (/\.(staging|backup)$/.test(f)) return [];
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

export function registerIssues(data: string): { critical: string[]; warnings: string[] } {
  const reg = JSON.parse(readFileSync(registerFile(data), "utf8")) as Register;
  const critical: string[] = [];
  const warnings: string[] = [];
  const files = walk(data)
    .map((p) => join("data", relative(data, p)))
    .filter((p) => p !== "data/licence-register.json");
  const byPath = new Map(reg.files.map((e) => [e.path, e]));
  for (const f of files) {
    const e = byPath.get(f);
    if (!e) critical.push(`${f} is not in the licence register`);
    else if (e.hashed && e.sha256 !== sha(onDisk(data, f)))
      critical.push(
        `${f} changed since its licence entry was recorded (run pnpm data:register --refresh after reviewing)`,
      );
  }
  for (const e of reg.files) {
    if (!files.includes(e.path)) critical.push(`register lists ${e.path}, which does not exist`);
    if (e.status === "non_compliant")
      warnings.push(`${e.path}: held in a way its published terms do not allow`);
    if (e.status === "unknown") warnings.push(`${e.path}: no published terms; permission needed`);
  }
  return { critical, warnings };
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const data = dataDir();
  if (process.argv.includes("--refresh")) {
    const reg = JSON.parse(readFileSync(registerFile(data), "utf8")) as Register & Record<string, unknown>;
    for (const e of reg.files) {
      const p = onDisk(data, e.path);
      if (e.hashed) e.sha256 = sha(p);
      // Only .json files have a record count to read; others (text, .jsonl) keep theirs or are counted by line.
      const d = e.path.endsWith(".json") ? (JSON.parse(readFileSync(p, "utf8")) as unknown) : null;
      e.records = Array.isArray(d)
        ? d.length
        : d && typeof d === "object" && "verses" in d
          ? Object.keys((d as { verses: object }).verses).length
          : e.path.endsWith(".jsonl")
            ? readFileSync(p, "utf8").split("\n").filter(Boolean).length
            : e.records;
    }
    writeFileSync(registerFile(data), JSON.stringify(reg, null, 2) + "\n");
    console.log(`refreshed ${reg.files.length} entries (hashes and counts only)`);
  }
  const { critical, warnings } = registerIssues(data);
  for (const w of warnings) console.log(`warning: ${w}`);
  for (const c of critical) console.log(`CRITICAL: ${c}`);
  process.exit(critical.length ? 1 : 0);
}
