"use client";

import Link from "next/link";
import { useState } from "react";
import { getMeditation } from "@/lib/meditations";
import { useMeditationLog } from "@/lib/meditation-log";
import { useOverlayTurn } from "@/lib/overlay-queue";
import { usePractice } from "@/lib/practice";
import { useIsClient } from "@/lib/store";
import { HairlineRow, rowIcon } from "../HairlineRow";
import { MeditateIcon } from "../icons";
import { OmMark } from "../OmMark";
import { SheetTitle, SutraSheet } from "../SutraSheet";

// "How do you feel right now?" Each feeling points to the session that fits it best.
const FEELINGS = [
  { label: "Stressed", slug: "three-minute-reset" },
  { label: "Can't sleep", slug: "before-sleep" },
  { label: "Mind won't stop", slug: "so-hum" },
  { label: "Upset with someone", slug: "kindness-to-all" },
  { label: "New to this", slug: "first-breath" },
] as const;

// Quiet rows under the start card: calm breathing, a feeling picker (in a sheet) and, once there
// is practice to show, one line with the streak and totals.
export function MeditateRows() {
  const [open, setOpen] = useState(false);
  const shown = useOverlayTurn("feeling", open);

  return (
    <>
      <ul aria-label="Other ways to start" className="mt-6 border-t border-sandal-edge">
        <HairlineRow
          href="/meditate/breathe"
          lead={
            // Two quiet rings: a breath growing and settling (no glow, the start card has that)
            <span className={rowIcon}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" className="size-[20px]">
                <circle cx="12" cy="12" r="4" />
                <circle cx="12" cy="12" r="8.5" opacity=".55" />
              </svg>
            </span>
          }
          kicker="Backed by research · 2 or 5 min"
          title="Calm breathing"
        />
        <HairlineRow
          onClick={() => setOpen(true)}
          haspopup
          lead={
            <span className={rowIcon}>
              <MeditateIcon className="size-[20px]" />
            </span>
          }
          kicker="Pick a meditation for your mood"
          title="How do you feel?"
        />
        <StatsRow />
      </ul>

      <SutraSheet open={shown} onClose={() => setOpen(false)}>
        <SheetTitle className="sheet-title mb-5">How do you feel right now?</SheetTitle>
        <ul className="flex flex-col gap-3">
          {FEELINGS.map((f) => {
            const m = getMeditation(f.slug)!;
            return (
              <li key={f.slug}>
                <Link
                  href={`/meditate/${m.slug}`}
                  onClick={() => setOpen(false)}
                  className="sheet-action flex w-full flex-col items-start justify-center rounded-2xl border border-sandal-edge px-5 py-2 font-semibold hover:border-kesar"
                >
                  {f.label}
                  <span className="text-[0.8125rem] font-normal text-kajal-soft">
                    {m.title} · {m.minutes} min
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </SutraSheet>
    </>
  );
}

// "3 days in a row · 12 sessions, 48 min". Only once there's something to show.
function StatsRow() {
  const isClient = useIsClient();
  const { total, streak, practisedToday } = usePractice();
  const { sessions, minutes } = useMeditationLog();
  if (!isClient || (!total && !sessions)) return null;

  const days =
    streak > 1
      ? `${streak} days in a row`
      : practisedToday
        ? "You practised today"
        : total
          ? `${total} ${total === 1 ? "day" : "days"} of practice`
          : null;
  const totals = sessions ? `${sessions} ${sessions === 1 ? "session" : "sessions"}, ${minutes} min` : null;

  return (
    <HairlineRow
      lead={
        <span className={rowIcon}>
          <OmMark size={22} />
        </span>
      }
      title={[days, totals].filter(Boolean).join(" · ")}
    />
  );
}
