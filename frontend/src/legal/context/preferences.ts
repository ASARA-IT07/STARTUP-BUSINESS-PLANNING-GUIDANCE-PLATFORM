"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";
import {
  applyPreferences,
  DEFAULT_PREFERENCES,
  LEGAL_ROOT_ID,
  parsePreferences,
  PREFERENCES_KEY,
  type Preferences,
} from "@/legal/lib/preferences";

const listeners = new Set<() => void>();
// Used while the browser blocks storage, so a choice still lasts for the visit.
let memory: string | null = null;
let last: { raw: string | null; value: Preferences } | null = null;

function read(): Preferences {
  let raw = memory;
  try {
    raw = window.localStorage.getItem(PREFERENCES_KEY) ?? memory;
  } catch {}
  // The same object until something changes, as React expects.
  if (!last || last.raw !== raw) last = { raw, value: parsePreferences(raw) };
  return last.value;
}

const darkDevice = () => window.matchMedia("(prefers-color-scheme: dark)");

function apply() {
  const root = document.getElementById(LEGAL_ROOT_ID);
  if (root) applyPreferences(read(), root, darkDevice().matches);
}

function save(next: Preferences) {
  memory = JSON.stringify(next);
  try {
    window.localStorage.setItem(PREFERENCES_KEY, memory);
  } catch {}
  apply();
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function usePreferences() {
  const preferences = useSyncExternalStore(
    subscribe,
    read,
    () => DEFAULT_PREFERENCES,
  );
  const change = (changed: Partial<Preferences>) =>
    save({ ...read(), ...changed });
  return [preferences, change] as const;
}

// Keeps the page in step when the device changes to dark or light, or the choice
// is changed in another tab.
export function useFollowPreferences() {
  // Before the paint, for someone who arrives from another module's page.
  useLayoutEffect(() => {
    const device = darkDevice();
    device.addEventListener("change", apply);
    const stop = subscribe(apply);
    apply();
    return () => {
      device.removeEventListener("change", apply);
      stop();
    };
  }, []);
}
