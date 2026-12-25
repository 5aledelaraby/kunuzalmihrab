/**
 * On a computer, the page behind a link is asked for while the mouse rests on it, so it opens at once when
 * pressed. Phones are left out: a finger that touches a link is usually scrolling, and visitors pay for their
 * data. Only the Arabic and English pages, which are plain files: some addresses in the other languages run the
 * site's worker, whose daily requests are limited.
 */
import { prefetch } from "astro:prefetch";

const REST = 80;
const PLAIN_PAGE = /^\/(ar|en)(\/|$)/;
const mouse = matchMedia("(hover: hover) and (pointer: fine)");
let timer = 0;

document.addEventListener("mouseover", (e) => {
  clearTimeout(timer);
  if (!mouse.matches) return;
  const link = (e.target as Element | null)?.closest<HTMLAnchorElement>("a[href]");
  if (!link || link.origin !== location.origin || link.target || link.hasAttribute("download")) return;
  if (link.pathname === location.pathname || !PLAIN_PAGE.test(link.pathname)) return;
  timer = window.setTimeout(() => prefetch(link.pathname), REST);
});
