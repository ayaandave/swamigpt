"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { PATHS, lessonHref } from "@/lib/lessons";
import { usePractice } from "@/lib/practice";
import { useProgress } from "@/lib/progress";
import { useSettings } from "@/lib/settings";
import { useIsClient } from "@/lib/store";
import { todaysMeditation } from "@/lib/suggestions";
import { LampIcon, LearnIcon, PlayIcon } from "../icons";
import { OmMark } from "../OmMark";

export type MeditationSummary = { slug: string; title: string; minutes: number };

const icon = "flex size-[clamp(44px,2.75rem,52px)] shrink-0 items-center justify-center rounded-full border border-sandal-edge text-kesar-deep";

function Row({ href, lead, kicker, title }: { href?: string; lead: ReactNode; kicker?: string; title: string }) {
  const body = (
    <>
      {lead}
      <span className="min-w-0 flex-1 break-words">
        {kicker && <span className="block text-[0.8125rem] leading-snug text-kajal-soft">{kicker}</span>}
        <span className="block font-display text-[1.1rem] leading-snug">{title}</span>
      </span>
      {href && (
        <span aria-hidden="true" className="shrink-0 text-[1.4rem] leading-none text-kajal-soft">
          ›
        </span>
      )}
    </>
  );
  const cls = "flex min-h-16 items-center gap-[clamp(12px,1rem,18px)] py-3 text-kajal";
  return (
    <li className="border-b border-sandal-edge last:border-b-0">
      {href ? (
        <Link href={href} className={`${cls} hover:text-kesar-deep`}>
          {body}
        </Link>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </li>
  );
}

// Quiet hairline rows under today's verse: a meditation for now, the next lesson, the practice
// streak (once there is one), and the way to the example answer and founder story.
export function HomeRows({ meditations }: { meditations: MeditationSummary[] }) {
  const isClient = useIsClient();
  const { focus, dailyMinutes } = useSettings();
  const { progress } = useProgress();
  const { total, streak, practisedToday } = usePractice();

  // Everything here depends on what's saved in this browser
  if (!isClient) return <div className="mt-6 min-h-64" aria-hidden="true" />;

  const slug = todaysMeditation(focus, dailyMinutes);
  const m = meditations.find((x) => x.slug === slug) ?? meditations[0];

  const started = PATHS.flatMap((path) => {
    const done = progress[path.slug] ?? [];
    if (!done.length) return [];
    const index = path.lessons.findIndex((_, i) => !done.includes(i));
    return index === -1 ? [] : [{ path, index }];
  })[0];
  const lesson = started ?? { path: PATHS[0], index: 0 };

  const streakLine =
    streak > 1
      ? `${streak} days of practice in a row`
      : practisedToday
        ? "You practised today"
        : `${total} ${total === 1 ? "day" : "days"} of practice so far`;

  return (
    <ul aria-label="For today" className="mt-6 border-t border-sandal-edge">
      {m && (
        <Row
          href={`/meditate/${m.slug}`}
          lead={
            <span className={icon}>
              <PlayIcon className="size-[16px] translate-x-px" />
            </span>
          }
          kicker={`Today's meditation · ${m.minutes} min`}
          title={m.title}
        />
      )}
      <Row
        href={lessonHref(lesson.path.slug, lesson.index)}
        lead={
          <span className={icon}>
            <LearnIcon className="size-[20px]" />
          </span>
        }
        kicker={started ? `Continue · ${lesson.path.title} · Lesson ${lesson.index + 1}` : `Start learning · ${lesson.path.title}`}
        title={lesson.path.lessons[lesson.index].title}
      />
      {total > 0 && (
        <Row
          lead={
            <span className={icon}>
              <OmMark size={22} />
            </span>
          }
          title={streakLine}
        />
      )}
      <Row
        href="/about"
        lead={
          <span className={icon}>
            <LampIcon className="size-[20px]" />
          </span>
        }
        kicker="A real answer, and why it was made"
        title="About SwamiGPT"
      />
    </ul>
  );
}
