"use client";

import { useOverlayTurn } from "@/lib/overlay-queue";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useFocusTrap } from "@/lib/focus-trap";
import { getSettings, useSettings, type Focus } from "@/lib/settings";
import { INTRO_MS } from "@/lib/intro";
import { isNativeApp } from "@/lib/native";
import { PLUS, plusSold } from "@/lib/plus";
import { PHONE, PLUS_PRICES, WELCOME_FOCUS, shouldShowWelcome } from "@/lib/welcome";
import { rememberReturn } from "@/lib/after-login";
import { useAuth } from "@/lib/supabase";
import { track } from "@/lib/events";
import { Om } from "./Om";
import { OmMark } from "./OmMark";
import { PlusPlans } from "./PlusPlans";

// The welcome slideshow (when it shows: lib/welcome.ts). Swipe or tap Next through what SwamiGPT
// does, each screen with a small real-looking demo that moves while it's on screen; then "What
// brings you here?"; then Plus, which is always one tap to skip. Skip is on every screen.

type SlideId = "welcome" | "ask" | "practice" | "grow" | "focus" | "plus";

const reduced = () => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export function WelcomeSlides() {
  const path = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!shouldShowWelcome(getSettings(), window.location.pathname, isNativeApp(), matchMedia(PHONE).matches)) return;
    // After the opening animation, so the two never overlap
    const wait = document.documentElement.dataset.intro ? INTRO_MS : 0;
    const t = setTimeout(() => setOpen(true), wait);
    return () => clearTimeout(t);
  }, []);

  // Holds the one overlay turn while it shows, so nothing opens on top of it (lib/overlay-queue)
  const shown = useOverlayTurn("welcome", open);
  if (!shown) return null;
  return <Slides path={path} onClose={() => setOpen(false)} />;
}

function Slides({ path, onClose }: { path: string; onClose: () => void }) {
  const { focus, update } = useSettings();
  const slides: SlideId[] = ["welcome", "ask", "practice", "grow", "focus", ...(plusSold() ? (["plus"] as const) : [])];
  const [index, setIndex] = useState(0);
  const track_ = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  useFocusTrap(box, true);
  const slide = slides[index];
  const isLast = index === slides.length - 1;

  const finish = (how: "completed" | "skipped" | "plus") => {
    update({ welcomeDone: true });
    track("welcome_finished", { how, slide });
    onClose();
  };

  // Leaving the page from inside (Plus → make an account): they've seen it all, so it's done
  const startPath = useRef(path);
  useEffect(() => {
    if (path !== startPath.current) finish("plus");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  // The page behind stays still
  useEffect(() => {
    const html = document.documentElement;
    const was = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = was;
    };
  }, []);

  useEffect(() => {
    track("welcome_slide_viewed", { slide });
    if (slide === "plus") track("paywall_viewed", { surface: "welcome" });
  }, [slide]);

  const goTo = (i: number) => {
    const el = track_.current;
    if (!el) return;
    el.scrollTo({ left: i * el.clientWidth, behavior: reduced() ? "auto" : "smooth" });
  };
  const next = () => (isLast ? finish("completed") : goTo(index + 1));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish("skipped");
      if (e.key === "ArrowRight") goTo(Math.min(index + 1, slides.length - 1));
      if (e.key === "ArrowLeft") goTo(Math.max(index - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const onScroll = () => {
    const el = track_.current;
    if (!el || !el.clientWidth) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== index) setIndex(i);
  };

  const pick = (f: Focus) => {
    update({ focus: f });
    track("welcome_focus_picked", { focus: f });
  };

  const nextLabel = slide === "plus" ? "Continue free" : slide === "focus" && !focus ? "Skip this" : isLast ? "Start" : "Next";

  return (
    <div
      ref={box}
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to SwamiGPT"
      className="fixed inset-0 z-[55] flex flex-col bg-sandal pb-[max(1rem,env(safe-area-inset-bottom))] pt-[env(safe-area-inset-top)] text-kajal"
    >
      <div className="flex h-14 shrink-0 items-center justify-between px-4">
        <span className="font-mono text-[0.75rem] uppercase tracking-[0.14em] text-kajal-soft">
          {index + 1} of {slides.length}
        </span>
        {slide === "plus" ? (
          <button
            type="button"
            onClick={() => finish("completed")}
            aria-label="Close"
            className="flex size-11 items-center justify-center rounded-full text-[1.3rem] text-kajal-soft hover:bg-sandal-deep hover:text-kajal"
          >
            ✕
          </button>
        ) : (
          <button
            type="button"
            onClick={() => finish("skipped")}
            className="flex min-h-11 items-center rounded-full px-4 text-[0.95rem] font-semibold text-kajal-soft hover:bg-sandal-deep hover:text-kajal"
          >
            Skip
          </button>
        )}
      </div>

      <div
        ref={track_}
        onScroll={onScroll}
        className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {slides.map((id, i) => (
          <section
            key={id}
            aria-hidden={i !== index}
            inert={i !== index}
            className="flex w-full shrink-0 snap-center snap-always flex-col overflow-y-auto px-6 pb-4"
          >
            {/* my-auto centres it up and down when there's room, and lets it scroll when there isn't */}
            <div className="my-auto flex w-full flex-col items-center">
            {id === "welcome" && <WelcomeSlide />}
            {/* Keyed on whether it's showing, so each demo starts fresh every time it comes into view */}
            {id === "ask" && <AskSlide key={String(i === index)} active={i === index} />}
            {id === "practice" && <PracticeSlide key={String(i === index)} active={i === index} />}
            {id === "grow" && <GrowSlide key={String(i === index)} active={i === index} />}
            {id === "focus" && <FocusSlide value={focus} onPick={pick} />}
            {id === "plus" && <PlusSlide />}
            </div>
          </section>
        ))}
      </div>

      <div className="flex shrink-0 flex-col items-center gap-4 px-6 pt-3">
        <div className="flex gap-2" aria-hidden="true">
          {slides.map((id, i) => (
            <span
              key={id}
              className={`h-2 rounded-full transition-all duration-300 ${i === index ? "w-6 bg-kesar" : "w-2 bg-sandal-edge"}`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={next}
          className={`flex min-h-14 w-full max-w-md items-center justify-center rounded-2xl px-6 text-[1.1rem] font-bold ${
            slide === "plus"
              ? "border-2 border-sandal-edge text-kajal hover:border-kajal-soft"
              : "bg-kesar text-on-kesar hover:bg-kesar-deep hover:text-sandal"
          }`}
        >
          {nextLabel}
        </button>
      </div>
    </div>
  );
}

// ——— The screens ———

function Heading({ title, line }: { title: string; line: string }) {
  return (
    <div className="max-w-md text-center">
      <h2 className="font-display text-[1.7rem] leading-[1.15] tracking-tight">{title}</h2>
      <p className="mt-2 text-[1rem] leading-[1.5] text-kajal-soft">{line}</p>
    </div>
  );
}

// A phone-shaped window around each demo, so it reads as "this is the app"
function Screen({ children }: { children: React.ReactNode }) {
  return (
    <div
      aria-hidden="true"
      className="relative mb-6 mt-2 flex h-[min(21rem,46dvh)] w-full max-w-[18rem] shrink-0 flex-col overflow-hidden rounded-[2rem] border-2 border-sandal-edge bg-sandal-deep p-4 shadow-[0_0_40px_-12px_var(--glow,rgba(227,179,65,0.35))]"
    >
      <span className="mx-auto mb-3 h-1.5 w-16 shrink-0 rounded-full bg-sandal-edge" />
      {children}
    </div>
  );
}

function WelcomeSlide() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6">
      <Om size={150} hero />
      <Heading
        title="Calm answers from the real Hindu scriptures"
        line="Bring any worry or question. Swami answers with what Krishna, the Upanishads and Vivekananda actually said."
      />
      <p className="text-[0.95rem] text-kajal-soft">Swipe to see what you can do →</p>
    </div>
  );
}

const ANSWER =
  "That pressure is real. But today, only the studying is in your hands, not the result. Krishna says:";
const QUOTE = "Thy business is with the action only, never with its fruits.";

// Types out like a real answer while the screen is showing (all at once for reduced motion)
function useTyping(text: string, active: boolean, speed = 28) {
  const [n, setN] = useState(() => (reduced() ? text.length : 0));
  useEffect(() => {
    if (!active || reduced()) return;
    let i = 0;
    const start = setTimeout(() => {
      const t = setInterval(() => {
        i += 1;
        setN(i);
        if (i >= text.length) clearInterval(t);
      }, speed);
      cleanup = () => clearInterval(t);
    }, 700);
    let cleanup = () => {};
    return () => {
      clearTimeout(start);
      cleanup();
    };
  }, [text, active, speed]);
  return text.slice(0, n);
}

function AskSlide({ active }: { active: boolean }) {
  const typed = useTyping(ANSWER, active);
  const done = typed.length === ANSWER.length;
  return (
    <>
      <Screen>
        <p className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-kesar px-3 py-2 text-[0.85rem] font-medium text-on-kesar">
          I&apos;m stressed about my exams
        </p>
        <p className="mt-3 min-h-[4.5rem] text-[0.85rem] leading-[1.5]">
          {typed}
          {!done && <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-kesar align-middle" />}
        </p>
        <div
          className={`mt-1 rounded-xl border-l-2 border-kesar bg-sandal px-3 py-2 transition-all duration-700 ${
            done ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
          }`}
        >
          <p className="font-display text-[0.9rem] italic leading-snug">“{QUOTE}”</p>
          <p className="mt-2 text-[0.75rem] font-semibold text-kesar-deep">✓ From the scripture library</p>
        </div>
        <p
          className={`mt-3 w-fit rounded-full border border-sandal-edge px-3 py-1 text-[0.75rem] transition-opacity delay-500 duration-700 ${
            done ? "opacity-100" : "opacity-0"
          }`}
        >
          Try: 2-minute calm breathing
        </p>
      </Screen>
      <Heading
        title="Bring any worry"
        line="Exams, family, the future, big questions. Every quote is real, from the scriptures, never made up."
      />
    </>
  );
}

const BEADS = 18;
const BREATH_MS = 5000;

function PracticeSlide({ active }: { active: boolean }) {
  // The same 5-in, 5-out breath and the same glowing orb as Meditate → Calm breathing
  // (BreathingPlayer: .orb.orb-glow and .orb-halo, small at 0.72, full size breathing in)
  const [inhale, setInhale] = useState(false);
  const [bead, setBead] = useState(0);
  useEffect(() => {
    if (!active || reduced()) return;
    const first = setTimeout(() => setInhale(true), 50);
    const breath = setInterval(() => setInhale((v) => !v), BREATH_MS);
    const mala = setInterval(() => setBead((b) => b + 1), 900);
    return () => {
      clearTimeout(first);
      clearInterval(breath);
      clearInterval(mala);
    };
  }, [active]);

  const size = inhale ? 1 : 0.72;
  const ms = `${BREATH_MS}ms`;
  return (
    <>
      <Screen>
        <div className="flex flex-1 flex-col items-center justify-center">
          <p className="text-[0.95rem] font-medium tracking-tight">{inhale ? "Breathe in" : "Breathe out"}</p>
          <div className="relative mt-4 flex size-28 items-center justify-center">
            <div
              className="orb-halo"
              style={{ transform: `scale(${0.9 + (size - 0.72) * 0.7})`, opacity: 0.6 + (size - 0.72) * 1.4, transitionDuration: ms }}
            />
            <div className="orb orb-still orb-glow size-full" style={{ transform: `scale(${size})`, transitionDuration: ms }} />
          </div>
        </div>
        <div className="relative mt-3 rounded-xl bg-sandal px-3 py-2">
          <div className="flex items-center justify-between text-[0.75rem]">
            <span className="font-semibold">Om Namah Shivaya</span>
            <span className="font-mono text-kesar-deep">{(bead % 108) + 1} / 108</span>
          </div>
          <div className="mt-2 flex justify-between">
            {Array.from({ length: BEADS }, (_, i) => (
              <span
                key={i}
                className={`size-2.5 rounded-full transition-colors duration-300 ${
                  i <= bead % BEADS ? "bg-kesar" : "border border-sandal-edge"
                }`}
              />
            ))}
          </div>
        </div>
      </Screen>
      <Heading
        title="Feel calmer in 2 minutes"
        line="Guided breathing, short meditations, and mantras with a mala that counts for you."
      />
    </>
  );
}

function GrowSlide({ active }: { active: boolean }) {
  const [filled, setFilled] = useState(reduced);
  useEffect(() => {
    if (!active || reduced()) return;
    const t = setTimeout(() => setFilled(true), 400);
    return () => clearTimeout(t);
  }, [active]);

  const card = "rounded-xl bg-sandal px-3 py-2.5 transition-all duration-700";
  const show = (delay: number) => ({
    className: filled ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0",
    style: { transitionDelay: `${delay}ms` },
  });

  return (
    <>
      <Screen>
        <div className="flex flex-col gap-2.5">
          <div className={`${card} ${show(0).className}`} style={show(0).style}>
            <p className="font-mono text-[0.75rem] uppercase tracking-[0.12em] text-kesar-deep">Today&apos;s verse</p>
            <p className="mt-1 font-display text-[0.85rem] italic leading-snug">“{QUOTE}”</p>
          </div>
          <div className={`${card} ${show(250).className}`} style={show(250).style}>
            <p className="text-[0.85rem] font-semibold">The Gita in 18 days</p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sandal-edge">
              <div
                className="h-full rounded-full bg-kesar transition-[width] delay-700 duration-1000"
                style={{ width: filled ? `${(3 / 18) * 100}%` : "0%" }}
              />
            </div>
            <p className="mt-1 text-[0.75rem] text-kajal-soft">3 of 18 done</p>
          </div>
          <div className={`${card} ${show(500).className}`} style={show(500).style}>
            <p className="text-[0.75rem] font-semibold text-kesar-deep">Swami remembers</p>
            <p className="mt-0.5 text-[0.8rem] leading-snug">&ldquo;How did your chemistry exam go?&rdquo;</p>
          </div>
        </div>
      </Screen>
      <Heading
        title="Grow a little every day"
        line="A verse each morning, short lessons anyone can follow, and a Swami who remembers what you shared."
      />
    </>
  );
}

function FocusSlide({ value, onPick }: { value: Focus | null; onPick: (f: Focus) => void }) {
  return (
    <div className="flex w-full max-w-md flex-1 flex-col justify-center gap-6">
      <Heading title="What brings you here?" line="Pick one, and Swami will suggest questions that fit. You can change it later." />
      <div className="grid grid-cols-2 gap-3">
        {WELCOME_FOCUS.map((f) => {
          const on = value === f.id;
          return (
            <button
              key={f.id}
              type="button"
              aria-pressed={on}
              onClick={() => onPick(f.id)}
              className={`flex min-h-16 items-center justify-center rounded-2xl px-3 text-center text-[1rem] font-semibold transition-colors ${
                on ? "border-[3px] border-kesar bg-kesar/10" : "m-px border-2 border-sandal-edge hover:border-kajal-soft"
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const BENEFITS = [
  `${PLUS.questions.plus} questions a day, not ${PLUS.questions.free}`,
  `Swamiji reads about ${PLUS.readAloud.plus} answers aloud a month`,
  "The same best answers as everyone. We never make free ones worse",
];

function PlusSlide() {
  const { ready, user } = useAuth();
  const router = useRouter();
  const native = isNativeApp();
  // Not signed in yet: show the plans plainly and send them to make an account, then straight back
  // to the real plans (lib/after-login). Leaving the page closes the slideshow.
  const tryPlus = () => {
    rememberReturn(true);
    router.push("/login?new=1");
  };
  const row = "flex items-center justify-between rounded-2xl px-4 py-3";
  return (
    <div className="w-full max-w-md py-2">
      <div className="flex flex-col items-center text-center">
        <OmMark size={44} />
        <h2 className="mt-3 font-display text-[1.6rem] leading-[1.15]">Go further with Plus</h2>
        <p className="mt-2 text-[1rem] text-kajal-soft">SwamiGPT stays free. Plus is for when you want more.</p>
      </div>
      <ul className="mt-5 flex flex-col gap-2 text-[1rem]">
        {BENEFITS.map((b) => (
          <li key={b} className="flex gap-3">
            <span aria-hidden="true" className="font-bold text-kesar-deep">
              ✓
            </span>
            {b}
          </li>
        ))}
      </ul>
      {ready && !user ? (
        <div className="mt-5 flex flex-col gap-3">
          <div className={`${row} relative border-[3px] border-kesar`}>
            <span className="absolute -top-3 left-3 rounded-full bg-kesar px-2.5 py-0.5 text-[0.75rem] font-bold uppercase tracking-[0.06em] text-on-kesar">
              Best value
            </span>
            <span className="font-semibold">Yearly</span>
            <span className="text-right">
              {!native && <span className="block font-bold">{PLUS_PRICES.yearly} a year</span>}
              <span className="block text-[0.9rem] font-semibold text-kesar-deep">Save 33%</span>
            </span>
          </div>
          <div className={`${row} m-px border-2 border-sandal-edge`}>
            <span className="font-semibold">Monthly</span>
            {!native && <span className="font-bold">{PLUS_PRICES.monthly} a month</span>}
          </div>
          <button
            type="button"
            onClick={tryPlus}
            className="mt-1 flex min-h-14 w-full items-center justify-center rounded-2xl bg-kesar px-6 text-[1.1rem] font-bold text-on-kesar hover:bg-kesar-deep hover:text-sandal"
          >
            Get Plus
          </button>
          <p className="text-center text-[0.85rem] leading-[1.5] text-kajal-soft">
            First you&apos;ll make a free account, so Plus works on every device. You choose your plan after that
            {native ? ", and see the price in your currency before you pay" : ""}. Cancel anytime.
          </p>
        </div>
      ) : (
        <PlusPlans inPopup />
      )}
      <p className="mt-4 text-center text-[0.85rem] text-kajal-soft">
        Your conversations are private and never used to train public AI models. No ads, ever.
      </p>
    </div>
  );
}
