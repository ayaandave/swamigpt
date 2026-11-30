"use client";

import { openPaywall } from "./paywall";

// Where to take someone once they've signed in: back to the page they left (and the Plus plans, if
// that's why they signed in), instead of the home screen. Works for every way of signing in, even
// Google and Apple, which come back to the home page first. Forgotten after an hour.
const KEY = "swami.afterLogin";
const HOUR = 60 * 60 * 1000;

type Return = { path: string; plus: boolean; at: number };

export function rememberReturn(plus = false) {
  try {
    const path = window.location.pathname;
    localStorage.setItem(KEY, JSON.stringify({ path, plus, at: Date.now() } satisfies Return));
  } catch {
    // Private browsing: they land on the home screen as before
  }
}

// Read once and forget. Only paths on this site, so a stored value can't send anyone elsewhere.
function takeReturn(): { path: string; plus: boolean } | null {
  try {
    const raw = localStorage.getItem(KEY);
    localStorage.removeItem(KEY);
    if (!raw) return null;
    const r = JSON.parse(raw) as Partial<Return>;
    if (typeof r.path !== "string" || !r.path.startsWith("/") || r.path.startsWith("//")) return null;
    if (typeof r.at !== "number" || Date.now() - r.at > HOUR) return null;
    if (r.path.startsWith("/login")) return null;
    taken = { path: r.path, at: Date.now() };
    return { path: r.path, plus: r.plus === true };
  } catch {
    return null;
  }
}

// The last place read, for a few seconds: the login screen and the Plus popup both call
// goAfterSignIn when a sign-in lands, and whichever runs second must go to the same place.
let taken: { path: string; at: number } | null = null;

// The one place that moves someone on after signing in. With a fallback (the login screen, the
// iPhone app's sign-in), it goes home when there's nowhere to return to; without one (the Plus
// popup, which runs on every page), it stays put.
export function goAfterSignIn(push: (path: string) => void, fallback?: string) {
  const fresh = takeReturn();
  const back = fresh ?? (taken && Date.now() - taken.at < 10_000 ? taken : null);
  if (fresh?.plus) openPaywall("tap");
  if (back) {
    if (back.path !== window.location.pathname) push(back.path);
  } else if (fallback) push(fallback);
}
