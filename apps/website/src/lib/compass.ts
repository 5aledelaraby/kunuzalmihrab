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
 * Whether the page may start the compass on its own right now: always where there is no gate,
 * otherwise only when this browser said yes before and will say it again without a tap.
 */
export async function autoStartAllowed(): Promise<boolean> {
  if (!needsGesture()) {
    write(KEYS.compass, true);
    return true;
  }
  if (!remembered()) return false;
  return ask();
}
