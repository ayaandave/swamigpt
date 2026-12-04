"use client";

import { useEffect, useState } from "react";
import { useSettings } from "@/lib/settings";
import { connectHealth, healthAvailable } from "@/lib/health";

// In the iPhone app only: save finished meditations to Apple Health as Mindful Minutes
export function AppleHealth() {
  const { appleHealth, update } = useSettings();
  const [available, setAvailable] = useState(false);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    let live = true;
    void healthAvailable().then((a) => live && setAvailable(a));
    return () => {
      live = false;
    };
  }, []);
  if (!available) return null;

  const set = async (on: boolean) => {
    setProblem("");
    if (on && !(await connectHealth())) {
      setProblem(
        "Apple Health didn't allow it. To turn it on, open the Health app, tap your picture, then Apps → SwamiGPT, and allow Mindful Minutes.",
      );
      update({ appleHealth: false });
      return;
    }
    update({ appleHealth: on });
  };

  return (
    <section className="mt-12">
      <h2 className="font-display text-[1.3rem]">Apple Health</h2>
      <p className="mt-1 text-[1rem] text-kajal-soft">
        Save the minutes you meditate and breathe to Apple Health as Mindful Minutes. SwamiGPT never reads your
        health data.
      </p>
      {!appleHealth && (
        <p className="mt-2 text-[0.95rem] text-kajal-soft">
          When you tap Turn on, Apple Health will ask. Turn on Mindful Minutes, then tap Allow.
        </p>
      )}
      <button
        type="button"
        role="switch"
        aria-checked={appleHealth}
        onClick={() => void set(!appleHealth)}
        className={`mt-4 min-h-14 rounded-xl px-6 font-semibold ${appleHealth ? "bg-tulsi text-sandal" : "border border-kajal"}`}
      >
        {appleHealth ? "On" : "Turn on"}
      </button>
      {problem && <p className="mt-3 text-[1rem] text-kumkum">{problem}</p>}
    </section>
  );
}
