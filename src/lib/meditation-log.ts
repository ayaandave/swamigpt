"use client";

import { markPractice } from "./practice";
import { saveToHealth } from "./health";
import { createLocalStore } from "./store";

// Finished meditation sessions. Kept on this device and, when signed in, added to the account's
// totals (lib/account-sync). `pending` is what this device hasn't sent to the account yet; the
// account only ever adds, so two phones never overwrite each other.
type Log = { sessions: number; minutes: number; pendingSessions?: number; pendingMinutes?: number };
export type Pending = { sessions: number; minutes: number };

const store = createLocalStore<Log>("swamigpt.meditation", { sessions: 0, minutes: 0 });
const listeners = new Set<() => void>();

// Totals saved before this was added were never sent anywhere, so they all count as unsent
export function pendingMeditation(): Pending {
  const l = store.get();
  return { sessions: l.pendingSessions ?? l.sessions, minutes: l.pendingMinutes ?? l.minutes };
}

export function logSession(minutes: number) {
  const l = store.get();
  const p = pendingMeditation();
  store.set({
    sessions: l.sessions + 1,
    minutes: l.minutes + minutes,
    pendingSessions: p.sessions + 1,
    pendingMinutes: p.minutes + minutes,
  });
  markPractice();
  saveToHealth(minutes); // Apple Health, if they turned it on
  listeners.forEach((f) => f());
}

// The account took `sent` and now holds `account`; anything finished meanwhile stays unsent
export function applyAccountMeditation(sent: Pending, account: Pending) {
  const p = pendingMeditation();
  const left = { sessions: Math.max(0, p.sessions - sent.sessions), minutes: Math.max(0, p.minutes - sent.minutes) };
  store.set({
    sessions: account.sessions + left.sessions,
    minutes: account.minutes + left.minutes,
    pendingSessions: left.sessions,
    pendingMinutes: left.minutes,
  });
}

export function onMeditation(f: () => void) {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
}

export const useMeditationLog = () => store.useStore();
export const clearMeditationLog = () => store.set({ sessions: 0, minutes: 0, pendingSessions: 0, pendingMinutes: 0 });
