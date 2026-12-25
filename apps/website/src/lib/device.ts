/**
 * Which device the page is on: the one place that knows an iPhone from a computer.
 *
 * The browser's name alone is not enough. With the desktop site asked for, an iPhone or iPad says it
 * is a Mac («Macintosh»), and only its touch screen gives it away: no Mac has one. Chrome there also
 * says «Version/11.1.1», a number that is always the same and is not the system's.
 */
const agent = () => (typeof navigator === "undefined" ? "" : navigator.userAgent);

/** iPhone and iPad, whatever the browser's name: they all run on Safari's engine. */
export const appleTouch = () =>
  /iPhone|iPad|iPod/.test(agent()) || (/Macintosh/.test(agent()) && navigator.maxTouchPoints > 1);

/** Browsers on iPhone and iPad other than Safari: the version they give for it is not to be trusted. */
const OTHERS = /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|DuckDuckGo|Ddg\//;

/** The version of iOS or iPadOS, as Safari says it; null on another device or when it isn't known. */
export function iosVersion(): number | null {
  const v = Number(/Version\/(\d+)/.exec(agent())?.[1]);
  return appleTouch() && v && !OTHERS.test(agent()) ? v : null;
}
