import { z } from "zod";

/**
 * The licence register (data/licence-register.json) records, for each dataset file, what the
 * published terms allow: display it, store it, redistribute it. It is deliberately stricter than
 * a source's `licenseStatus`, and the build follows it: a right recorded as "not_allowed" is
 * refused even while the source's status is still "pending".
 *
 * "unknown" means no published terms were found (permission still needed). It does not block a
 * build, but it is reported, so the gap stays visible instead of turning into an assumed right.
 */
export const LICENCE_RIGHTS = ["allowed", "conditional", "not_allowed", "unknown"] as const;
export type LicenceRight = (typeof LICENCE_RIGHTS)[number];

const RightSchema = z
  .object({ value: z.enum(LICENCE_RIGHTS), note: z.string().optional() })
  .loose();

const RightsSchema = z
  .object({ display: RightSchema, store: RightSchema, redistribute: RightSchema })
  .loose();

export const LicenceEntrySchema = z
  .object({
    path: z.string().min(1),
    rights: RightsSchema,
    provider: z.string().optional(),
  })
  .loose();
export type LicenceEntry = z.infer<typeof LicenceEntrySchema>;

export const LicenceRegisterSchema = z
  .object({
    schemaVersion: z.number().int(),
    reviewedOn: z.string().min(1),
    files: z.array(LicenceEntrySchema).min(1),
  })
  .loose();

/** The register indexed by dataset path. */
export type LicenceRegister = ReadonlyMap<string, LicenceEntry>;

/**
 * Parse and index the register by dataset path.
 * Throws on a malformed file: a broken register must fail the build, not pass silently.
 */
export function readLicenceRegister(json: unknown): LicenceRegister {
  const register = LicenceRegisterSchema.parse(json);
  return new Map(register.files.map((file) => [file.path, file]));
}

export type LicenceDecision = {
  /** False only when the register records this right as "not_allowed". */
  allowed: boolean;
  right: LicenceRight;
  /** Short reason for the build log and for the list of withheld content. */
  why: string;
};

/**
 * One right of one file. A file missing from the register counts as "unknown", never as a right:
 * the register is the record of what was checked, so silence is not permission.
 */
export function licenceDecision(
  register: LicenceRegister,
  path: string,
  right: "display" | "store" | "redistribute",
): LicenceDecision {
  const entry = register.get(path);
  if (!entry) return { allowed: true, right: "unknown", why: `${path} is not in the licence register` };
  const recorded = entry.rights[right];
  return {
    allowed: recorded.value !== "not_allowed",
    right: recorded.value,
    why: `${path}: ${right} is "${recorded.value}"${recorded.note ? ` (${recorded.note})` : ""}`,
  };
}

/** May this file be shown to a visitor? */
export const displayAllowed = (register: LicenceRegister, path: string): LicenceDecision =>
  licenceDecision(register, path, "display");

/** Everything the register forbids or has not settled yet, for the build log. */
export function licenceWarnings(register: LicenceRegister): string[] {
  const out: string[] = [];
  for (const [path, entry] of register) {
    for (const right of ["display", "store", "redistribute"] as const) {
      const recorded = entry.rights[right];
      if (recorded.value === "not_allowed")
        out.push(
          `${path}: ${right} is not allowed by the licence register (${recorded.note ?? "no note"})`,
        );
      else if (recorded.value === "unknown" && right === "display")
        out.push(`${path}: display terms are unknown; permission still has to be confirmed`);
    }
  }
  return out;
}
