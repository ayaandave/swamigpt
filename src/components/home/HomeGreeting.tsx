"use client";

import { useIsClient } from "@/lib/store";

const greeting = (hour: number) => (hour < 5 ? "Good night" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening");

// The top of the home screen: a greeting for the reader's own time of day, and one quiet line
// saying what SwamiGPT is (the page's heading, for search engines and screen readers too).
export function HomeGreeting() {
  const isClient = useIsClient();
  return (
    <header className="pt-6 sm:pt-10">
      <p aria-hidden={!isClient} className="min-h-[1.25em] font-deva text-[clamp(32px,2rem,48px)] leading-[1.25] text-kajal">
        {isClient ? `${greeting(new Date().getHours())}.` : " "}
      </p>
      <h1 className="mt-1 text-[1rem] leading-snug text-kajal-soft">Ask the scriptures anything.</h1>
    </header>
  );
}
