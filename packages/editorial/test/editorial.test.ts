import { describe, expect, it } from "vitest";
import {
  CONTENT_TYPES,
  DEFAULT_REQUIREMENTS,
  EDITORIAL_STATES,
  LEGACY_STATE_MAP,
  TRANSITIONS,
  approvalGate,
  canTransition,
  diffLines,
  hasChanges,
  approversByTrack,
  publishGate,
  validateDecision,
  type PublishCandidate,
} from "../src";

const base: PublishCandidate = {
  type: "tafsir",
  state: "approved",
  authorId: "author-1",
  presentFields: ["tafsir_source", "author", "edition", "precise_reference"],
  references: [{ role: "primary", sourceAuthority: "authoritative", licenseStatus: "verified" }],
  checks: { verse_reference: "passed" },
  decisions: [
    { actorId: "author-1", actorType: "human", decision: "submit" },
    {
      actorId: "reviewer-1",
      actorType: "human",
      decision: "approve",
      track: "scholarly",
      discipline: "tafsir",
      credentialActive: true,
    },
    {
      actorId: "editor-1",
      actorType: "human",
      decision: "approve",
      track: "editorial",
      credentialActive: true,
    },
  ],
};

describe("states", () => {
  it("contains every addendum state and keeps deprecated", () => {
    for (const s of [
      "draft",
      "imported",
      "unverified",
      "under_review",
      "reviewed",
      "approved",
      "published",
      "corrected",
      "archived",
      "deprecated",
    ])
      expect(EDITORIAL_STATES).toContain(s);
    expect(LEGACY_STATE_MAP.awaiting_verification).toBe("unverified");
  });

  it("defines transitions for every state and forbids shortcuts", () => {
    for (const s of EDITORIAL_STATES) expect(TRANSITIONS[s]).toBeDefined();
    expect(canTransition("draft", "published")).toBe(false);
    expect(canTransition("unverified", "approved")).toBe(false);
    expect(canTransition("approved", "published")).toBe(true);
    expect(TRANSITIONS.archived).toEqual([]);
  });
});

describe("requirements per content type", () => {
  it("covers each type from the addendum", () => {
    expect(CONTENT_TYPES).toEqual(
      expect.arrayContaining(["quran_text", "hadith", "tafsir", "fiqh", "fatwa", "historical"]),
    );
    expect(DEFAULT_REQUIREMENTS.hadith.requiredFields).toContain("grading_attribution");
    expect(DEFAULT_REQUIREMENTS.fiqh.requiredFields).toContain("disagreement");
    expect(DEFAULT_REQUIREMENTS.fatwa.requiredFields).toEqual(["issuer", "issued_date", "source", "scope"]);
    expect(DEFAULT_REQUIREMENTS.quran_text.requiredChecks).toContain("quran_text_integrity");
  });
});

describe("publish gate", () => {
  it("publishes a complete, independently approved, verified item", () => {
    const r = publishGate(base);
    expect(r).toMatchObject({ ok: true, blockers: [] });
    expect(r.note).toMatch(/do not establish religious authenticity/);
  });

  it("separation of duties: the author's own approval does not count", () => {
    const own = {
      ...base,
      decisions: [{ actorId: "author-1", actorType: "human" as const, decision: "approve" as const }],
    };
    const r = publishGate(own);
    expect(r.ok).toBe(false);
    expect(r.blockers.join()).toContain("editorial approval");
    expect(r.blockers.join()).toContain("scholarly approval");
    expect(r.warnings.join()).toContain("author's own approval");
  });

  it("keeps the owner, editorial and scholarly approvals apart", () => {
    const only = (d: (typeof base.decisions)[number]) => ({ ...base, decisions: [d] });
    const scholar = base.decisions[1]!;
    const editor = base.decisions[2]!;
    // One track alone is not enough.
    expect(publishGate(only(scholar)).blockers.join()).toMatch(/editorial approval/);
    expect(publishGate(only(editor)).blockers.join()).toMatch(/scholarly approval/);
    // An approval without a track (e.g. a plain "the owner agrees") counts for nothing.
    const untracked = publishGate({
      ...base,
      decisions: [{ actorId: "owner", actorType: "human", decision: "approve" }],
    });
    expect(untracked.ok).toBe(false);
    expect(untracked.warnings.join()).toMatch(/without a track/);
    // A scholar outside the required discipline does not count.
    expect(publishGate({ ...base, decisions: [{ ...scholar, discipline: "fiqh" }, editor] }).ok).toBe(false);
    // A revoked credential does not count.
    expect(publishGate({ ...base, decisions: [{ ...scholar, credentialActive: false }, editor] }).ok).toBe(
      false,
    );
    // One person in both tracks counts once.
    const same = publishGate({ ...base, decisions: [scholar, { ...editor, actorId: scholar.actorId }] });
    expect(same.blockers.join()).toMatch(/editorial approval/);
    expect(approversByTrack(base, DEFAULT_REQUIREMENTS.tafsir)).toEqual({
      editorial: ["editor-1"],
      scholarly: ["reviewer-1"],
    });
  });

  it("AI and automated checks can never approve", () => {
    expect(validateDecision({ actorId: "llm", actorType: "ai_assistant", decision: "approve" })).toMatch(
      /only be taken by a human/,
    );
    expect(
      validateDecision({
        actorId: "integrity-check",
        actorType: "automated_check",
        decision: "verify_source",
      }),
    ).not.toBeNull();
    expect(validateDecision({ actorId: "llm", actorType: "ai_assistant", decision: "submit" })).toBeNull();
    const r = publishGate({
      ...base,
      decisions: [{ actorId: "llm", actorType: "ai_assistant", decision: "approve" }],
    });
    expect(r.ok).toBe(false);
  });

  it("supports multiple required reviewers", () => {
    const req = { ...DEFAULT_REQUIREMENTS.tafsir, requiredScholarlyApprovals: 2 };
    expect(publishGate(base, req).ok).toBe(false);
    const two = {
      ...base,
      decisions: [
        ...base.decisions,
        {
          actorId: "reviewer-2",
          actorType: "human" as const,
          decision: "approve" as const,
          track: "scholarly" as const,
          discipline: "quran" as const,
          credentialActive: true,
        },
      ],
    };
    expect(publishGate(two, req).ok).toBe(true);
    expect(approversByTrack(two, req).scholarly).toEqual(["reviewer-1", "reviewer-2"]);
  });

  it("blocks missing fields, failed checks, non-authoritative primaries and unverified licences", () => {
    const r = publishGate({
      ...base,
      state: "reviewed",
      presentFields: ["author"],
      checks: { verse_reference: "failed" },
      references: [
        { role: "primary", sourceAuthority: "non_authoritative", licenseStatus: "pending" },
        { role: "secondary", sourceAuthority: "authoritative", licenseStatus: "verified" },
      ],
    });
    expect(r.ok).toBe(false);
    const text = r.blockers.join(" | ");
    expect(text).toContain('state must be "approved"');
    expect(text).toContain('missing required field "edition"');
    expect(text).toContain('check "verse_reference" failed');
    expect(text).toContain("authoritative source is required");
    expect(text).toContain("verified licence");
  });

  it("reports recommended fields as warnings only", () => {
    const hadith = approvalGate({
      ...base,
      type: "hadith",
      presentFields: ["collection", "reference", "grading_attribution"],
      checks: { hadith_reference: "passed" },
      decisions: base.decisions.map((d) =>
        d.track === "scholarly" ? { ...d, discipline: "hadith" as const } : d,
      ),
    });
    expect(hadith.ok).toBe(true);
    expect(hadith.warnings.join()).toContain("narrator_information");
  });
});

describe("version diff", () => {
  it("shows inserted and deleted lines", () => {
    const ops = diffLines("a\nb\nc", "a\nB\nc\nd");
    expect(ops).toEqual([
      { op: "equal", text: "a" },
      { op: "delete", text: "b" },
      { op: "insert", text: "B" },
      { op: "equal", text: "c" },
      { op: "insert", text: "d" },
    ]);
    expect(hasChanges(diffLines("x", "x"))).toBe(false);
  });
});

describe("hash chain", () => {
  it("detects an edited, removed or reordered row", async () => {
    const { chainHash, verifyChain } = await import("../src");
    const rows: { id: number; prevHash: string | null; rowHash: string; content: unknown[] }[] = [];
    let prev: string | null = null;
    for (let i = 1; i <= 4; i++) {
      const content = [i, "approve", `actor-${i}`];
      const rowHash = await chainHash("t", prev, content);
      rows.push({ id: i, prevHash: prev, rowHash, content });
      prev = rowHash;
    }
    expect((await verifyChain("t", rows)).ok).toBe(true);
    const edited = rows.map((r) => (r.id === 2 ? { ...r, content: [2, "approve", "someone-else"] } : r));
    expect((await verifyChain("t", edited)).problems.join()).toMatch(/#2: content does not match/);
    expect(
      (
        await verifyChain(
          "t",
          rows.filter((r) => r.id !== 3),
        )
      ).problems.join(),
    ).toMatch(/#4: prev_hash/);
  });
});
