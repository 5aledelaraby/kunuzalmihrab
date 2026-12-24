import { Coordinates, Qibla } from "adhan";

/** The Kaaba (the same coordinates the qibla and prayer pages use in the browser). */
const KAABA = { lat: 21.4225, lon: 39.8262 };

/** The qibla in degrees clockwise from true north. */
export const qiblaAngle = (lat: number, lon: number): number => Qibla(new Coordinates(lat, lon));

/** The shortest distance to Makkah over the earth, in km. */
export function distanceToMakkah(lat: number, lon: number): number {
  return distanceKm(lat, lon, KAABA.lat, KAABA.lon);
}

export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
}
