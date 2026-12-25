// Reads lab/run.json: { a: ref, b?: ref, jobs: [[job, engine, parts]…], suite?: ref }
import { readFileSync } from "node:fs";
const r = JSON.parse(readFileSync("lab/run.json", "utf8"));
const builds = [{ name: "a", ref: r.a }, ...(r.b ? [{ name: "b", ref: r.b }] : [])];
const work = (r.jobs ?? []).flatMap(([job, engine, parts]) => Array.from({ length: parts }, (_, part) => ({ job, engine, part, parts })));
console.log(`builds=${JSON.stringify({ include: builds })}`);
console.log(`work=${JSON.stringify({ include: work })}`);
console.log(`any=${work.length > 0}`);
console.log(`suite=${r.suite ?? ""}`);
console.log(`specs=${r.specs ?? ""}`);
console.log(`repeat=${r.repeat ?? 1}`);
