"use client";

import { useSyncExternalStore } from "react";
import { accessToken } from "./supabase";

/*
  How much of their limits someone has used, for the usage ring (like Claude's): questions today,
  and listening today and over the rolling month. Read from /api/usage, shared by every ring on the
  page, and read again after each answer and each listen.
*/

export type Meter = { used: number; limit: number; share: number; resetsAt: string };
export type Usage = {
  plan: "guest" | "free" | "plus";
  questions: Meter;
  voiceDay: Meter;
  voiceMonth: Meter | null;
};
export type Kind = "questions" | "voice";

let usage: Usage | null = null;

// Only while developing on this Mac: ?demo=close (80% used) or ?demo=out (listening used up, and
// Listen fails) shows the ring, warnings and run-out card without spending anything
export function demoMode(): "close" | "out" | null {
  if (process.env.NODE_ENV === "production" || typeof window === "undefined") return null;
  const d = new URLSearchParams(window.location.search).get("demo");
  return d === "close" || d === "out" ? d : null;
}
function demoUsage(): Usage | null {
  const d = demoMode();
  if (!d) return null;
  const day = new Date(Date.now() + 5 * 3_600_000).toISOString();
  const later = new Date(Date.now() + 17 * 86_400_000).toISOString();
  return d === "out"
    ? {
        plan: "free",
        questions: { used: 1, limit: 5, share: 0.2, resetsAt: day },
        voiceDay: { used: 0, limit: 2000, share: 0, resetsAt: day },
        voiceMonth: { used: 5799, limit: 6000, share: 1, resetsAt: later },
      }
    : {
        plan: "free",
        questions: { used: 4, limit: 5, share: 0.8, resetsAt: day },
        voiceDay: { used: 1200, limit: 2000, share: 0.6, resetsAt: day },
        voiceMonth: { used: 4900, limit: 6000, share: 0.82, resetsAt: later },
      };
}
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

let loading: Promise<void> | null = null;
let again = false;
export function refreshUsage(): Promise<void> {
  if (loading) {
    again = true; // something changed while reading: read once more after
    return loading;
  }
  loading = (async () => {
    const demo = demoUsage();
    if (demo) {
      usage = demo;
      emit();
      warnIfClose(demo);
      return;
    }
    const token = await accessToken();
    const res = await fetch("/api/usage", { headers: token ? { authorization: `Bearer ${token}` } : {} }).catch(
      () => null,
    );
    const next = (await res?.json().catch(() => null)) as Usage | null;
    if (next?.questions) {
      usage = next;
      emit();
      warnIfClose(next);
    }
  })().finally(() => {
    loading = null;
    if (again) {
      again = false;
      void refreshUsage();
    }
  });
  return loading;
}

// Listening that's run out is shown as used up straight away, before the server is asked again
export function markVoiceOut() {
  if (usage) {
    usage = { ...usage, voiceDay: { ...usage.voiceDay, share: 1 } };
    emit();
  }
  void refreshUsage();
}

function subscribe(l: () => void) {
  listeners.add(l);
  if (!usage && !loading) void refreshUsage();
  return () => {
    listeners.delete(l);
  };
}

export const useUsage = () => useSyncExternalStore(subscribe, () => usage, () => null);

// The meter a ring shows: questions, or whichever listening limit is closer
export function meterFor(u: Usage, kind: Kind): Meter {
  if (kind === "questions") return u.questions;
  return u.voiceMonth && u.voiceMonth.share >= u.voiceDay.share ? u.voiceMonth : u.voiceDay;
}

// The ring's colour, as in Claude: quiet grey, gold from 75%, red when used up
export type Tone = "calm" | "close" | "out";
export const toneOf = (share: number): Tone => (share >= 1 ? "out" : share >= 0.75 ? "close" : "calm");

// "in 3 hr 20 min", "tomorrow", "on Dec 23": when more comes back
export function whenBack(iso: string): string {
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 60_000) return "in a minute";
  const total = Math.round(ms / 60_000);
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (hours < 1) return `in ${minutes} min`;
  if (hours < 24) return minutes ? `in ${hours} hr ${minutes} min` : `in ${hours} hr`;
  return `on ${new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;
}

// ---- Warnings as a limit gets close (75% and 90%), once each per limit period ----

export type Warning = { kind: Kind; share: number; month: boolean; resetsAt: string };
let warning: Warning | null = null;
const warnListeners = new Set<() => void>();
const WARNED = "swami.usage.warned";

function warnIfClose(u: Usage) {
  const checks: { key: string; kind: Kind; meter: Meter | null; month: boolean }[] = [
    { key: "q", kind: "questions", meter: u.questions, month: false },
    { key: "vd", kind: "voice", meter: u.voiceDay, month: false },
    { key: "vm", kind: "voice", meter: u.voiceMonth, month: true },
  ];
  let seen: Record<string, number> = {};
  try {
    seen = JSON.parse(localStorage.getItem(WARNED) ?? "{}");
  } catch {}
  for (const { key, kind, meter, month } of checks) {
    if (!meter || meter.share >= 1) continue; // used up is shown where it happens, not as a warning
    const step = meter.share >= 0.9 ? 90 : meter.share >= 0.75 ? 75 : 0;
    // Remembered with the period it belongs to, so the next period warns again
    const id = `${key}|${meter.resetsAt.slice(0, 10)}`;
    if (!step || (seen[id] ?? 0) >= step) continue;
    seen[id] = step;
    try {
      localStorage.setItem(WARNED, JSON.stringify(seen));
    } catch {}
    warning = { kind, share: meter.share, month, resetsAt: meter.resetsAt };
    warnListeners.forEach((l) => l());
    return;
  }
}

export function dismissWarning() {
  warning = null;
  warnListeners.forEach((l) => l());
}

export const useWarning = () =>
  useSyncExternalStore(
    (l) => {
      warnListeners.add(l);
      return () => {
        warnListeners.delete(l);
      };
    },
    () => warning,
    () => null,
  );
