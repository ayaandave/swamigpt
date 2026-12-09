"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { lessonHref, unitOf, type LearningPath } from "@/lib/lessons";
import type { Verse } from "@/lib/scripture/types";
import { useProgress } from "@/lib/progress";
import { MalaCelebration } from "./MalaCelebration";
import { playChime } from "@/lib/sounds";
import { caption, whoSays } from "@/lib/scripture/who";
import { ListenButton } from "./ListenButton";
import { LessonAsk } from "./LessonAsk";
import { HairlineRow } from "./HairlineRow";
import { CheckIcon } from "./icons";

// One lesson of a path. The path's timeline (PathTimeline) is one tap back.
export function LessonView({ path, index, verse }: { path: LearningPath; index: number; verse?: Verse }) {
  const router = useRouter();
  const { progress, markDone } = useProgress();
  const done = progress[path.slug] ?? [];
  const [celebrating, setCelebrating] = useState(false);

  const lesson = path.lessons[index];
  const isDone = done.includes(index);
  const hasNext = index + 1 < path.lessons.length;
  const unit = unitOf(path);
  const spoken = [lesson.title, ...lesson.body, verse ? `${verse.source}. ${verse.translation}` : "", lesson.reflect].join(" ");

  const finish = () => {
    markDone(path.slug, index);
    setCelebrating(true);
    playChime(0.8); // rings as the bead lands on the string
  };

  return (
    <div className="pt-8">
      <Link href={`/learn/${path.slug}`} className="inline-flex min-h-11 items-center text-[0.95rem] font-semibold text-kesar-deep hover:underline">
        ← {path.title}
      </Link>

      <article className="mt-3">
        <p className="text-[0.8125rem] text-kajal-soft">
          {unit} {index + 1} of {path.lessons.length}
        </p>
        <h1 className="mt-1 break-words font-display text-[1.75rem] leading-tight">{lesson.title}</h1>

        <div className="mt-5">
          <ListenButton text={spoken} save label="Listen" compact />
        </div>

        <div className="mt-6 flex flex-col gap-5">
          {lesson.body.map((p, i) => (
            <p key={i} className="max-w-[62ch] text-[1.1rem] leading-[1.75]">
              {p}
            </p>
          ))}
        </div>
        {verse && <LessonVerse verse={verse} />}

        {/* A thought to keep, set apart by a thin gold line instead of a box */}
        <aside className="mt-10 border-l-2 border-kesar/60 pl-5">
          <p className="text-[0.8125rem] text-kajal-soft">Sit with this</p>
          <p className="mt-1 max-w-[40ch] font-deva text-[1.3rem] leading-[1.5]">{lesson.reflect}</p>
        </aside>

        <LessonAsk
          key={index}
          lesson={{
            title: lesson.title,
            text: [...lesson.body, verse ? `Verse: ${verse.source}: ${verse.translation}` : "", `Reflect: ${lesson.reflect}`]
              .filter(Boolean)
              .join("\n\n"),
          }}
        />

        <div className="mt-8">
          {isDone ? (
            <p className="flex min-h-14 items-center gap-2 font-semibold text-tulsi">
              <CheckIcon /> {unit} done
            </p>
          ) : (
            <button
              type="button"
              onClick={finish}
              className="inline-flex min-h-[clamp(48px,3rem,60px)] items-center gap-2 rounded-full bg-kesar px-[clamp(20px,1.5rem,28px)] text-[clamp(16px,1rem,20px)] font-semibold text-on-kesar hover:bg-kesar-deep hover:text-sandal"
            >
              <CheckIcon className="size-[clamp(18px,1.25rem,22px)]" /> Mark {unit.toLowerCase()} done
            </button>
          )}
        </div>

        <nav aria-label={`${unit === "Story" ? "Stories" : `${unit}s`} in this course`} className="mt-10 border-t border-sandal-edge">
          <ul>
            {hasNext && (
              <HairlineRow
                href={lessonHref(path.slug, index + 1)}
                kicker={`Next · ${unit} ${index + 2}`}
                title={path.lessons[index + 1].title}
              />
            )}
            {index > 0 && (
              <HairlineRow
                href={lessonHref(path.slug, index - 1)}
                kicker={`Previous · ${unit} ${index}`}
                title={path.lessons[index - 1].title}
              />
            )}
          </ul>
        </nav>
      </article>

      {celebrating && (
        <MalaCelebration
          total={path.lessons.length}
          done={done}
          fresh={index}
          onNext={
            hasNext
              ? () => {
                  setCelebrating(false);
                  router.push(lessonHref(path.slug, index + 1));
                }
              : undefined
          }
          onClose={() => setCelebrating(false)}
        />
      )}
    </div>
  );
}

// The lesson's verse on the page, no box: who says it, the Sanskrit, then the translation in Tiro,
// between two hairlines like the passage reader
function LessonVerse({ verse }: { verse: Verse }) {
  return (
    <figure className="m-0 mt-8 border-y border-sandal-edge py-7">
      <p className="text-[0.8125rem] text-kajal-soft">{whoSays(verse)}:</p>
      {verse.sanskrit && (
        <p lang="sa" className="mt-3 whitespace-pre-line break-words text-[1.2rem] leading-[1.8] text-kesar-deep">
          {verse.sanskrit}
        </p>
      )}
      <blockquote className="m-0 mt-4 max-w-[62ch] whitespace-pre-line break-words font-deva text-[1.35rem] leading-[1.6]">
        {verse.translation}
      </blockquote>
      {verse.plain && (
        <p className="mt-5 max-w-[62ch] text-[1.05rem] leading-[1.75] text-kajal-soft">
          <span className="font-medium text-kajal">In plain words: </span>
          {verse.plain}
        </p>
      )}
      <figcaption className="mt-3">
        <Link
          href={`/v/${encodeURIComponent(verse.id)}`}
          className="-mx-1 inline-flex min-h-11 max-w-full items-center gap-1.5 px-1 font-mono text-[0.75rem] text-kesar-deep underline-offset-4 [overflow-wrap:anywhere] hover:underline"
        >
          <span className="min-w-0">{caption(verse)}</span>
          <span aria-hidden="true">→</span>
          <span className="sr-only">(read the full passage)</span>
        </Link>
      </figcaption>
    </figure>
  );
}
