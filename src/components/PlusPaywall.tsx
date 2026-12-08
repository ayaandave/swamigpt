"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useOverlayTurn } from "@/lib/overlay-queue";
import { SheetTitle, SutraSheet } from "./SutraSheet";
import { goAfterSignIn } from "@/lib/after-login";
import { closePaywall, markSeen, onPaywall, openPaywall, paywallReason, type PaywallReason } from "@/lib/paywall";
import { PLUS } from "@/lib/plans";
import { plusSold, usePlus } from "@/lib/plus";
import { useAuth } from "@/lib/supabase";
import { OmMark } from "./OmMark";
import { track } from "@/lib/events";
import { PlusPlans } from "./PlusPlans";

// Short, outcome-first headlines; the line under each says exactly what Plus changes right now
const TITLES: Record<PaywallReason, string> = {
  questions: "Keep asking today",
  voice: "Keep listening",
  tap: "Wisdom for whatever you're facing",
};

const LINES: Record<PaywallReason, string> = {
  questions: `You've used today's ${PLUS.questions.free} questions. Plus gives you up to ${PLUS.questions.plus} a day.`,
  voice: "Listening has run out for now. Plus gives you much more listening every month.",
  tap: "More questions each day, and Swamiji reads your answers aloud.",
};

const BENEFITS = [
  `${PLUS.questions.plus} questions a day, not ${PLUS.questions.free}`,
  `Swamiji reads about ${PLUS.readAloud.plus} answers aloud a month`,
  "The same best answers as everyone. We never make free ones worse",
];

const dismiss = (method: "x" | "maybe_later" | "swipe") => {
  track("paywall_dismissed", { method });
  closePaywall();
};

// The Plus sheet (see lib/paywall for when it opens). Always easy to close: SwamiGPT stays free.
export function PlusPaywall() {
  const reason = useSyncExternalStore(onPaywall, paywallReason, () => null);
  const shown = useOverlayTurn("paywall", Boolean(reason));
  // Kept while the sheet slides away, so its words don't vanish mid-slide
  const [last, setLast] = useState<PaywallReason | null>(null);
  if (reason && reason !== last) setLast(reason);

  const { user } = useAuth();
  // RevenueCat's web checkout mounts under <body>, where this sheet would block its taps and pull
  // focus out of its fields, so the sheet steps away while the checkout is open and comes back after
  const [checkout, setCheckout] = useState(false);

  useEffect(markSeen, []);

  // Just signed in: back to the page they left, and straight to the plans if that's why they signed in
  const router = useRouter();
  const userId = user?.id;
  useEffect(() => {
    // Not on the login screens: they move on themselves, and a password-reset link signs people in
    // before they've chosen the new password
    if (userId && !window.location.pathname.startsWith("/login")) goAfterSignIn(router.push);
  }, [userId, router]);

  useEffect(() => {
    if (shown && reason) track("paywall_viewed", { surface: reason === "tap" ? "button" : `gate_${reason}` });
  }, [shown, reason]);

  const words = reason ?? last;
  return (
    <SutraSheet open={shown && !checkout} onClose={() => dismiss("swipe")}>
      {words && (
        <div className="relative">
          <button
            type="button"
            onClick={() => dismiss("x")}
            aria-label="Close"
            className="absolute -left-3 -top-1 z-10 flex size-11 items-center justify-center rounded-full text-[1.3rem] text-kajal-soft hover:bg-sandal hover:text-kajal"
          >
            ✕
          </button>
          <div className="flex flex-col items-center text-center">
            <OmMark size={44} />
            <SheetTitle className="sheet-title mt-3">{TITLES[words]}</SheetTitle>
            <p className="mt-2 text-[1rem] text-kajal-soft">{LINES[words]}</p>
          </div>
          <ul className="mt-5 flex flex-col gap-2 text-[1rem]">
            {BENEFITS.map((b) => (
              <li key={b} className="flex gap-3">
                <span aria-hidden="true" className="font-bold text-kesar-deep">
                  ✓
                </span>
                {b}
              </li>
            ))}
          </ul>
          <PlusPlans inPopup onCheckout={setCheckout} />
          <p className="mt-4 text-center text-[0.85rem] text-kajal-soft">
            Your conversations are private and never used to train public AI models. No ads, ever.
          </p>
          <button
            type="button"
            onClick={() => dismiss("maybe_later")}
            className="mx-auto mt-2 flex min-h-11 items-center px-4 text-[0.95rem] text-kajal-soft underline-offset-4 hover:text-kajal hover:underline"
          >
            Maybe later
          </button>
        </div>
      )}
    </SutraSheet>
  );
}

// The gold "Plus" button in the header, for anyone who doesn't have Plus yet
export function HeaderPlusButton() {
  const { ready, user } = useAuth();
  const { plus } = usePlus();
  if (!ready || !plusSold() || (user && plus !== false)) return null;
  return (
    <button
      type="button"
      onClick={() => openPaywall("tap")}
      className="flex h-[44px] items-center justify-center gap-1 rounded-full bg-kesar px-[14px] text-[14px] max-[359px]:px-[10px] font-bold text-on-kesar hover:bg-kesar-deep hover:text-sandal"
    >
      <span aria-hidden="true">✦</span> Plus
    </button>
  );
}

// "See SwamiGPT Plus" under an out-of-questions reply: opens the popup
export function SeePlusButton() {
  return (
    <button
      type="button"
      onClick={() => openPaywall("tap")}
      className="flex min-h-14 w-fit items-center rounded-xl bg-kesar px-7 text-[1.05rem] font-bold text-on-kesar hover:bg-kesar-deep hover:text-sandal"
    >
      See SwamiGPT Plus
    </button>
  );
}

// A calm count of today's questions, under the question box: information, never a sales pitch
export function QuestionsLeft({ left }: { left: number }) {
  if (left < 0 || left > PLUS.questions.plus) return null;
  return (
    <p className="mt-2 text-center text-[0.8rem] text-kajal-soft" aria-live="polite">
      {left === 0 ? "No questions left today. New ones come tomorrow." : `${left} ${left === 1 ? "question" : "questions"} left today`}
    </p>
  );
}
