"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useFocusTrap } from "@/lib/focus-trap";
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
  const open = useSyncExternalStore(onAiConsentAsk, aiConsentAsked, () => false);
  const { ageGroup } = useSettings();
  const [age, setAge] = useState<AgeGroup | null>(null);
  const chosen = ageGroup ?? age;
  const agree = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  useFocusTrap(box, open);

  useEffect(() => {
    if (!open) return;
    if (ageGroup) agree.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && answerAiConsent(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, ageGroup]);

  if (!open) return null;

  const yes = () => {
    if (!chosen) return;
    if (!ageGroup) track("onboarding_completed", { focus: "skipped", familiarity: "skipped", minutes: 0 });
    answerAiConsent(true, chosen);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-kajal/40 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:items-center">
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-consent-title"
        className="arrive max-h-[calc(100dvh-2rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-full max-w-md overflow-y-auto overscroll-contain rounded-3xl border border-sandal-edge bg-sandal p-6 text-left shadow-xl"
      >
        <h2 id="ai-consent-title" className="font-display text-[1.5rem] leading-[1.15]">
          One quick thing
        </h2>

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
                    age === id ? "border-kesar bg-sandal-deep text-kesar-deep" : "border-sandal-edge hover:border-kesar"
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
          <Link href="/privacy" className="underline underline-offset-4">
            Privacy policy
          </Link>
        </p>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => answerAiConsent(false)}
            className="min-h-14 rounded-2xl border border-sandal-edge px-4 text-[1.05rem] font-semibold hover:border-kesar hover:bg-sandal-deep"
          >
            Not now
          </button>
          <button
            ref={agree}
            type="button"
            onClick={yes}
            disabled={!chosen}
            className="min-h-14 rounded-2xl bg-kesar px-4 text-[1.05rem] font-semibold text-on-kesar hover:bg-kesar-deep hover:text-sandal disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-kesar disabled:hover:text-on-kesar"
          >
            {chosen ? "I agree" : "Pick your age"}
          </button>
        </div>
      </div>
    </div>
  );
}
