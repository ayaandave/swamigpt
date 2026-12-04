"use client";

import { feel } from "@/lib/haptics";
import { useEffect, useState } from "react";
import { COUNTS } from "@/lib/mantras";
import { markPractice } from "@/lib/practice";

// Say the mantra, then tap: a ring of beads fills as you go, like moving through a mala.
export function MantraCounter({ title }: { title: string }) {
  const [goal, setGoal] = useState<number>(COUNTS[0]);
  const [count, setCount] = useState(0);
  const done = count >= goal;
  const angle = Math.min(1, count / goal) * 360;

  // Counted from the latest value, so quick taps all count
  const tap = () => setCount((c) => Math.min(goal, c + 1));

  // A soft tick on phones for each count, and a double at the end
  useEffect(() => {
    if (!count) return;
    try {
      feel(count === goal ? "done" : "tick");
    } catch {}
    if (count === goal) markPractice(); // a full count is a day's practice
  }, [count, goal]);

  return (
    <section aria-label="Count your repetitions" className="mt-10 rounded-2xl bg-night px-6 py-8 text-center text-kajal">
      <h2 className="font-display text-[1.25rem] leading-tight">Count as you go</h2>
      <p className="mt-1 text-[0.95rem] text-kajal-soft">Say {title} once, then tap. A mala has 108 beads.</p>

      <div role="radiogroup" aria-label="How many times" className="mt-5 inline-flex rounded-full bg-night-soft p-1">
        {COUNTS.map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={goal === n}
            onClick={() => {
              setGoal(n);
              setCount(0);
            }}
            className={`min-h-11 min-w-16 rounded-xl px-4 text-[1rem] font-semibold ${
              goal === n ? "bg-flame text-kajal" : "text-kajal-soft hover:text-sandal"
            }`}
          >
            {n}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={tap}
        aria-label={done ? `Done: ${goal} of ${goal}` : `Count one. ${count} of ${goal} so far`}
        className="mx-auto mt-7 grid aspect-square w-full max-w-56 place-items-center rounded-full p-2 transition-transform active:scale-95"
        style={{ background: `conic-gradient(var(--flame) ${angle}deg, var(--sandal-edge) ${angle}deg)` }}
      >
        <span className="grid size-full place-items-center rounded-full bg-night">
          <span>
            <span className="block font-display text-[2.25rem] leading-none" aria-live="polite">
              {count}
            </span>
            <span className="mt-1 block text-[0.95rem] text-kajal-soft">{done ? "Complete" : `of ${goal} · tap`}</span>
          </span>
        </span>
      </button>

      {done ? (
        <p className="mt-6 font-display text-[1.1rem] leading-snug text-flame">
          Sit quietly for a moment before you get up.
        </p>
      ) : null}
      {count > 0 && (
        <button
          type="button"
          onClick={() => setCount(0)}
          className="mt-4 min-h-11 rounded-xl px-4 text-[0.95rem] font-semibold text-kajal-soft underline underline-offset-4 hover:text-sandal"
        >
          Start again
        </button>
      )}
    </section>
  );
}
