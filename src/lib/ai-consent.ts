"use client";

import { getSettings, updateSettings, type AgeGroup } from "./settings";

// Apple (guideline 5.1.2) wants people to agree before anything they type goes to an outside AI.
// askSwami waits on this before the first question; AiConsent shows the question and answers it.
// The same box asks their age group (under 13 get gentler answers and need a parent for an
// account), so a newcomer sees one screen between their first question and its answer.
let pending: ((ok: boolean) => void) | null = null;
const listeners = new Set<() => void>();

export function requestAiConsent(): Promise<boolean> {
  const { aiConsent, ageGroup } = getSettings();
  if (aiConsent && ageGroup) return Promise.resolve(true);
  pending?.(false);
  return new Promise((resolve) => {
    pending = resolve;
    listeners.forEach((l) => l());
  });
}

export function answerAiConsent(ok: boolean, ageGroup?: AgeGroup) {
  if (ok) updateSettings({ aiConsent: true, ...(ageGroup ? { ageGroup } : {}) });
  pending?.(ok);
  pending = null;
  listeners.forEach((l) => l());
}

export const aiConsentAsked = () => pending !== null;

export function onAiConsentAsk(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
