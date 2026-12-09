/**
 * Qibla direction: great-circle bearing from the visitor's position to the Kaaba. The rose turns
 * with the device compass where the browser provides one (iOS asks for permission first).
 */
const KAABA = { lat: 21.422487, lng: 39.826206 };
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

export function qiblaBearing(lat: number, lng: number): number {
  const p1 = rad(lat);
  const p2 = rad(KAABA.lat);
  const dl = rad(KAABA.lng - lng);
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

type OrientationWithCompass = DeviceOrientationEvent & { webkitCompassHeading?: number };
type OrientationCtor = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> };

function init() {
  const box = document.querySelector<HTMLElement>("[data-qibla]");
  if (!box) return;
  const L = JSON.parse(box.dataset.l ?? "{}") as Record<string, string>;
  const needle = box.querySelector<HTMLElement>("[data-needle]")!;
  const rose = box.querySelector<HTMLElement>("[data-rose]")!;
  const out = box.querySelector<HTMLElement>("[data-bearing]")!;
  const onOrientation = (e: Event) => {
    const o = e as OrientationWithCompass;
    const heading =
      typeof o.webkitCompassHeading === "number"
        ? o.webkitCompassHeading
        : o.absolute && typeof o.alpha === "number"
          ? (360 - o.alpha) % 360
          : null;
    if (heading !== null) rose.style.transform = `rotate(${-heading}deg)`;
  };
  box.querySelector<HTMLButtonElement>("[data-locate]")!.onclick = async () => {
    // iOS: the permission request must come straight from the tap.
    const ctor = (globalThis as { DeviceOrientationEvent?: OrientationCtor }).DeviceOrientationEvent;
    if (ctor?.requestPermission) {
      try {
        if ((await ctor.requestPermission()) === "granted")
          window.addEventListener("deviceorientation", onOrientation);
      } catch {
        // compass not allowed: the bearing still shows
      }
    } else {
      window.addEventListener("deviceorientationabsolute", onOrientation);
      window.addEventListener("deviceorientation", onOrientation);
    }
    if (!navigator.geolocation) {
      out.textContent = L.unsupported ?? "";
      return;
    }
    out.textContent = L.locating ?? "";
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const b = qiblaBearing(p.coords.latitude, p.coords.longitude);
        needle.style.transform = `rotate(${b}deg)`;
        out.textContent = `${L.bearing}: ${b.toFixed(1)}°`;
      },
      () => (out.textContent = L.denied ?? ""),
      { enableHighAccuracy: true, timeout: 15_000 },
    );
  };
}

document.addEventListener("astro:page-load", init);
