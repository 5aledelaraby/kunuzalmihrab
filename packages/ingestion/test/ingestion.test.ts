import { describe, expect, it } from "vitest";
import {
  historyEntry,
  memoryCheckpoint,
  readCsv,
  readJson,
  readJsonl,
  readXml,
  rollbackRun,
  runIngestion,
  type BatchWriter,
  type IngestionPlan,
  type RawRecord,
  type ReadError,
} from "../src";

describe("readers", () => {
  it("reads a JSON array at a path", () => {
    expect([...readJson('{"data":{"items":[{"a":1},{"a":2}]}}', "data.items")].map((r) => r.raw)).toEqual([
      { a: 1 },
      { a: 2 },
    ]);
    expect(() => [...readJson('{"x":1}', "x")]).toThrow(/not an array/);
  });

  it("reads JSONL and reports bad lines without stopping", async () => {
    const errors: ReadError[] = [];
    const out: RawRecord[] = [];
    for await (const r of readJsonl(['{"a":1}', "", "{bad", '{"a":3}'], errors)) out.push(r);
    expect(out.map((r) => [r.at, r.raw])).toEqual([
      [1, { a: 1 }],
      [4, { a: 3 }],
    ]);
    expect(errors[0]?.at).toBe(3);
  });

  it("reads RFC 4180 CSV with quotes, escaped quotes, newlines, CRLF and BOM", () => {
    const csv = '﻿id,name,note\r\n1,"الفاتحة","said ""hi"""\r\n2,"two\nlines",x\r\n';
    expect([...readCsv(csv)].map((r) => r.raw)).toEqual([
      { id: "1", name: "الفاتحة", note: 'said "hi"' },
      { id: "2", name: "two\nlines", note: "x" },
    ]);
    expect(() => [...readCsv('a,b\n1,"open')]).toThrow(/unterminated/);
    expect(() => [...readCsv("a,b\n1,2,3")]).toThrow(/3 fields/);
  });

  it("reads XML records with attributes", () => {
    const xml = '<root><item id="1"><name>a</name></item><item id="2"><name>b</name></item></root>';
    expect([...readXml(xml, "root.item")].map((r) => r.raw)).toEqual([
      { "@_id": "1", name: "a" },
      { "@_id": "2", name: "b" },
    ]);
  });
});

interface Rec {
  id: number;
  name: string;
  riwayahId: number;
}
const known = new Set([1, 2]);
const plan = (
  raws: unknown[],
  licenseStatus: "verified" | "pending" | "restricted" = "verified",
): IngestionPlan<Rec> => ({
  dataset: "test-reciters",
  source: { id: "test-source", licenseStatus, registeredBy: "tester" },
  records: () => raws.map((raw, i) => ({ raw, at: i + 1 })),
  validate: (raw) => {
    const r = raw as Partial<Rec>;
    const errors: string[] = [];
    if (!Number.isInteger(r.id)) errors.push("id must be an integer");
    if (typeof r.name !== "string" || !r.name.trim()) errors.push("name is required");
    return errors.length ? { ok: false, errors } : { ok: true, value: r as Rec };
  },
  normalize: (r) => ({ ...r, name: r.name.trim() }),
  key: (r) => String(r.id),
  references: (r) => (known.has(r.riwayahId) ? [] : [`unknown riwayah ${r.riwayahId}`]),
});
const good = [
  { id: 1, name: " A ", riwayahId: 1 },
  { id: 2, name: "B", riwayahId: 2 },
  { id: 3, name: "C", riwayahId: 1 },
];

function memoryWriter(failAt?: number): BatchWriter<Rec> & { rows: Rec[]; committed: boolean } {
  let staged: Rec[] = [];
  const w = {
    rows: [] as Rec[],
    committed: false,
    begin: async () => undefined,
    write: async (batch: readonly Rec[]) => {
      if (failAt !== undefined && staged.length + batch.length > failAt) throw new Error("disk full");
      staged = [...staged, ...batch];
    },
    commit: async () => {
      w.rows = staged;
      w.committed = true;
    },
    rollback: async () => {
      staged = [];
      w.rows = [];
      w.committed = false;
    },
  };
  return w;
}

describe("pipeline", () => {
  it("previews without writing and normalizes records", async () => {
    const r = await runIngestion(plan(good), { runId: "r1", mode: "preview" });
    expect(r.status).toBe("previewed");
    expect(r.counts).toMatchObject({ read: 3, valid: 3 });
    expect(r.preview[0]?.name).toBe("A");
    expect(r.stages.map((s) => s.stage)).toEqual([
      "source_registration",
      "licence_validation",
      "inspection",
      "schema_validation",
      "duplicate_detection",
      "reference_validation",
      "relationship_resolution",
      "preview",
    ]);
  });

  it("blocks on invalid records, duplicates and broken references (fail closed)", async () => {
    const r = await runIngestion(
      plan([...good, { id: 2, name: "dup", riwayahId: 1 }, { id: "x" }, { id: 9, name: "Z", riwayahId: 77 }]),
      { runId: "r2", mode: "apply", approvedBy: "owner", writer: memoryWriter() },
    );
    expect(r.status).toBe("blocked");
    expect(r.counts).toMatchObject({ duplicates: 1, invalid: 1, referenceErrors: 1, written: 0 });
    expect(r.issues.map((i) => i.stage)).toEqual(
      expect.arrayContaining(["duplicate_detection", "schema_validation", "reference_validation"]),
    );
  });

  it("can tolerate a configured error rate", async () => {
    const r = await runIngestion(
      { ...plan([...good, { id: "x" }]), maxErrorRate: 0.3 },
      { runId: "r3", mode: "preview" },
    );
    expect(r.status).toBe("previewed");
  });

  it("refuses restricted sources and warns on pending ones", async () => {
    expect((await runIngestion(plan(good, "restricted"), { runId: "r4", mode: "preview" })).status).toBe(
      "blocked",
    );
    const pending = await runIngestion(plan(good, "pending"), { runId: "r5", mode: "preview" });
    expect(pending.status).toBe("previewed");
    expect(pending.warnings.join()).toContain("displayed in production only while the licence gate is off");
  });

  it("requires a named human approval to apply", async () => {
    const w = memoryWriter();
    expect((await runIngestion(plan(good), { runId: "r6", mode: "apply", writer: w })).status).toBe(
      "awaiting_approval",
    );
    expect(w.committed).toBe(false);
    const r = await runIngestion(plan(good), {
      runId: "r6",
      mode: "apply",
      approvedBy: "owner",
      writer: w,
      batchSize: 2,
    });
    expect(r.status).toBe("applied");
    expect(w.rows.map((x) => x.id)).toEqual([1, 2, 3]);
  });

  it("keeps a checkpoint after a failure and resumes from it", async () => {
    const cp = memoryCheckpoint();
    const failing = memoryWriter(2);
    const r = await runIngestion(plan(good), {
      runId: "r7",
      mode: "apply",
      approvedBy: "owner",
      writer: failing,
      batchSize: 2,
      checkpoint: cp,
    });
    expect(r.status).toBe("failed");
    expect(cp.state.get("r7")).toBe(2);
    const healthy = memoryWriter();
    const resumed = await runIngestion(plan(good), {
      runId: "r7",
      mode: "apply",
      approvedBy: "owner",
      writer: healthy,
      batchSize: 2,
      checkpoint: cp,
    });
    expect(resumed.status).toBe("applied");
    expect(resumed.warnings.join()).toContain("resuming after 2");
    expect(healthy.rows.map((x) => x.id)).toEqual([3]);
    expect(cp.state.has("r7")).toBe(false);
  });

  it("rolls back explicitly and records history", async () => {
    const w = memoryWriter();
    const r = await runIngestion(plan(good), { runId: "r8", mode: "apply", approvedBy: "owner", writer: w });
    await rollbackRun(w, undefined, "r8");
    expect(w.rows).toEqual([]);
    expect(historyEntry(r, { approvedBy: "owner" })).toMatchObject({
      runId: "r8",
      status: "applied",
      approvedBy: "owner",
    });
  });

  it("reports unreadable input as a failed run", async () => {
    const broken: IngestionPlan<Rec> = { ...plan([]), records: () => readCsv('a,b\n1,"x') };
    const r = await runIngestion(broken, { runId: "r9", mode: "preview" });
    expect(r.status).toBe("failed");
    expect(r.issues[0]?.message).toContain("unterminated");
  });
});
