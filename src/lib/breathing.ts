"use client";

import { createLocalStore } from "./store";

// Calm breathing: paced breathing at the speed the research points to (about six breaths a
// minute), with a one-tap "how do you feel?" before and after so people can see the change for
// themselves. The science and its sources are shown on the page (see SCIENCE below), stated as
// plainly and as honestly as the studies allow.

export type Phase = { label: string; secs: number; kind: "in" | "out"; scale: number }; // scale: how big the circle grows
export type Pattern = { id: "calm" | "sigh"; title: string; short: string; phases: Phase[] };

export const PATTERNS: Pattern[] = [
  {
    id: "calm",
    title: "Slow breathing",
    short: "5 seconds in, 5 seconds out: six breaths a minute",
    phases: [
      { label: "Breathe in", secs: 5, kind: "in", scale: 1 },
      { label: "Breathe out", secs: 5, kind: "out", scale: 0.72 },
    ],
  },
  {
    id: "sigh",
    title: "Calming sigh",
    short: "Two breaths in through the nose, one long breath out",
    phases: [
      { label: "Breathe in", secs: 2, kind: "in", scale: 0.9 },
      { label: "One more sip in", secs: 1, kind: "in", scale: 1 },
      { label: "Long, slow breath out", secs: 6, kind: "out", scale: 0.72 },
    ],
  },
];

export const LENGTHS = [2, 5] as const; // minutes

// How they feel, before and after: one tap, words rather than numbers
export const MOODS = [
  { value: 1, label: "Very tense" },
  { value: 2, label: "Tense" },
  { value: 3, label: "Okay" },
  { value: 4, label: "Calm" },
  { value: 5, label: "Very calm" },
] as const;

export const SCIENCE = {
  calm: [
    "When you breathe out slowly, your body turns on its calm-down system. Scientists measure this with heart-rate variability: how easily your heart speeds up and slows down.",
    "Breathing about six times a minute raises it. A review of 223 studies found this while people breathed slowly, right after one session, and after weeks of practice. Another review of 31 studies found blood pressure dropped straight away.",
  ],
  sigh: [
    "A long breath out is the part that calms the body. In a 2023 study at Stanford, five minutes a day of this \"cyclic sighing\" lifted people's mood more than mindfulness meditation did.",
    "A later small study saw the calming effect on the body but not the mood boost, so scientists are still checking that part.",
  ],
  tradition:
    "None of this is new to Hindu tradition. Yoga has taught breath control, pranayama, for thousands of years. Science is now measuring what yogis felt.",
  sources: [
    {
      label: "Laborde et al. (2022), Neuroscience & Biobehavioral Reviews: slow breathing and heart-rate variability, 223 studies",
      href: "https://eprints.bournemouth.ac.uk/38169/",
    },
    {
      label: "Shao et al. (2024), Mindfulness: slow-paced breathing, 31 studies",
      href: "https://link.springer.com/article/10.1007/s12671-023-02294-2",
    },
    {
      label: "Balban et al. (2023), Cell Reports Medicine: cyclic sighing vs. mindfulness, randomised trial",
      href: "https://pmc.ncbi.nlm.nih.gov/articles/PMC9873947",
    },
  ],
};

// The last few check-ins, kept on this device only (never sent anywhere)
type CheckIn = { at: string; pattern: Pattern["id"]; before: number; after: number };
const store = createLocalStore<{ checkins: CheckIn[] }>("swamigpt.breathing", { checkins: [] });

export const useCheckins = () => store.useStore().checkins;

export function saveCheckin(c: CheckIn) {
  store.set({ checkins: [...store.get().checkins, c].slice(-50) });
}
