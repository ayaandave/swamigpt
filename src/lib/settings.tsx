"use client";

import { createLocalStore } from "./store";

export type TextSize = "regular" | "large" | "larger";
export type Theme = "system" | "dark" | "light";
export type VoiceId = "swamiji" | "amma" | "sakshi";
export type Depth = "simpler" | "deeper";
export type AgeGroup = "under13" | "13plus";
// Asked once on the welcome screens; they shape the suggested questions and today's meditation
export type Focus = "stress" | "school" | "relationships" | "faith" | "calm" | "curious";
export type Familiarity = "none" | "little" | "grew-up";

export type Settings = {
  textSize: TextSize;
  theme: Theme; // "system" follows the phone
  voice: VoiceId;
  speed: number; // 0.65 – 0.95
  depth: Depth;
  ageGroup: AgeGroup | null; // asked once, in the box before the first question
  meditationVoice: VoiceId; // meditations are read by Dhyan ("sakshi") unless changed in the player
  avatar: string | null; // an id from lib/avatars, chosen on the account page
  dailyVerse: { on: boolean; time: string }; // the iPhone app's morning notification, "07:30"
  aiConsent: boolean; // agreed that questions are sent to Anthropic's AI (asked before the first one)
  focus: Focus | null; // "What brings you here?"
  familiarity: Familiarity | null; // "How well do you know the Gita?"
  dailyMinutes: 1 | 5 | 10 | null; // "How much time do you have each day?"
  appleHealth: boolean; // iPhone app: save finished meditations to Apple Health as Mindful Minutes
  memory: boolean; // "Swami remembers you": notes from answers are saved and used later (signed in only)
  memoryNoticeSeen: boolean; // has seen the one-time "Swami will remember…" line under an answer
  tourDone: boolean; // finished or skipped the welcome tour (lib/tour.ts), so it doesn't start again
  welcomeDone: boolean; // seen or skipped the welcome slideshow (lib/welcome.ts), so it never shows again
};

const KEY = "swamigpt.settings";

const store = createLocalStore<Settings>(KEY, {
  textSize: "regular",
  theme: "system",
  voice: "swamiji",
  speed: 0.8,
  depth: "simpler",
  ageGroup: null,
  meditationVoice: "sakshi",
  avatar: null,
  dailyVerse: { on: false, time: "07:30" },
  aiConsent: false,
  focus: null,
  familiarity: null,
  dailyMinutes: null,
  appleHealth: false,
  tourDone: false,
  welcomeDone: false,
  memory: true,
  memoryNoticeSeen: false,
});

// "Match my phone" follows a phone's own light or dark setting; laptops and desktops (a mouse or
// trackpad) stay dark unless Light is picked in Settings.
const COMPUTER = "(hover: hover) and (pointer: fine)";

// Runs in <head> before first paint so the chosen text size and theme never flicker.
// Also reads the iPhone's own text size (Dynamic Type): Apple's "-apple-system-body" font is 17px at
// the phone's default size and grows when someone makes text bigger in Settings. The ratio goes in
// --dt (only ever bigger, at most double), which the root font size in globals.css multiplies by.
export const settingsScript = `try{var s=JSON.parse(localStorage.getItem("${KEY}")||"{}"),d=document.documentElement.dataset;if(s.textSize&&s.textSize!=="regular")d.text=s.textSize;if(s.theme==="dark"||s.theme==="light")d.theme=s.theme;else if(matchMedia("${COMPUTER}").matches)d.theme="dark";}catch(e){}try{if(CSS.supports("font","-apple-system-body")){var e=document.createElement("p");e.style.cssText="font:-apple-system-body;position:absolute;visibility:hidden";document.documentElement.appendChild(e);var z=parseFloat(getComputedStyle(e).fontSize)/17;e.remove();if(z>1.02)document.documentElement.style.setProperty("--dt",Math.min(z,2).toFixed(3))}}catch(e){}`;

export const getSettings = store.get;
export const onSettingsChange = store.onChange;

export function updateSettings(patch: Partial<Settings>) {
  update(patch);
}

function update(patch: Partial<Settings>) {
  const next = { ...store.get(), ...patch };
  if (next.textSize === "regular") delete document.documentElement.dataset.text;
  else document.documentElement.dataset.text = next.textSize;
  if (next.theme === "dark" || next.theme === "light") document.documentElement.dataset.theme = next.theme;
  else if (matchMedia(COMPUTER).matches) document.documentElement.dataset.theme = "dark";
  else delete document.documentElement.dataset.theme;
  store.set(next);
}

export function useSettings() {
  return { ...store.useStore(), update };
}
