/**
 * The shopper's saved vehicle ("garage") — one vehicle, persisted in a cookie
 * so the YMM choice survives navigation and return visits. Pure (de)serialize
 * helpers work on both the server (parse a cookie string) and the client
 * (document.cookie), so no `next/headers` import leaks into the client bundle.
 */
import type { SavedVehicle, Make } from "@/lib/vehicles";
import { MAKES } from "@/lib/constants";

export const GARAGE_COOKIE = "amp_vehicle";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 180; // 180-day rolling

export function serializeVehicle(v: SavedVehicle): string {
  return encodeURIComponent(JSON.stringify({ y: v.year, m: v.make, mo: v.model }));
}

/** Tolerant parse — returns null on anything malformed or unknown. */
export function parseVehicle(raw: string | undefined | null): SavedVehicle | null {
  if (!raw) return null;
  try {
    const obj = JSON.parse(decodeURIComponent(raw)) as {
      y?: unknown;
      m?: unknown;
      mo?: unknown;
    };
    const year = Number(obj.y);
    const make = String(obj.m);
    const model = String(obj.mo);
    if (!Number.isFinite(year) || year < 1900) return null;
    if (!(MAKES as readonly string[]).includes(make)) return null;
    if (!model) return null;
    return { year, make: make as Make, model };
  } catch {
    return null;
  }
}

/* ---- client-side access (guarded; no-ops on the server) ---- */

export function getVehicleClient(): SavedVehicle | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${GARAGE_COOKIE}=`));
  return parseVehicle(match?.split("=").slice(1).join("="));
}

export function setVehicleClient(v: SavedVehicle): void {
  if (typeof document === "undefined") return;
  document.cookie = `${GARAGE_COOKIE}=${serializeVehicle(v)}; path=/; max-age=${MAX_AGE_SECONDS}; samesite=lax`;
}

export function clearVehicleClient(): void {
  if (typeof document === "undefined") return;
  document.cookie = `${GARAGE_COOKIE}=; path=/; max-age=0; samesite=lax`;
}
