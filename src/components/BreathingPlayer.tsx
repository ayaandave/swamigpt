"use client";

import { feel } from "@/lib/haptics";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LENGTHS, MOODS, PATTERNS, SCIENCE, saveCheckin, useCheckins, type Pattern } from "@/lib/breathing";
import { logSession } from "@/lib/meditation-log";
import { track } from "@/lib/events";
import { BackIcon, PauseIcon, PlayIcon } from "./icons";

type Step = "before" | "breathe" | "after" | "result";

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const moodLabel = (v: number) => MOODS.find((m) => m.value === v)?.label ?? "";

// Where in the pattern we are, given the seconds since starting
function phaseAt(pattern: Pattern, elapsed: number) {
  const cycle = pattern.phases.reduce((n, p) => n + p.secs, 0);
  let t = elapsed % cycle;
  for (const [i, p] of pattern.phases.entries()) {
    if (t < p.secs) return { index: i, phase: p, left: p.secs - t };
    t -= p.secs;
  }
  return { index: 0, phase: pattern.phases[0], left: pattern.phases[0].secs };
}

// Calm breathing: how do you feel → breathe with the orb → how do you feel now → what changed.
// Everything stays on this device; only a count with the change (never the mood itself) is sent.
export function BreathingPlayer() {
  const [patternId, setPatternId] = useState<Pattern["id"]>("calm");
  const [minutes, setMinutes] = useState<(typeof LENGTHS)[number]>(2);
  const [step, setStep] = useState<Step>("before");
  const [before, setBefore] = useState<number | null>(null);
  const [after, setAfter] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const started = useRef(0); // when the current run began, minus time already done
  const orbRef = useRef<HTMLDivElement>(null);
  const [frozen, setFrozen] = useState<string | null>(null); // the circle's size when paused
  const checkins = useCheckins();

  const pattern = PATTERNS.find((p) => p.id === patternId) ?? PATTERNS[0];
  const total = minutes * 60;

  // The clock: measured from a start time, so it stays right even if a frame is skipped
  useEffect(() => {
    if (!running) return;
    started.current = performance.now() - elapsed * 1000;
    const id = setInterval(() => {
      const e = (performance.now() - started.current) / 1000;
      if (e >= total) {
        // Stop the clock at once: a slow phone can tick again before React re-renders, which
        // used to log the session twice (double totals and two Apple Health entries)
        clearInterval(id);
        setElapsed(total);
        setRunning(false);
        logSession(minutes);
        setStep("after");
      } else setElapsed(e);
    }, 100);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restarts only when started or paused
  }, [running]);

  const begin = (mood: number | null) => {
    setBefore(mood);
    setElapsed(0);
    setStep("breathe");
    setRunning(true);
  };

  const finish = (mood: number | null) => {
    setAfter(mood);
    if (before && mood) saveCheckin({ at: new Date().toISOString(), pattern: patternId, before, after: mood });
    track("breathing_completed", { pattern: patternId, minutes, lift: before && mood ? mood - before : 0 });
    setStep("result");
  };

  const { phase, left, index: phaseIndex } = phaseAt(pattern, elapsed);
  // A soft tap each time the breath turns (in, hold, out), so it can be followed with eyes closed
  useEffect(() => {
    if (running && elapsed > 0.05) feel();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the phase changes
  }, [phaseIndex, running]);
  // The circle starts small, so the first breath in visibly grows it, and each phase moves it to its
  // own size over the time left in that phase (so after a pause it stays in step with the words)
  const moving = running && elapsed > 0.05;
  const paused = !running && elapsed > 0 && elapsed < total;
  const scale = moving ? phase.scale : 0.72;
  const orbStyle =
    paused && frozen
      ? { transform: frozen, transitionDuration: "0ms" }
      : { transform: `scale(${scale})`, transitionDuration: `${(moving ? left : 0.6) * 1000}ms` };
  const haloStyle = {
    transform: `scale(${moving ? 0.9 + (phase.scale - 0.72) * 0.7 : 0.9})`,
    opacity: moving ? 0.6 + (phase.scale - 0.72) * 1.4 : 0.6,
    transitionDuration: orbStyle.transitionDuration,
  };
  const lifted = checkins.filter((c) => c.after > c.before).length;

  return (
    <div className="flex min-h-[calc(100dvh-8rem)] flex-col">
      <div className="flex items-center justify-between pt-4">
        <Link
          href="/meditate"
          className="flex min-h-11 items-center gap-1 rounded-full border border-sandal-edge pl-2 pr-4 text-[0.9rem] font-medium hover:border-kajal-soft"
        >
          <BackIcon className="size-5" />
          {step === "breathe" ? "End" : "Meditate"}
        </Link>
        <span className="rounded-full border border-kesar/50 px-3 py-1 font-mono text-[0.72rem] text-kesar-deep">
          Backed by research
        </span>
      </div>

      {step === "before" && (
        <div className="arrive mx-auto flex w-full max-w-md flex-col pt-8">
          <h1 className="text-[1.6rem] font-medium leading-tight tracking-tight">Calm breathing</h1>
          <p className="mt-2 text-[1rem] text-kajal-soft">
            Breathe with the gold circle. Slow breathing is one of the best-studied ways to calm your body.
          </p>

          <fieldset className="mt-7">
            <legend className="mb-2 text-[0.95rem] font-semibold">Choose a way to breathe</legend>
            <div className="flex flex-col gap-2">
              {PATTERNS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={patternId === p.id}
                  onClick={() => setPatternId(p.id)}
                  className={`min-h-16 rounded-2xl border px-4 py-3 text-left ${
                    patternId === p.id ? "border-kesar bg-sandal-deep" : "border-sandal-edge hover:border-kesar/60"
                  }`}
                >
                  <span className="block text-[1.05rem] font-semibold">{p.title}</span>
                  <span className="block text-[0.9rem] text-kajal-soft">{p.short}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="mt-5">
            <legend className="mb-2 text-[0.95rem] font-semibold">How long?</legend>
            <div className="grid grid-cols-2 gap-2">
              {LENGTHS.map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={minutes === m}
                  onClick={() => setMinutes(m)}
                  className={`min-h-12 rounded-2xl border text-[1.05rem] font-semibold ${
                    minutes === m ? "border-kesar bg-sandal-deep text-kesar-deep" : "border-sandal-edge hover:border-kesar/60"
                  }`}
                >
                  {m} minutes
                </button>
              ))}
            </div>
          </fieldset>

          <MoodPicker title="How do you feel right now?" onPick={begin} skipLabel="Skip and start" />
          <Science pattern={pattern} />
        </div>
      )}

      {step === "breathe" && (
        <div className="relative flex flex-1 flex-col items-center justify-center px-4 py-6 text-center">
          <p className="font-mono text-[0.75rem] text-kajal-soft">{pattern.title}</p>
          <h1 className="mt-1 text-[1.6rem] font-medium tracking-tight" aria-live="polite">
            {running ? phase.label : "Paused"}
          </h1>
          <p className="mt-1 font-mono text-[1rem] tabular-nums text-kesar-deep" aria-hidden="true">
            {running ? Math.ceil(left) : ""}
          </p>

          <div className="relative mt-10 mb-4 flex size-[15rem] items-center justify-center sm:size-[19rem]" aria-hidden="true">
            <div style={haloStyle} className="orb-halo" />
            <div ref={orbRef} style={orbStyle} className="orb orb-still orb-glow size-full" />
          </div>

          <p className="mt-8 font-mono text-[0.8rem] tabular-nums text-kajal-soft">
            {fmt(Math.min(elapsed, total))} / {fmt(total)}
          </p>
          <button
            type="button"
            onClick={() => {
              // Pausing holds the circle where it is; continuing moves on from there
              if (running && orbRef.current) setFrozen(getComputedStyle(orbRef.current).transform);
              setRunning(!running);
            }}
            aria-label={running ? "Pause" : "Continue"}
            className="mt-6 flex size-16 items-center justify-center rounded-full bg-kajal text-sandal hover:opacity-90"
          >
            {running ? <PauseIcon /> : <PlayIcon />}
          </button>
          <p className="mt-6 max-w-[34ch] text-[0.85rem] text-kajal-soft">
            If you feel dizzy, stop and breathe normally.
          </p>
        </div>
      )}

      {step === "after" && (
        <div className="arrive mx-auto flex w-full max-w-md flex-col pt-10">
          <h1 className="text-[1.6rem] font-medium leading-tight tracking-tight">Well done.</h1>
          <p className="mt-2 text-[1rem] text-kajal-soft">
            {minutes} minutes of {pattern.title.toLowerCase()}. Take one normal breath.
          </p>
          <MoodPicker title="How do you feel now?" onPick={finish} skipLabel="Skip" />
        </div>
      )}

      {step === "result" && (
        <div className="arrive mx-auto flex w-full max-w-md flex-col pt-10">
          <h1 className="text-[1.6rem] font-medium leading-tight tracking-tight">
            {before && after
              ? after > before
                ? "You're calmer than when you started."
                : after === before
                  ? "You held steady."
                  : "Some days are harder. You still showed up."
              : "Om shanti."}
          </h1>
          {before && after ? (
            <p className="mt-3 text-[1.05rem]">
              Before: <strong>{moodLabel(before)}</strong> → After: <strong className="text-kesar-deep">{moodLabel(after)}</strong>
            </p>
          ) : null}
          {checkins.length >= 3 && (
            <p className="mt-3 text-[0.95rem] text-kajal-soft">
              You felt calmer after {lifted} of your last {checkins.length} breathing sessions.
            </p>
          )}
          <div className="mt-8 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                setBefore(null);
                setAfter(null);
                setElapsed(0);
                setStep("before");
              }}
              className="min-h-14 rounded-2xl border border-sandal-edge px-4 text-[1.05rem] font-semibold hover:border-kesar"
            >
              Again
            </button>
            <Link
              href="/meditate"
              className="flex min-h-14 items-center justify-center rounded-2xl bg-kesar px-4 text-[1.05rem] font-semibold text-on-kesar hover:bg-kesar-deep hover:text-sandal"
            >
              Done
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

function MoodPicker({ title, onPick, skipLabel }: { title: string; onPick: (v: number | null) => void; skipLabel: string }) {
  return (
    <fieldset className="mt-7">
      <legend className="mb-2 text-[0.95rem] font-semibold">{title}</legend>
      <div className="grid grid-cols-5 gap-1.5">
        {MOODS.map((m) => (
          <button
            key={m.value}
            type="button"
            onClick={() => onPick(m.value)}
            className="flex min-h-16 flex-col items-center justify-center rounded-2xl border border-sandal-edge px-1 text-center text-[0.8rem] font-semibold leading-tight hover:border-kesar hover:bg-sandal-deep"
          >
            {m.label}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => onPick(null)}
        className="mt-3 min-h-11 w-full text-[0.95rem] font-semibold text-kajal-soft underline underline-offset-4 hover:text-kajal"
      >
        {skipLabel}
      </button>
    </fieldset>
  );
}

function Science({ pattern }: { pattern: Pattern }) {
  return (
    <details className="mt-8 mb-6 rounded-2xl border border-sandal-edge bg-sandal-deep px-5 py-4">
      <summary className="min-h-11 cursor-pointer content-center text-[1rem] font-semibold">Why it works</summary>
      <div className="mt-2 flex flex-col gap-3 text-[0.95rem] leading-relaxed">
        {SCIENCE[pattern.id].map((p) => (
          <p key={p}>{p}</p>
        ))}
        <p className="text-kajal-soft">{SCIENCE.tradition}</p>
        <ul className="flex flex-col text-[0.8rem] text-kajal-soft">
          {SCIENCE.sources.map((s) => (
            <li key={s.href}>
              <a href={s.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center underline underline-offset-2 hover:text-kajal">
                {s.label}
              </a>
            </li>
          ))}
        </ul>
        <p className="text-[0.8rem] text-kajal-soft">A calming practice, not medical treatment.</p>
      </div>
    </details>
  );
}
