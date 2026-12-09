"use client";

import Link from "next/link";
import { getMeditation } from "@/lib/meditations";
import { useSettings } from "@/lib/settings";
import { useIsClient } from "@/lib/store";
import { todaysMeditation } from "@/lib/suggestions";
import { PlayIcon } from "../icons";

const card = "glow-card relative mt-6 flex min-h-[15rem] flex-col overflow-hidden rounded-3xl p-5";

// The one standout on Meditate: today's pick (by the hour, what you came for and how long you
// have), with a slowly breathing orb. The whole card starts it.
export function StartCard() {
  const isClient = useIsClient();
  const { focus, dailyMinutes } = useSettings();
  // The pick depends on the reader's own clock and settings, so it's chosen in the browser
  if (!isClient) return <div className={card} aria-hidden="true" />;

  const m = getMeditation(todaysMeditation(focus, dailyMinutes))!;
  return (
    <Link href={`/meditate/${m.slug}`} className={`${card} hover:border-kesar`}>
      <span className="relative ml-1 mt-1 size-[clamp(72px,4.5rem,96px)] shrink-0" aria-hidden="true">
        <span className="orb-halo opacity-80" />
        <span className="orb orb-glow block size-full" />
      </span>
      <span className="mt-5 block text-[0.8125rem] text-kajal-soft">Today&apos;s pick · {m.minutes} min</span>
      <span className="block font-display text-[1.5rem] leading-tight">{m.title}</span>
      <span className="mt-1.5 block max-w-[40ch] text-[0.95rem] leading-snug text-kajal-soft">{m.description}</span>
      <span className="mt-5 inline-flex min-h-[clamp(48px,3rem,60px)] items-center gap-2 self-start rounded-full bg-kesar px-[clamp(20px,1.5rem,28px)] text-[clamp(16px,1rem,20px)] font-semibold text-on-kesar">
        <PlayIcon className="size-[clamp(18px,1.25rem,22px)]" />
        Begin
      </span>
    </Link>
  );
}
