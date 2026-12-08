"use client";

import Link from "next/link";
import type { Daily } from "@/lib/daily";
import { dailyIndex, dailySpoken } from "@/lib/daily-verses";
import { caption, whoSays } from "@/lib/scripture/who";
import { useIsClient } from "@/lib/store";
import { ListenButton } from "../ListenButton";

// Today's verse: the one standout on the home screen. The verse and its plain meaning, with
// Listen and Reflect. Tapping the words opens /today (Sanskrit, reflection, save and share).
export function TodayCard({ entries }: { entries: Daily[] }) {
  // The verse depends on the reader's local date, so it renders in the browser only
  const isClient = useIsClient();
  if (!isClient) return <div className="mt-6 min-h-72 rounded-3xl glow-card" aria-hidden="true" />;
  const daily = entries[dailyIndex()];
  const { verse } = daily;
  const reflect = `/ask?ask=${encodeURIComponent(`What does this passage from ${caption(verse)} mean for my life?`)}&about=${encodeURIComponent(verse.id)}`;

  return (
    <section aria-labelledby="today-verse" className="glow-card mt-5 rounded-3xl px-[clamp(20px,1.25rem,28px)] py-[clamp(20px,1.25rem,28px)] text-kajal">
      <Link href="/today" className="block">
        <span id="today-verse" className="font-mono text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-kesar-deep">
          Today&apos;s verse
        </span>
        <span className="mt-3 block text-[1rem] text-kajal-soft">{whoSays(verse)}:</span>
        <span className="mt-1.5 line-clamp-5 font-display text-[1.2rem] leading-[1.4]">{verse.translation}</span>
        {verse.plain && <span className="mt-2.5 line-clamp-2 text-[0.95rem] leading-snug text-kajal-soft">{verse.plain}</span>}
        <span className="mt-1 inline-flex min-h-11 items-center text-[0.875rem] font-semibold text-kesar-deep">Read more →</span>
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-2.5">
        <ListenButton save compact label="Listen" text={dailySpoken(daily, whoSays(verse))} />
        <Link
          href={reflect}
          className="inline-flex min-h-12 items-center rounded-full border border-sandal-edge px-[clamp(16px,1.25rem,22px)] text-[1rem] font-semibold hover:border-kajal"
        >
          Reflect
        </Link>
      </div>
    </section>
  );
}
