"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getSettings, updateSettings, useSettings } from "@/lib/settings";
import { supabase, useAuth } from "@/lib/supabase";

type Note = { id: string; note: string };

// Settings → "What Swami remembers": the notes kept about this account (lib/memory.ts), each one
// deletable, plus the switch. Signed in only, since notes live with the account.
export function SwamiMemory() {
  const { user } = useAuth();
  const userId = user?.id;
  const s = useSettings();
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [problem, setProblem] = useState("");
  const [confirmAll, setConfirmAll] = useState(false);

  useEffect(() => {
    let live = true;
    const sb = supabase();
    if (!userId || !sb) return;
    void sb
      .from("memories")
      .select("id, note")
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (!live) return;
        if (error) setProblem("Couldn't load what Swami remembers. Please try again later.");
        else setNotes((data as Note[] | null) ?? []);
      });
    return () => {
      live = false;
    };
  }, [userId]);

  if (!userId) return null;
  const child = s.ageGroup === "under13";

  const forget = async (ids: string[]) => {
    const sb = supabase();
    if (!sb || !notes) return;
    setProblem("");
    const { error } = await sb.from("memories").delete().in("id", ids);
    if (error) setProblem("Couldn't forget that. Please try again.");
    else setNotes(notes.filter((n) => !ids.includes(n.id)));
    setConfirmAll(false);
  };

  return (
    <section className="mt-12" aria-labelledby="memory-title">
      <h2 id="memory-title" className="font-display text-[1.3rem]">
        What Swami remembers
      </h2>
      {child ? (
        <p className="mt-1 text-[1rem] text-kajal-soft">Swami doesn&apos;t keep notes for children under 13.</p>
      ) : (
        <>
          <div className="mt-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-[1.1rem] font-semibold">Remember things about me</p>
              <p className="text-[0.95rem] text-kajal-soft">
                Swami keeps short notes, like &ldquo;has a big exam in May&rdquo;, so later answers fit your life. Never
                names or contact details.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={s.memory}
              aria-label="Remember things about me"
              onClick={() => s.update({ memory: !s.memory })}
              className={`min-h-12 shrink-0 rounded-xl px-6 font-semibold ${s.memory ? "bg-tulsi text-sandal" : "border border-kajal"}`}
            >
              {s.memory ? "On" : "Off"}
            </button>
          </div>
          {!s.memory && (
            <p className="mt-2 text-[0.95rem] text-kajal-soft">
              Off: Swami saves nothing new{notes?.length ? " and doesn\u2019t use the notes below" : ""}.
            </p>
          )}
          {notes && notes.length > 0 && (
            <>
              <ul className="mt-4 grid gap-2">
                {notes.map((n) => (
                  <li
                    key={n.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-sandal-edge bg-sandal-deep px-4 py-2"
                  >
                    <span className="text-[1rem]">{n.note}</span>
                    <button
                      type="button"
                      onClick={() => void forget([n.id])}
                      aria-label={`Forget: ${n.note}`}
                      className="min-h-11 shrink-0 rounded-xl border border-sandal-edge px-3 text-[0.9rem] font-medium hover:border-kajal"
                    >
                      Forget
                    </button>
                  </li>
                ))}
              </ul>
              {confirmAll ? (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-[1rem]">{notes.length === 1 ? "Forget this note?" : `Forget all ${notes.length} notes?`} This can&apos;t be undone.</span>
                  <button
                    type="button"
                    onClick={() => void forget(notes.map((n) => n.id))}
                    className="min-h-11 rounded-xl bg-kumkum px-4 font-semibold text-sandal"
                  >
                    Forget all
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmAll(false)}
                    className="min-h-11 rounded-xl border border-sandal-edge px-4 font-medium"
                  >
                    Keep them
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmAll(true)}
                  className="mt-3 min-h-11 rounded-xl border border-sandal-edge px-4 text-[0.95rem] font-medium hover:border-kajal"
                >
                  Forget everything
                </button>
              )}
            </>
          )}
          {notes && notes.length === 0 && s.memory && (
            <p className="mt-3 text-[0.95rem] text-kajal-soft">Nothing yet. Notes appear here as you talk with Swami.</p>
          )}
        </>
      )}
      {problem && <p className="mt-3 text-[1rem] text-kumkum">{problem}</p>}
    </section>
  );
}

// Under an answer, once ever: tells them Swami kept a note, and where to see it
export function MemoryNotice({ notes }: { notes: string[] }) {
  const [show] = useState(() => !getSettings().memoryNoticeSeen);
  useEffect(() => {
    if (show) updateSettings({ memoryNoticeSeen: true });
  }, [show]);
  if (!show) return null;
  return (
    <p className="rounded-2xl border border-sandal-edge px-4 py-3 text-[0.95rem] text-kajal-soft">
      <span className="font-semibold text-kajal">Swami will remember: </span>
      {notes.join("; ")}.{" "}
      <Link href="/settings#memory-title" className="font-semibold text-kesar-deep underline underline-offset-2">
        See or change this
      </Link>
    </p>
  );
}
