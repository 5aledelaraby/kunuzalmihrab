/**
 * The «⋯» menu under each ayah is built when it is opened, from one template on the page
 * (components/AyahList.astro): long surahs then carry one menu instead of hundreds.
 */
import { fullLocale } from "../lib/ayah-link";

document.addEventListener(
  "toggle",
  (e) => {
    const d = e.target as HTMLElement;
    if (!(d instanceof HTMLDetailsElement) || !d.open || !d.matches("details.ab-more")) return;
    const menu = d.querySelector<HTMLElement>(".ab-menu");
    const art = d.closest<HTMLElement>("[data-verse]");
    const tpl = document.getElementById("ab-menu-tpl");
    if (!menu || !art || !(tpl instanceof HTMLTemplateElement) || menu.childElementCount) return;
    const [s = "", a = ""] = (art.dataset.verse ?? "").split(":");
    const lang = document.documentElement.lang || "ar";
    const n = (v?: string) => Number(v ?? 0).toLocaleString(lang === "ar" ? "ar-EG" : lang);
    const values: Record<string, string> = {
      __S__: s,
      __A__: a,
      __KEY__: `${s}:${a}`,
      __PAGEN__: n(art.dataset.page),
      __JUZN__: n(art.dataset.juz),
      __REF__: (art.dataset.ref ?? "").replace(/[<>"&]/g, ""),
    };
    /** The addresses of the menu's links, by the name each carries in the template (data-to). */
    const places: Record<string, string> = {
      media: `/${lang}/media?s=${Number(s)}&a=${Number(a)}`,
      page: `/${fullLocale(lang)}/quran/page/${Number(art.dataset.page)}#v${Number(s)}-${Number(a)}`,
      juz: `/${lang}/quran/juz/${Number(art.dataset.juz)}`,
    };
    // The template is the site's own markup; the values are numbers from the page.
    menu.innerHTML = tpl.innerHTML.replace(/__[A-Z]+__/g, (m) => values[m] ?? m);
    for (const link of menu.querySelectorAll<HTMLAnchorElement>("a[data-to]")) {
      const place = places[link.dataset.to ?? ""];
      if (place) link.href = place;
      link.removeAttribute("data-to");
    }
  },
  true,
);

/** Low on the screen the player and the tab bar would cover the menu: it opens upwards there, and
 * where there is no room above either, the page moves up until the whole menu shows. */
document.addEventListener(
  "toggle",
  (e) => {
    const d = e.target as HTMLElement;
    if (!(d instanceof HTMLDetailsElement) || !d.matches("details.ab-more")) return;
    const menu = d.querySelector<HTMLElement>(".ab-menu");
    menu?.classList.remove("is-up");
    if (!menu || !d.open) return;
    // The other scripts add their own items to the menu on the same event.
    requestAnimationFrame(() => {
      const edge = (selector: string) => document.querySelector(selector)?.getBoundingClientRect();
      const bars = [edge(".tabbar"), edge(".player")].filter((r) => r?.height);
      const floor = Math.min(window.innerHeight, ...bars.map((r) => r!.top)) - 8;
      const box = menu.getBoundingClientRect();
      if (box.bottom <= floor) return;
      const ceiling = Math.max(0, edge("[data-reader-bar]")?.bottom ?? 0) + 8;
      if (d.getBoundingClientRect().top - box.height - 4 >= ceiling) menu.classList.add("is-up");
      else window.scrollBy({ top: box.bottom - floor });
    });
  },
  true,
);

/** A choice in the menu closes it (after its own action has run). */
document.addEventListener("click", (e) => {
  const item = (e.target as Element | null)?.closest<HTMLElement>("details.ab-more .ab-menu :is(button, a)");
  const d = item?.closest<HTMLDetailsElement>("details.ab-more");
  if (d) window.setTimeout(() => d.removeAttribute("open"));
});

/** Escape closes the menu and goes back to its «⋯» button. */
document.addEventListener("keydown", (e) => {
  const d = e.key === "Escape" && document.querySelector<HTMLDetailsElement>("details.ab-more[open]");
  if (!d) return;
  d.open = false;
  d.querySelector<HTMLElement>("summary")?.focus();
});
