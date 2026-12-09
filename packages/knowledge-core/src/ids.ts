import { ENTITY_KINDS, isEntityKind, type EntityKind } from "./kinds";

/** Stable entity id: "<kind>:<key>", e.g. "ayah:2:255", "surah:2", "reciter:mp3quran-123". */
export type EntityId = `${EntityKind}:${string}`;

export type IdResult =
  { ok: true; kind: EntityKind; key: string; id: EntityId } | { ok: false; error: string };

export function parseEntityId(id: string): IdResult {
  const i = id.indexOf(":");
  if (i <= 0) return { ok: false, error: `"${id}" is not "<kind>:<key>"` };
  const kind = id.slice(0, i);
  const key = id.slice(i + 1);
  if (!isEntityKind(kind)) return { ok: false, error: `unknown entity kind "${kind}"` };
  if (!ENTITY_KINDS[kind].key.test(key))
    return { ok: false, error: `invalid key "${key}" for kind "${kind}"` };
  return { ok: true, kind, key, id: id as EntityId };
}

export function entityId(kind: EntityKind, key: string | number): EntityId {
  const id = `${kind}:${key}`;
  const r = parseEntityId(id);
  if (!r.ok) throw new Error(r.error);
  return r.id;
}

export const kindOf = (id: string): EntityKind | null => {
  const r = parseEntityId(id);
  return r.ok ? r.kind : null;
};

/** Convenience constructors for kinds with data in this repository. */
export const ids = {
  surah: (n: number) => entityId("surah", n),
  ayah: (surah: number, ayah: number) => entityId("ayah", `${surah}:${ayah}`),
  quranEdition: (edition: string, version: number) => entityId("quran-edition", `${edition}@${version}`),
  reciter: (provider: string, id: number) => entityId("reciter", `${provider}-${id}`),
  recitation: (provider: string, id: number) => entityId("recitation", `${provider}-${id}`),
  riwayah: (provider: string, id: number) => entityId("riwayah", `${provider}-${id}`),
};
