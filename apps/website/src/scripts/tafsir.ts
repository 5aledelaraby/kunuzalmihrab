/**
 * "Tafsir" under each ayah: Al-Muyassar (King Fahd Complex), loaded once per surah from the
 * AlQuran Cloud API and shown below the ayah. Inserted as text only.
 */
const surahs = new Map<number, Promise<string[]>>();

function tafsirOf(surah: number): Promise<string[]> {
  let p = surahs.get(surah);
  if (!p) {
    p = fetch(`https://api.alquran.cloud/v1/surah/${surah}/ar.muyassar`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`alquran.cloud ${r.status}`))))
      .then((b: { data: { ayahs: { numberInSurah: number; text: string }[] } }) => {
        const out: string[] = [];
        for (const a of b.data.ayahs) out[a.numberInSurah] = a.text;
        return out;
      });
    p.catch(() => surahs.delete(surah));
    surahs.set(surah, p);
  }
  return p;
}

document.addEventListener("click", (e) => {
  const btn = (e.target as Element | null)?.closest<HTMLButtonElement>("[data-tafsir]");
  if (!btn) return;
  const [s, a] = (btn.dataset.tafsir ?? "").split(":").map(Number);
  const ayah = btn.closest<HTMLElement>(".ayah");
  if (!s || !a || !ayah) return;
  const open = ayah.querySelector<HTMLElement>(".tafsir");
  if (open) {
    open.remove();
    btn.setAttribute("aria-expanded", "false");
    return;
  }
  const box = document.createElement("div");
  box.className = "tafsir";
  box.lang = "ar";
  box.dir = "rtl";
  const title = document.createElement("p");
  title.className = "tafsir-title";
  title.textContent = "التفسير الميسّر";
  const body = document.createElement("p");
  body.textContent = "…";
  box.append(title, body);
  ayah.append(box);
  btn.setAttribute("aria-expanded", "true");
  tafsirOf(s)
    .then((list) => (body.textContent = list[a] ?? "—"))
    .catch((err: unknown) => {
      console.warn("[kunuz-al-mihrab] tafsir unavailable", err);
      body.textContent =
        document.documentElement.lang === "ar" ? "تعذّر تحميل التفسير الآن." : "Tafsir could not be loaded.";
    });
});

export {};
