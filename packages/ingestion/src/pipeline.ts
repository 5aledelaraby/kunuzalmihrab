import type { RawRecord } from "./readers";

/**
 * Reusable ingestion pipeline (Addendum V2 §4). Stages, in order:
 *  1 source registration · 2 inspection · 3 schema validation · 4 normalization ·
 *  5 duplicate detection · 6 reference validation · 7 relationship resolution ·
 *  8 licence validation · 9 preview · 10 human approval · 11 batch import ·
 *  12 error reporting · 13 rollback / safe recovery · 14 import history.
 * Applying an import never publishes anything: imported records enter as "imported".
 */
export type LicenseStatus = "verified" | "pending" | "restricted" | "unknown";

export interface SourceRegistration {
  id: string;
  licenseStatus: LicenseStatus;
  /** Who registered the source and when (stage 1). */
  registeredBy: string;
}

export type Validation<T> = { ok: true; value: T } | { ok: false; errors: string[] };

export interface IngestionPlan<T> {
  dataset: string;
  source: SourceRegistration;
  records: () => AsyncIterable<RawRecord> | Iterable<RawRecord>;
  validate: (raw: unknown) => Validation<T>;
  normalize?: (rec: T) => T;
  /** Identity used for duplicate detection. */
  key: (rec: T) => string;
  /** Reference checks for one record (e.g. foreign ids exist). Return problems. */
  references?: (rec: T) => string[];
  /** Cross-record relationship resolution after all records are read. Return problems. */
  resolve?: (recs: readonly T[]) => string[];
  /** Fraction of invalid records tolerated before the run is blocked (default 0). */
  maxErrorRate?: number;
}

export interface BatchWriter<T> {
  begin(runId: string): Promise<void>;
  write(batch: readonly T[], runId: string): Promise<void>;
  commit(runId: string): Promise<void>;
  rollback(runId: string): Promise<void>;
}

export interface CheckpointStore {
  load(runId: string): Promise<number>;
  save(runId: string, written: number): Promise<void>;
  clear(runId: string): Promise<void>;
}

export interface StageReport {
  stage: string;
  ok: boolean;
  detail: string;
}

export interface IngestionIssue {
  at: number | null;
  stage: string;
  key?: string;
  message: string;
}

export type RunStatus = "previewed" | "blocked" | "awaiting_approval" | "applied" | "failed" | "rolled_back";

export interface IngestionReport<T> {
  runId: string;
  dataset: string;
  sourceId: string;
  status: RunStatus;
  startedAt: string;
  finishedAt: string;
  counts: {
    read: number;
    valid: number;
    invalid: number;
    duplicates: number;
    referenceErrors: number;
    written: number;
  };
  stages: StageReport[];
  issues: IngestionIssue[];
  preview: T[];
  warnings: string[];
}

export interface RunOptions<T> {
  runId: string;
  mode: "preview" | "apply";
  /** Stage 10: a named human approval. Required to apply. */
  approvedBy?: string;
  writer?: BatchWriter<T>;
  checkpoint?: CheckpointStore;
  batchSize?: number;
  previewSize?: number;
  maxIssues?: number;
  now?: () => Date;
}

export async function runIngestion<T>(
  plan: IngestionPlan<T>,
  opts: RunOptions<T>,
): Promise<IngestionReport<T>> {
  const now = opts.now ?? (() => new Date());
  const startedAt = now().toISOString();
  const maxIssues = opts.maxIssues ?? 200;
  const stages: StageReport[] = [];
  const issues: IngestionIssue[] = [];
  const warnings: string[] = [];
  const issue = (i: IngestionIssue) => issues.length < maxIssues && issues.push(i);
  const counts = { read: 0, valid: 0, invalid: 0, duplicates: 0, referenceErrors: 0, written: 0 };
  const finish = (status: RunStatus, preview: T[] = []): IngestionReport<T> => ({
    runId: opts.runId,
    dataset: plan.dataset,
    sourceId: plan.source.id,
    status,
    startedAt,
    finishedAt: now().toISOString(),
    counts,
    stages,
    issues,
    preview,
    warnings,
  });

  // 1 + 8: source registration and licence validation come first: nothing is read from an unusable source.
  stages.push({
    stage: "source_registration",
    ok: Boolean(plan.source.id && plan.source.registeredBy),
    detail: `${plan.source.id} by ${plan.source.registeredBy}`,
  });
  const licenceOk = plan.source.licenseStatus === "verified" || plan.source.licenseStatus === "pending";
  stages.push({ stage: "licence_validation", ok: licenceOk, detail: `licence ${plan.source.licenseStatus}` });
  if (plan.source.licenseStatus === "pending")
    warnings.push(
      "source licence is pending: imported records are displayed in production only while the licence gate is off (docs/licence-gate.md)",
    );
  if (!licenceOk) {
    issue({
      at: null,
      stage: "licence_validation",
      message: `source licence is "${plan.source.licenseStatus}"; import refused`,
    });
    return finish("blocked");
  }

  // 2–7: inspect, validate, normalize, deduplicate, check references.
  const valid: T[] = [];
  const keys = new Map<string, number>();
  try {
    for await (const { raw, at } of plan.records()) {
      counts.read++;
      const v = plan.validate(raw);
      if (!v.ok) {
        counts.invalid++;
        for (const e of v.errors) issue({ at, stage: "schema_validation", message: e });
        continue;
      }
      const rec = plan.normalize ? plan.normalize(v.value) : v.value;
      const k = plan.key(rec);
      const first = keys.get(k);
      if (first !== undefined) {
        counts.duplicates++;
        issue({ at, stage: "duplicate_detection", key: k, message: `duplicate of record at ${first}` });
        continue;
      }
      keys.set(k, at);
      const refErrors = plan.references?.(rec) ?? [];
      if (refErrors.length) {
        counts.referenceErrors++;
        for (const e of refErrors) issue({ at, stage: "reference_validation", key: k, message: e });
        continue;
      }
      counts.valid++;
      valid.push(rec);
    }
  } catch (err) {
    issue({ at: null, stage: "inspection", message: `input could not be read: ${(err as Error).message}` });
    stages.push({ stage: "inspection", ok: false, detail: "read failed" });
    return finish("failed");
  }
  stages.push({ stage: "inspection", ok: counts.read > 0, detail: `${counts.read} records read` });
  stages.push({ stage: "schema_validation", ok: counts.invalid === 0, detail: `${counts.invalid} invalid` });
  stages.push({
    stage: "duplicate_detection",
    ok: counts.duplicates === 0,
    detail: `${counts.duplicates} duplicates`,
  });
  stages.push({
    stage: "reference_validation",
    ok: counts.referenceErrors === 0,
    detail: `${counts.referenceErrors} with broken references`,
  });
  const relErrors = plan.resolve?.(valid) ?? [];
  for (const e of relErrors) issue({ at: null, stage: "relationship_resolution", message: e });
  stages.push({
    stage: "relationship_resolution",
    ok: relErrors.length === 0,
    detail: `${relErrors.length} problems`,
  });

  const rejected = counts.invalid + counts.duplicates + counts.referenceErrors;
  const rate = counts.read === 0 ? 1 : rejected / counts.read;
  const blocked = counts.read === 0 || rate > (plan.maxErrorRate ?? 0) || relErrors.length > 0;
  const preview = valid.slice(0, opts.previewSize ?? 5);
  stages.push({
    stage: "preview",
    ok: true,
    detail: `${valid.length} records ready; ${rejected} rejected (${(rate * 100).toFixed(2)}%)`,
  });
  if (blocked) return finish("blocked", preview);
  if (opts.mode === "preview") return finish("previewed", preview);

  // 10: human approval.
  if (!opts.approvedBy) {
    stages.push({ stage: "approval", ok: false, detail: "no approval recorded" });
    return finish("awaiting_approval", preview);
  }
  stages.push({ stage: "approval", ok: true, detail: `approved by ${opts.approvedBy}` });
  if (!opts.writer) throw new Error("apply mode needs a writer");

  // 11 + 13: resumable batch import with rollback on failure.
  const batchSize = opts.batchSize ?? 500;
  const resumeFrom = (await opts.checkpoint?.load(opts.runId)) ?? 0;
  if (resumeFrom > 0) warnings.push(`resuming after ${resumeFrom} records already written`);
  counts.written = resumeFrom;
  try {
    await opts.writer.begin(opts.runId);
    for (let i = resumeFrom; i < valid.length; i += batchSize) {
      const batch = valid.slice(i, i + batchSize);
      await opts.writer.write(batch, opts.runId);
      counts.written = i + batch.length;
      await opts.checkpoint?.save(opts.runId, counts.written);
    }
    await opts.writer.commit(opts.runId);
    await opts.checkpoint?.clear(opts.runId);
  } catch (err) {
    issue({
      at: null,
      stage: "batch_import",
      message: `write failed after ${counts.written} records: ${(err as Error).message}`,
    });
    stages.push({ stage: "batch_import", ok: false, detail: "failed — checkpoint kept for resume" });
    return finish("failed", preview);
  }
  stages.push({ stage: "batch_import", ok: true, detail: `${counts.written} records written` });
  return finish("applied", preview);
}

/** Explicit rollback of an applied or failed run (stage 13). */
export async function rollbackRun<T>(
  writer: BatchWriter<T>,
  checkpoint: CheckpointStore | undefined,
  runId: string,
): Promise<void> {
  await writer.rollback(runId);
  await checkpoint?.clear(runId);
}

export function memoryCheckpoint(): CheckpointStore & { state: Map<string, number> } {
  const state = new Map<string, number>();
  return {
    state,
    load: async (id) => state.get(id) ?? 0,
    save: async (id, n) => void state.set(id, n),
    clear: async (id) => void state.delete(id),
  };
}

/** One-line summary for import history (stage 14). */
export function historyEntry<T>(r: IngestionReport<T>, extra: Record<string, unknown> = {}) {
  return {
    runId: r.runId,
    dataset: r.dataset,
    sourceId: r.sourceId,
    status: r.status,
    startedAt: r.startedAt,
    finishedAt: r.finishedAt,
    counts: r.counts,
    issues: r.issues.length,
    ...extra,
  };
}
