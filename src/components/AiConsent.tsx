"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { useOverlayTurn } from "@/lib/overlay-queue";
import { SheetTitle, SutraSheet } from "./SutraSheet";
import { aiConsentAsked, answerAiConsent, onAiConsentAsk } from "@/lib/ai-consent";
import { track } from "@/lib/events";
import { useSettings, type AgeGroup } from "@/lib/settings";

const AGES: { id: AgeGroup; label: string }[] = [
  { id: "under13", label: "Under 13" },
  { id: "13plus", label: "13 or older" },
];

// Asked once, just before the first question is sent: their age group (if not known yet), what
// goes to the AI and who receives it, and a clear yes or no. The only screen between a newcomer's
// first question and its answer. Saying no keeps lessons, meditations and the library open.
export function AiConsent() {
  const asked = useSyncExternalStore(onAiConsentAsk, aiConsentAsked, () => false);
  const shown = useOverlayTurn("ai-consent", asked);
  const { ageGroup } = useSettings();
  const [age, setAge] = useState<AgeGroup | null>(null);
  const chosen = ageGroup ?? age;

  const yes = () => {
    if (!chosen) return;
    if (!ageGroup) track("onboarding_completed", { focus: "skipped", familiarity: "skipped", minutes: 0 });
    answerAiConsent(true, chosen);
  };

  // Apple 5.1.2(i): nothing goes to the AI until they choose. No swipe, outside tap or Escape
  // closes it (dismissible={false}); only "I agree" or "Not now" do.
  return (
    <SutraSheet open={shown} onClose={() => {}} dismissible={false}>
      <SheetTitle className="sheet-title">One quick thing</SheetTitle>

      {!ageGroup && (
        <fieldset className="mt-4">
          <legend className="text-[1.05rem] font-semibold">How old are you?</legend>
          <div className="mt-2 grid grid-cols-2 gap-3">
            {AGES.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={age === id}
                onClick={() => setAge(id)}
                className={`min-h-12 rounded-2xl border px-4 text-[1.05rem] font-semibold ${
                  age === id ? "border-kesar bg-sandal text-kesar-deep" : "border-sandal-edge hover:border-kesar"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <p className="mt-4 text-[1rem] text-kajal-soft">
        To answer, SwamiGPT sends your question, your last few messages and your age group to{" "}
        <strong className="text-kajal">Anthropic</strong>, the maker of the Claude AI. They don&apos;t train on it,
        and we never sell it. Answers you play aloud go to <strong className="text-kajal">ElevenLabs</strong> for
        the voice. Please don&apos;t share your full name, address or phone number.{" "}
        {/* Opening the policy counts as "Not now": nothing is sent, the sheet closes so the page
            isn't trapped behind it, and they can ask again after reading. */}
        <Link href="/privacy" onClick={() => answerAiConsent(false)} className="underline underline-offset-4">
          Privacy policy
        </Link>
      </p>

      <div className="mt-6 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => answerAiConsent(false)}
          className="sheet-action rounded-2xl border border-sandal-edge px-4 font-semibold hover:border-kesar hover:bg-sandal"
        >
          Not now
        </button>
        <button
          type="button"
          onClick={yes}
          disabled={!chosen}
          className="sheet-action rounded-2xl bg-kesar px-4 font-semibold text-on-kesar hover:bg-kesar-deep hover:text-sandal disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-kesar disabled:hover:text-on-kesar"
        >
          {chosen ? "I agree" : "Pick your age"}
        </button>
      </div>
    </SutraSheet>
  );
}
