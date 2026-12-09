"use client";

import Link from "next/link";
import { PATHS, lessonHref, type LearningPath } from "@/lib/lessons";
import { TEXTS } from "@/lib/scripture/texts";
import { useProgress } from "@/lib/progress";
import { Om } from "@/components/Om";
import { VerseFinder } from "@/components/VerseFinder";
import { HairlineRow, listLabel, rowIcon } from "@/components/HairlineRow";
import { BowIcon, CheckIcon, KarmaIcon, LampIcon, LearnIcon, MeditateIcon, PlayIcon } from "@/components/icons";

const TOTAL_LESSONS = PATHS.reduce((n, p) => n + p.totalLessons, 0);

const ICONS: Record<string, (p: { className?: string }) => React.ReactNode> = {
  "gita-18-days": LearnIcon,
  "what-is-karma": KarmaIcon,
  "yoga-philosophy": MeditateIcon,
  "ramayana-stories": BowIcon,
  "stories-of-the-gods": LampIcon,
};

// The Gita goes one chapter a day; the other courses are lessons or stories
const unit = (p: LearningPath) =>
  p.slug === "gita-18-days" ? "Day" : p.slug.includes("stories") ? "Story" : "Lesson";

export default function LearnPage() {
  const { progress } = useProgress();
  const doneIn = (p: LearningPath) => progress[p.slug] ?? [];
  const nextIn = (p: LearningPath) => p.lessons.findIndex((_, i) => !doneIn(p).includes(i));
  const beads = PATHS.reduce((n, p) => n + Math.min(doneIn(p).length, p.totalLessons), 0);

  // Today's lesson: carry on with a course already started, otherwise begin the Gita
  const started = PATHS.find((p) => doneIn(p).length > 0 && nextIn(p) >= 0);
  const fresh = PATHS.find((p) => nextIn(p) >= 0);
  const todayPath = started ?? fresh ?? PATHS[0];
  const todayIndex = Math.max(0, nextIn(todayPath));
  const today = todayPath.lessons[todayIndex];

  return (
    <div className="pt-8">
      <div className="flex items-baseline justify-between gap-4">
        <h1 className="text-[1.75rem] font-medium leading-tight tracking-tight">Five minutes a day.</h1>
        <span className="shrink-0 font-mono text-[0.75rem] text-kajal-soft">{TOTAL_LESSONS} lessons</span>
      </div>
      <p className="mt-2 max-w-[44ch] text-[0.95rem] text-kajal-soft">
        Short lessons in plain words. Each one you finish adds a bead to your mala, a string of prayer beads.
      </p>

      {/* The one standout on Learn: today's lesson, Om on top and the words below, so the title
          keeps the full width at the biggest text */}
      <Link
        href={lessonHref(todayPath.slug, todayIndex)}
        className="glow-card mt-6 flex flex-col rounded-3xl p-[clamp(20px,1.25rem,28px)] transition-transform hover:border-kesar active:scale-[.98]"
      >
        <span className="-ml-1 self-start" aria-hidden="true">
          <Om size={64} />
        </span>
        <span className="mt-4 block text-[0.8125rem] text-kajal-soft">
          {started ? "Keep going" : "Today's lesson"} · 5 min
        </span>
        <span className="block break-words font-display text-[1.5rem] leading-tight">{today.title}</span>
        <span className="mt-1 block text-[0.875rem] text-kajal-soft">
          {todayPath.title} · {unit(todayPath)} {todayIndex + 1}
        </span>
        <span className="mt-5 inline-flex min-h-[clamp(48px,3rem,60px)] items-center gap-2 self-start rounded-full bg-kesar px-[clamp(20px,1.5rem,28px)] text-[clamp(16px,1rem,20px)] font-semibold text-on-kesar">
          <PlayIcon className="size-[clamp(18px,1.25rem,22px)]" />
          Start
        </span>
      </Link>

      <Mala done={beads} />

      <section aria-labelledby="courses-title" className="mt-10">
        <h2 id="courses-title" className={listLabel}>
          Courses
        </h2>
        <ul>
          {PATHS.map((p) => (
            <CourseRow key={p.slug} path={p} done={doneIn(p)} />
          ))}
        </ul>
      </section>

      <section id="read" aria-labelledby="read-title" className="mt-10 scroll-mt-6">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="read-title" className={listLabel}>
            Read the scriptures
          </h2>
          <span className="font-mono text-[0.75rem] text-kajal-soft">{TEXTS.length} texts</span>
        </div>
        <ul>
          {TEXTS.map((t) => (
            <HairlineRow key={t.id} href={`/read/${t.id}`} title={t.title} note={t.description} />
          ))}
        </ul>
        <div className="mt-6">
          <VerseFinder />
        </div>
      </section>
    </div>
  );
}

// A short string of beads: the ones you've earned glow gold
function Mala({ done }: { done: number }) {
  const shown = Math.min(TOTAL_LESSONS, Math.max(12, done + 6));
  return (
    <div className="mt-5 flex items-center gap-3" aria-label={`${done} of ${TOTAL_LESSONS} beads on your mala`}>
      <span className="shrink-0 font-mono text-[0.75rem] text-kajal-soft">Your mala</span>
      <span className="flex min-w-0 flex-1 gap-[3px] overflow-hidden" aria-hidden="true">
        {Array.from({ length: shown }, (_, i) => (
          <span
            key={i}
            className={`size-2.5 shrink-0 rounded-full ${
              i < done ? "bg-kesar" : "border border-sandal-edge"
            }`}
          />
        ))}
      </span>
      <span className="shrink-0 font-mono text-[0.75rem] text-kesar-deep">
        {done} {done === 1 ? "bead" : "beads"}
      </span>
    </div>
  );
}

// One course as a quiet hairline row with a thin progress line; its lessons live on the course page
function CourseRow({ path, done }: { path: LearningPath; done: number[] }) {
  const Icon = ICONS[path.slug] ?? LearnIcon;
  const count = Math.min(done.length, path.totalLessons);
  const finished = count >= path.totalLessons;
  const status = finished
    ? "Finished"
    : count > 0
      ? `${count} of ${path.totalLessons} done`
      : `${path.totalLessons} ${unit(path) === "Story" ? "stories" : `${unit(path).toLowerCase()}s`}`;

  return (
    <HairlineRow
      href={`/learn/${path.slug}`}
      lead={<span className={rowIcon}>{finished ? <CheckIcon className="size-5" /> : <Icon className="size-5" />}</span>}
      kicker={<span className={count > 0 && !finished ? "text-kesar-deep" : undefined}>{status}</span>}
      title={path.title}
      note={path.description}
      below={
        count > 0 && (
          <span className="mt-2 block h-[2px] overflow-hidden rounded-full bg-sandal-edge" aria-hidden="true">
            <span className="block h-full rounded-full bg-kesar" style={{ width: `${(count / path.totalLessons) * 100}%` }} />
          </span>
        )
      }
    />
  );
}
