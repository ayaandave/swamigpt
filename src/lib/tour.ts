"use client";

import { useSyncExternalStore } from "react";

// The welcome tour: on first open, the screen dims and a gold glow moves from one real button to
// the next, with a card saying what each one does in plain words. It ends in Settings (voice and
// text size). Shown by itself once, in the iPhone app and on phones; anyone can replay it from
// Settings. Drawn by components/WelcomeTour.tsx; this file holds the steps and which one is showing.

export type TourStep = {
  id: string;
  // The data-tour="…" of the button to glow around. None: a card in the middle of the screen.
  target?: string;
  title: string;
  body: string;
  // Read aloud by "Hear this" instead of the title and body (for words that sound odd spoken)
  say?: string;
  // What tapping the glow does: move on, go to Settings, or reach the real button underneath
  // (so people can try it: make the text bigger, hear a voice)
  tap?: "next" | "settings" | "real";
  // Lives lower down a page: scroll it near the top so the card fits under it
  scroll?: boolean;
};

export const TOUR_STEPS: TourStep[] = [
  {
    id: "intro",
    title: "Welcome to SwamiGPT",
    body: "Let me show you around. It takes about a minute, and you can skip any time.",
  },
  {
    id: "home",
    target: "home",
    tap: "next",
    title: "Home",
    body: "This is Home. Come back each day for a new verse and your daily practice.",
  },
  {
    id: "ask",
    target: "ask",
    tap: "next",
    title: "Ask Swami",
    body: "Tap here to ask anything about your life. You get a calm answer from real scripture.",
  },
  {
    id: "learn",
    target: "learn",
    tap: "next",
    title: "Learn",
    body: "Short lessons on the Gita, karma, yoga and stories of the gods. Each one takes a few minutes.",
  },
  {
    id: "meditate",
    target: "meditate",
    tap: "next",
    title: "Meditate",
    body: "Guided meditations and mantras, read aloud to you. Pick one by how you feel.",
  },
  {
    id: "size",
    target: "text-size",
    tap: "real",
    title: "Make words bigger",
    body: "Tap Aa to make the words bigger. Tap it again for even bigger, and once more to go back.",
    say: "Make words bigger. Tap the button with the two letters to make the words bigger. Tap it again for even bigger, and once more to go back.",
  },
  {
    id: "settings",
    target: "settings",
    tap: "settings",
    title: "Voice and settings",
    body: "Tap here to change Swami's voice, the text size, and light or dark mode.",
  },
  {
    id: "voice",
    target: "voice",
    tap: "real",
    scroll: true,
    title: "Choose a voice",
    body: "Three voices can read to you. Tap Hear sample to listen, then Choose the one you like. Just below, you can slow the voice down.",
  },
  {
    id: "text-size",
    target: "text-size-setting",
    tap: "real",
    scroll: true,
    title: "Text size",
    body: "Pick the size that is easiest for you to read. It changes the whole app.",
  },
  {
    id: "done",
    title: "You're all set",
    body: "Ask your first question whenever you're ready. You can see this tour again any time in Settings.",
  },
];

// Which step is showing, or null when the tour is closed. Kept outside React so the welcome
// questions (WelcomeGate) can stay hidden while it runs, and Settings can start it again.
let current: number | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function setTourStep(step: number | null) {
  current = step;
  emit();
}
export const startTour = () => setTourStep(0);

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export const useTourStep = () =>
  useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
