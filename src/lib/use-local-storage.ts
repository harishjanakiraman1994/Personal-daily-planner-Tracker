"use client";
import { useSyncExternalStore } from "react";

/** Tiny client store over localStorage + <html class="dark">, hydration-safe (server snapshot = null). */
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

export function setLocal(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
  notify();
}

export function useLocalStorage(key: string): string | null {
  return useSyncExternalStore(
    subscribe,
    () => {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    () => null,
  );
}

export function readJSON<T>(raw: string | null, fallback: T): T {
  try {
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

export function setDarkClass(dark: boolean) {
  document.documentElement.classList.toggle("dark", dark);
  setLocal("theme", dark ? "dark" : "light");
}

export function useIsDark(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => document.documentElement.classList.contains("dark"),
    () => false,
  );
}
