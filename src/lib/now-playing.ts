"use client";

import { useSyncExternalStore } from "react";

// The guided meditation that keeps playing while you look around the app (shown as the
// mini-player above the tabs), by slug. Not saved: a reload ends the session, as before.
let current: string | null = null;
const listeners = new Set<() => void>();

export function setNowPlaying(slug: string | null) {
  if (slug === current) return;
  current = slug;
  listeners.forEach((l) => l());
}

export function useNowPlaying() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => current,
    () => null,
  );
}
