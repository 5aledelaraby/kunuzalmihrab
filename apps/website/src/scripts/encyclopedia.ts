/** The encyclopedia's front page and its surah list: showing only the topics that match what is typed. */
import { fold } from "../lib/books/words";

const easy = (s: string) =>
  fold(s.toLowerCase())
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

function start() {
  const input = document.querySelector<HTMLInputElement>("[data-en-find]");
  const root = input?.closest<HTMLElement>("[data-encyclopedia]");
  if (!input || !root) return;
  const topics = [...root.querySelectorAll<HTMLElement>("[data-en-topic]")].map((el) => ({
    el,
    text: ` ${easy(el.dataset.enTopic ?? "")}`,
  }));
  const sections = [...root.querySelectorAll<HTMLElement>("[data-en-section]")];
  const none = root.querySelector<HTMLElement>("[data-en-none]");
  const show = () => {
    const words = easy(input.value).split(" ").filter(Boolean);
    let n = 0;
    for (const t of topics) {
      const hit = words.every(
        (w) => t.text.includes(` ${w}`) || t.text.includes(` ال${w}`) || t.text.includes(` و${w}`),
      );
      t.el.hidden = !hit;
      if (hit) n++;
    }
    for (const s of sections) s.hidden = !s.querySelector("[data-en-topic]:not([hidden])");
    root.querySelectorAll<HTMLElement>("[data-en-rest]").forEach((e) => (e.hidden = words.length > 0));
    if (none) none.hidden = n > 0;
  };
  input.addEventListener("input", show);
  // Enter opens the topic when only one is left; otherwise it searches the books.
  input.form?.addEventListener("submit", (e) => {
    const left = topics.filter((t) => !t.el.hidden);
    const link = left.length === 1 ? left[0]?.el.querySelector("a") : null;
    if (input.value.trim() && !link) return;
    e.preventDefault();
    link?.click();
  });
  // The site's search page sends its words here.
  input.value ||= new URLSearchParams(location.search).get("q") ?? "";
  if (input.value) show();
}

document.addEventListener("astro:page-load", start);
