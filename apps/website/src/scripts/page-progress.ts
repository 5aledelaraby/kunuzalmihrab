/**
 * Pages change without a full load, so the browser shows nothing while the next one is on its way. When it takes
 * longer than a blink, a thin line grows along the top of the screen (styles/polish.css) to say that the press
 * was heard.
 */
const BLINK = 180;
const root = document.documentElement;
let timer = 0;

function arrived() {
  clearTimeout(timer);
  root.classList.remove("is-going");
}
document.addEventListener("astro:before-preparation", () => {
  clearTimeout(timer);
  timer = window.setTimeout(() => root.classList.add("is-going"), BLINK);
});
document.addEventListener("astro:after-swap", arrived);
document.addEventListener("astro:page-load", arrived);
// Back from another site: the page comes back as it was left, line included.
addEventListener("pageshow", arrived);
