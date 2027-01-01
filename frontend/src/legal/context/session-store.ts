"use client";

import { useSyncExternalStore } from "react";
import { TEST_VALUES } from "@/legal/config/features";

// A small per-tab setting that survives page reloads. Used for the assistant button, and by the tests.
export function createSessionStore(key: string, fallback: string) {
  const listeners = new Set<() => void>();
  let memory: string | null = null;

  // "legal.dev.*" keys are test settings; a normal production build ignores them.
  const readable = !key.startsWith("legal.dev.") || TEST_VALUES;

  const read = () => {
    if (!readable) return memory ?? fallback;
    try {
      return window.sessionStorage.getItem(key) ?? memory ?? fallback;
    } catch {
      return memory ?? fallback;
    }
  };

  const write = (value: string) => {
    memory = value;
    try {
      window.sessionStorage.setItem(key, value);
    } catch {
      // Storage can be blocked; the in-memory value still works.
    }
    listeners.forEach((listener) => listener());
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  return function useStored() {
    const value = useSyncExternalStore(subscribe, read, () => fallback);
    return [value, write] as const;
  };
}
