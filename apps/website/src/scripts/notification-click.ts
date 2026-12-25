/**
 * A notification was pressed while the site is open: the service worker (public/sw.js) asks the open page to go
 * to the address itself, so that what is playing plays on.
 */
import { navigate } from "astro:transitions/client";

navigator.serviceWorker?.addEventListener("message", (e: MessageEvent<{ kunuzOpen?: unknown }>) => {
  const to = e.data?.kunuzOpen;
  if (typeof to !== "string" || !/^\/[a-z]{2}(\/|$|\?)/.test(to)) return;
  e.ports[0]?.postMessage(true);
  void navigate(to);
});
