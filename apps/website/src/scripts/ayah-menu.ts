/**
 * The «⋯» menu under each ayah is built when it is opened, from one template on the page
 * (components/AyahList.astro): long surahs then carry one menu instead of hundreds.
 */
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
      __PAGE__: art.dataset.page ?? "",
      __JUZ__: art.dataset.juz ?? "",
      __PAGEN__: n(art.dataset.page),
      __JUZN__: n(art.dataset.juz),
      __REF__: (art.dataset.ref ?? "").replace(/[<>"&]/g, ""),
    };
    // The template is the site's own markup; the values are numbers from the page.
    menu.innerHTML = tpl.innerHTML
      .replace(/__[A-Z]+__/g, (m) => values[m] ?? m)
      .replace(/ data-to="/g, ' href="');
  },
  true,
);

/** A choice in the menu closes it (after its own action has run). */
document.addEventListener("click", (e) => {
  const item = (e.target as Element | null)?.closest<HTMLElement>("details.ab-more .ab-menu :is(button, a)");
  const d = item?.closest<HTMLDetailsElement>("details.ab-more");
  if (d) window.setTimeout(() => d.removeAttribute("open"));
});
