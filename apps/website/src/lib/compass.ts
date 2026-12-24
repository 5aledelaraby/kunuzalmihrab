/**
 * The compass permission, in one place. Browsers disagree about it:
 *
 * - Android Chrome, and most browsers, hand over `deviceorientationabsolute` with no question at
 *   all, so the dial can start on its own as soon as the page opens.
 * - iOS Safari (and anything else that exposes `DeviceOrientationEvent.requestPermission`) refuses
 *   to grant it outside a tap. That is the browser's rule, not the site's, and no page can ask
 *   without one.
 *
 * The yes is remembered, so a visitor who allowed it before is not asked again where the browser
 * lets the page ask quietly.
 */
import { KEYS, read, write } from "./storage";

type Permissionish = { requestPermission?: () => Promise<string> };

function api(): Permissionish | undefined {
  return (globalThis as unknown as { DeviceOrientationEvent?: Permissionish }).DeviceOrientationEvent;
}

/** True when this browser gates the compass behind a tap. */
export function needsGesture(): boolean {
  return typeof api()?.requestPermission === "function";
}

/** True when this browser let the visitor in on an earlier visit. */
export function remembered(): boolean {
  return read<boolean>(KEYS.compass, false) === true;
}

/** Ask the browser. Resolves true only when it actually said yes. */
export async function ask(): Promise<boolean> {
  const D = api();
  if (typeof D?.requestPermission !== "function") {
    write(KEYS.compass, true);
    return true;
  }
  try {
    const state = await D.requestPermission();
    if (state === "granted") {
      write(KEYS.compass, true);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Whether the page may start the compass on its own right now.
 *
 * Asking is the test: Chrome answers "granted" straight away with no prompt and no gesture, even
 * where it exposes the permission API, so the dial starts on its own and no button is needed. iOS
 * Safari answers with an error outside a tap, which is the one case where the button has to stay.
 */
export async function autoStartAllowed(): Promise<boolean> {
  // A browser that neither grants nor refuses outside a tap would otherwise leave the page waiting
  // with neither a dial nor a button, so a slow answer counts as a no.
  return Promise.race([
    ask().catch(() => false),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 1200)),
  ]);
}

/**
 * For screen readers: which way to turn, said at most once every few seconds. The visible text
 * changes with every movement of the phone, too fast to be read out.
 */
export function announcer(el: HTMLElement, gap = 3000): (text: string) => void {
  let last = 0;
  let timer = 0;
  let next = "";
  return (text) => {
    next = text;
    if (timer) return;
    timer = window.setTimeout(
      () => {
        timer = 0;
        last = Date.now();
        if (el.textContent !== next) el.textContent = next;
      },
      Math.max(0, gap - (Date.now() - last)),
    );
  };
}
