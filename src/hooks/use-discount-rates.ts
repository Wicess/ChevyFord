"use client";

import { useEffect, useState } from "react";
import { DEFAULT_PWA_REWARD, PWA_APP_DISCOUNT_CODE, type PwaReward } from "@/lib/pwa-reward";

type DiscountRates = PwaReward & { code: string; loaded: boolean };

// Module-level cache so every prompt shares one fetch per page load.
let cached: (PwaReward & { code: string }) | null = null;
let inflight: Promise<(PwaReward & { code: string }) | null> | null = null;

async function load(): Promise<(PwaReward & { code: string }) | null> {
  if (cached) return cached;
  if (!inflight) {
    inflight = fetch("/api/pwa/reward")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j && typeof j.pct === "number") {
          cached = { enabled: Boolean(j.enabled), pct: j.pct, code: String(j.code ?? PWA_APP_DISCOUNT_CODE) };
        }
        return cached;
      })
      .catch(() => null)
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

/**
 * Live app-install reward config for the client prompts. Optimistic: starts at
 * the default (so copy shows immediately), then resolves to the admin value.
 * Mirrors WHAM's useDiscountRates.
 */
export function useDiscountRates(): DiscountRates {
  const [state, setState] = useState<PwaReward & { code: string }>(
    cached ?? { ...DEFAULT_PWA_REWARD, code: PWA_APP_DISCOUNT_CODE },
  );
  const [loaded, setLoaded] = useState<boolean>(Boolean(cached));

  useEffect(() => {
    let alive = true;
    void load().then((v) => {
      if (alive && v) {
        setState(v);
        setLoaded(true);
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  return { ...state, loaded };
}
