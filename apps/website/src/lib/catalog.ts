/** Client-side access to the static audio catalogue (/data/catalog.json). */
export interface CatalogSurah {
  n: number;
  ar: string;
  en: string;
}
export interface CatalogRecitation {
  id: number;
  reciterId: number;
  reciterAr: string;
  reciterEn: string | null;
  nameAr: string;
  nameEn: string | null;
  riwayahAr: string | null;
  riwayahEn: string | null;
  server: string;
  surahs: number[];
}
export interface Catalog {
  surahs: CatalogSurah[];
  recitations: CatalogRecitation[];
}

let pending: Promise<Catalog> | null = null;

export function loadCatalog(url = "/data/catalog.json"): Promise<Catalog> {
  if (!pending) {
    pending = fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`catalogue request failed: HTTP ${r.status}`);
        return r.json() as Promise<Catalog>;
      })
      .catch((err: unknown) => {
        pending = null; // allow a later retry
        throw err;
      });
  }
  return pending;
}
