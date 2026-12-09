"use client";

import { useEffect, useSyncExternalStore } from "react";

/*
  OverlayQueue: at most ONE popup, sheet, tour or full-screen player is on screen at a time
  (MOBILE-DESIGN.md). Each overlay asks for a turn with useOverlayTurn(id, wanted). Whatever holds
  the turn keeps it until it lets go (nothing is pushed aside half-read); then the waiting overlay
  with the highest priority (lowest number) goes next, after a short pause so one sheet has slid
  away before the next slides up.
*/
export const OVERLAY_PRIORITY = {
  "ai-consent": 1, // Apple 5.1.2(i): before any question goes to the AI
  welcome: 2, // the welcome slideshow
  tour: 2, // the welcome tour
  player: 3, // the meditation player while it fills the screen
  mala: 4, // a new bead after a lesson
  paywall: 5,
  usage: 5,
  "listening-out": 5,
  "answer-more": 5, // More under an answer on /ask (Copy, simpler/deeper, save verse)
  feeling: 5, // "How do you feel?" on /meditate
} as const;
export type OverlayId = keyof typeof OVERLAY_PRIORITY;

const HANDOVER_MS = 500; // the time a vaul sheet takes to slide away

const waiting = new Map<OverlayId, number>(); // id → the order it asked in, for ties
let active: OverlayId | null = null;
let asked = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function next() {
  let best: OverlayId | null = null;
  for (const [id, order] of waiting) {
    if (
      !best ||
      OVERLAY_PRIORITY[id] < OVERLAY_PRIORITY[best] ||
      (OVERLAY_PRIORITY[id] === OVERLAY_PRIORITY[best] && order < waiting.get(best)!)
    )
      best = id;
  }
  return best;
}

function grant() {
  if (active || timer) return;
  active = next();
  if (active) emit();
}

export function requestOverlay(id: OverlayId) {
  if (!waiting.has(id)) waiting.set(id, asked++);
  // Several overlays asking at the same moment (a page load) are compared before one is picked
  queueMicrotask(grant);
}

export function releaseOverlay(id: OverlayId) {
  waiting.delete(id);
  if (active !== id) return;
  active = null;
  emit();
  timer = setTimeout(() => {
    timer = null;
    grant();
  }, HANDOVER_MS);
}

export const activeOverlay = () => active;

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

// Asks for a turn while `wanted` is true; returns true while this overlay may show
export function useOverlayTurn(id: OverlayId, wanted: boolean) {
  useEffect(() => {
    if (!wanted) return;
    requestOverlay(id);
    return () => releaseOverlay(id);
  }, [id, wanted]);
  const current = useSyncExternalStore(subscribe, activeOverlay, () => null);
  return wanted && current === id;
}

// For tests
export function resetOverlays() {
  waiting.clear();
  active = null;
  if (timer) clearTimeout(timer);
  timer = null;
}
