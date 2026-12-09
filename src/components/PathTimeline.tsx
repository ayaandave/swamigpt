"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { lessonHref, unitOf, type LearningPath } from "@/lib/lessons";
import { useProgress } from "@/lib/progress";
import { useIsClient } from "@/lib/store";
import { MalaRing } from "./MalaRing";
import { HairlineRow, listLabel } from "./HairlineRow";
import { CheckIcon, PlayIcon } from "./icons";

// A lesson's number in a round outline, the same size as a row icon
const bead =
  "flex size-[clamp(44px,2.75rem,52px)] shrink-0 items-center justify-center rounded-full border font-mono text-[0.875rem]";

// A course page: the mala of its lessons is the one standout, then the lessons as quiet hairline rows.
export function PathTimeline({ path }: { path: LearningPath }) {
  const router = useRouter();
  const { progress } = useProgress();
  const isClient = useIsClient();
  const done = progress[path.slug] ?? [];
  const next = path.lessons.findIndex((_, i) => !done.includes(i));
  const finished = next === -1;
  // Progress lives in this browser, so "up next" is only known after the page loads there
  const upNext = isClient && !finished ? next : -1;
  const unit = unitOf(path);

  return (
    <div className="pt-8">
      <Link href="/learn" className="inline-flex min-h-11 items-center text-[0.95rem] font-semibold text-kesar-deep hover:underline">
        ← Learn
      </Link>

      <header className="mt-3">
        <p className="text-[0.8125rem] text-kajal-soft">{path.forWhom}</p>
        <h1 className="mt-1 break-words font-display text-[1.75rem] leading-tight">{path.title}</h1>
        <p className="mt-2 max-w-[44ch] text-[0.95rem] text-kajal-soft">{path.description}</p>
      </header>

      <div className="mt-6 flex flex-col items-center text-center">
        <MalaRing
          total={path.lessons.length}
          done={done}
          size={190}
          interactive
          onBead={(i) => router.push(lessonHref(path.slug, i))}
        />
        <p className="text-[0.8125rem] text-kajal-soft">Spin the mala, or tap a bead to open its lesson</p>
        {isClient && (
          <Link
            href={lessonHref(path.slug, finished ? 0 : next)}
            className="mt-5 inline-flex min-h-[clamp(48px,3rem,60px)] items-center gap-2 rounded-full bg-kesar px-[clamp(20px,1.5rem,28px)] text-[clamp(16px,1rem,20px)] font-semibold text-on-kesar hover:bg-kesar-deep hover:text-sandal"
          >
            <PlayIcon className="size-[clamp(18px,1.25rem,22px)]" />
            {finished ? "Start again" : done.length === 0 ? `Start ${unit.toLowerCase()} 1` : `Continue: ${unit.toLowerCase()} ${next + 1}`}
          </Link>
        )}
      </div>

      <section aria-labelledby="lessons-title" className="mt-10">
        <h2 id="lessons-title" className={listLabel}>
          {unit === "Story" ? "Stories" : `${unit}s`}
        </h2>
        <ol>
          {path.lessons.map((lesson, i) => {
            const isDone = isClient && done.includes(i);
            const isNext = i === upNext;
            return (
              <HairlineRow
                key={i}
                href={lessonHref(path.slug, i)}
                current={isNext}
                lead={
                  <span
                    aria-hidden="true"
                    className={`${bead} ${
                      isNext ? "border-kesar text-kesar-deep" : isDone ? "border-sandal-edge text-kesar-deep" : "border-sandal-edge text-kajal-soft"
                    }`}
                  >
                    {isDone ? <CheckIcon className="size-5" /> : i + 1}
                  </span>
                }
                kicker={
                  <span className={isNext ? "text-kesar-deep" : undefined}>
                    {unit} {i + 1}
                    {isDone && " · done"}
                    {isNext && " · up next"}
                  </span>
                }
                title={lesson.title}
              />
            );
          })}
        </ol>
      </section>
    </div>
  );
}
