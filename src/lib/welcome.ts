// The welcome slideshow (components/WelcomeSlides.tsx): a few swipe-through screens the first time
// someone opens SwamiGPT on a phone or in the iPhone app, showing what they can do here, asking
// what brought them, and ending on a Plus offer that is always easy to skip.
//
// Only for real newcomers: anyone who has already asked a question (aiConsent) or seen the tour
// has used SwamiGPT before and never sees it. Not on pages where it would get in the way.
import type { Settings } from "./settings";

export const PHONE = "(max-width: 767px)";

// Pages that open straight to something specific: signing in, legal pages, the owner dashboard
const SKIP_PATHS = ["/login", "/admin", "/privacy", "/terms", "/account"];

export function shouldShowWelcome(s: Settings, path: string, nativeApp: boolean, phone: boolean) {
  if (s.welcomeDone || s.aiConsent || s.tourDone) return false;
  if (!nativeApp && !phone) return false; // laptops have the scroll film instead
  return !SKIP_PATHS.some((p) => path === p || path.startsWith(`${p}/`));
}

// What brings you here? Each pick shapes the suggested questions on Home (lib/suggestions.ts)
export const WELCOME_FOCUS = [
  { id: "stress", label: "Stress & worries" },
  { id: "school", label: "School & my future" },
  { id: "relationships", label: "Family & friends" },
  { id: "faith", label: "Understand Hinduism" },
  { id: "calm", label: "Meditation & calm" },
  { id: "curious", label: "Just curious" },
] as const;

// Shown on the welcome Plus screen to people who haven't made an account yet (the real plans, from
// the store, load once they have). Keep in step with the RevenueCat / App Store products.
// No free trial: the free plan is the way to try SwamiGPT. Yearly is 33% less than 12 months.
export const PLUS_PRICES = { yearly: "$79.99", monthly: "$9.99" };
