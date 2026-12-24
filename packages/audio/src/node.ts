import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import {
  NamedSchema,
  ReciterSchema,
  RecitersManifestSchema,
  type Reciter,
  type RecitersManifest,
  type Riwayah,
} from "./dataset";

export const DEFAULT_RECITERS_DIR = resolve(
  fileURLToPath(new URL(".", import.meta.url)),
  "../../../data/reciters",
);

export interface RecitersDataset {
  manifest: RecitersManifest;
  reciters: Reciter[];
  riwayat: Riwayah[];
  moshafTypes: Riwayah[];
}

/** Load and validate the reciter dataset; throws on schema or checksum failure. */
export function loadRecitersDataset(dir: string = DEFAULT_RECITERS_DIR): RecitersDataset {
  const read = (name: string) => readFileSync(join(dir, name));
  const manifest = RecitersManifestSchema.parse(JSON.parse(read("manifest.json").toString("utf8")));
  // A file the manifest does not list has no checksum, so a change in it would pass unseen.
  const listed = new Set(manifest.files.map((f) => f.path));
  for (const file of ["reciters.json", "riwayat.json", "moshaf-types.json"])
    if (!listed.has(file)) throw new Error(`The manifest has no checksum for ${file}`);
  for (const f of manifest.files) {
    const actual = createHash("sha256").update(read(f.path)).digest("hex");
    if (actual !== f.sha256) throw new Error(`Checksum mismatch for ${f.path}`);
  }
  return {
    manifest,
    reciters: z.array(ReciterSchema).parse(JSON.parse(read("reciters.json").toString("utf8"))),
    riwayat: z.array(NamedSchema).parse(JSON.parse(read("riwayat.json").toString("utf8"))),
    moshafTypes: z.array(NamedSchema).parse(JSON.parse(read("moshaf-types.json").toString("utf8"))),
  };
}
