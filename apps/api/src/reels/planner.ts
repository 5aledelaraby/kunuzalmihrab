/**
 * Creative selection. Deterministic, explainable, and based only on verifiable inputs:
 * owner-approved theme tags, clip length, and what was used recently. It never interprets a verse.
 */
export interface TemplateInfo {
  id: string;
  /** theme tags this template suits; empty for neutral templates */
  tags: string[];
  palettes: string[];
  /** preferred clip length range in seconds */
  minSec?: number;
  maxSec?: number;
}

export interface HistoryItem {
  template: string;
  palette: string;
  asset?: string;
  day: string; // YYYY-MM-DD
}

export interface Choice {
  template: string;
  palette: string;
  score: number;
  reasons: string[];
}

export interface ChooseInput {
  templates: TemplateInfo[];
  /** Owner-approved tags for this passage (may be empty). */
  passageTags: string[];
  durationSec: number;
  /** Most recent first. */
  history: HistoryItem[];
  seed: string;
  /** Extra points per template, for example a Friday or occasion rule. */
  bonus?: Record<string, number>;
}

/** Small stable hash so ties break the same way every time for a seed. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

export function chooseTemplate(input: ChooseInput): Choice {
  const recent = input.history.slice(0, 6);
  const best: { choice: Choice; tie: number }[] = [];
  for (const t of input.templates) {
    const reasons: string[] = [];
    let score = 0;
    const overlap = t.tags.filter((x) => input.passageTags.includes(x)).length;
    if (overlap > 0) {
      score += 3 * overlap;
      reasons.push(`+${3 * overlap} matches owner-approved tags`);
    } else if (t.tags.length === 0) {
      score += 1;
      reasons.push("+1 neutral template");
    }
    const short = t.minSec !== undefined && input.durationSec < t.minSec;
    const long = t.maxSec !== undefined && input.durationSec > t.maxSec;
    if (short || long) {
      score -= 2;
      reasons.push("-2 clip length outside the template's range");
    } else if (t.minSec !== undefined || t.maxSec !== undefined) {
      score += 1;
      reasons.push("+1 suits the clip length");
    }
    if (input.history[0]?.template === t.id) {
      score -= 5;
      reasons.push("-5 same template as the last video");
    }
    const uses = recent.filter((h) => h.template === t.id).length;
    if (uses > 1) {
      score -= 2 * (uses - 1);
      reasons.push(`-${2 * (uses - 1)} used ${uses} times in the last 6`);
    }
    const b = input.bonus?.[t.id] ?? 0;
    if (b !== 0) {
      score += b;
      reasons.push(`${b > 0 ? "+" : ""}${b} occasion rule`);
    }
    const lastPalettes = input.history.slice(0, 3).map((h) => h.palette);
    const freePalettes = t.palettes.filter((p) => !lastPalettes.includes(p));
    const palettePool = freePalettes.length > 0 ? freePalettes : t.palettes;
    const palette =
      palettePool[Math.floor(hash(`${input.seed}:${t.id}:palette`) * palettePool.length)] ?? "default";
    if (freePalettes.length === 0 && t.palettes.length > 0) {
      score -= 3;
      reasons.push("-3 every palette was used in the last 3 videos");
    }
    best.push({ choice: { template: t.id, palette, score, reasons }, tie: hash(`${input.seed}:${t.id}`) });
  }
  best.sort((a, b) => b.choice.score - a.choice.score || b.tie - a.tie);
  const top = best[0];
  if (!top) throw new Error("no templates available");
  return top.choice;
}

/** Share of each template and palette in the history, for the weekly diversity report. */
export function diversityReport(history: HistoryItem[]): {
  templates: Record<string, number>;
  palettes: Record<string, number>;
} {
  const share = (xs: string[]) => {
    const out: Record<string, number> = {};
    for (const x of xs) out[x] = (out[x] ?? 0) + 1;
    for (const k of Object.keys(out))
      out[k] = Math.round(((out[k] ?? 0) / Math.max(1, xs.length)) * 100) / 100;
    return out;
  };
  return { templates: share(history.map((h) => h.template)), palettes: share(history.map((h) => h.palette)) };
}

/** A background asset must not repeat within `days` days. */
export function assetAvailable(assetId: string, history: HistoryItem[], today: string, days = 14): boolean {
  const limit = new Date(today).getTime() - days * 86_400_000;
  return !history.some((h) => h.asset === assetId && new Date(h.day).getTime() > limit);
}
