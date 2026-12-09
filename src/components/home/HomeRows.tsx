"use client";

import { PATHS, lessonHref } from "@/lib/lessons";
import { usePractice } from "@/lib/practice";
import { useProgress } from "@/lib/progress";
import { useSettings } from "@/lib/settings";
import { useIsClient } from "@/lib/store";
import { todaysMeditation } from "@/lib/suggestions";
import { LampIcon, LearnIcon, PlayIcon } from "../icons";
import { OmMark } from "../OmMark";
import { HairlineRow as Row, rowIcon as icon } from "../HairlineRow";

export type MeditationSummary = { slug: string; title: string; minutes: number };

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
