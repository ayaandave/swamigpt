"use client";

import { useOverlayTurn } from "@/lib/overlay-queue";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useFocusTrap } from "@/lib/focus-trap";
import { getSettings, useSettings, type TextSize } from "@/lib/settings";
import { TOUR_STEPS, setTourStep, startTour, useTourStep } from "@/lib/tour";
import { isNativeApp } from "@/lib/native";
import { INTRO_MS } from "@/lib/intro";
import { speak, stopSpeaking } from "@/lib/speak";
import { track } from "@/lib/events";
import { Om } from "./Om";
import { SpeakerIcon, StopIcon } from "./icons";

// The welcome tour (steps and copy in lib/tour.ts). The page is dimmed except for a see-through
// hole ringed in gold around one real button; the hole glides from button to button, and a card
// beside it says what that button does. Tapping the glow does what Next does (or, on the try-it
// steps, reaches the real button underneath). Skip is on every step.

type Box = { x: number; y: number; w: number; h: number };
type View = { w: number; h: number; top: number; bottom: number }; // screen size and the iPhone's safe areas

const PAD = 8; // room between the button and its gold ring
const GAP = 18; // between the ring and the card
const EDGE = 16; // from the edges of the screen
const CARD_MAX = 416;
const PHONE = "(max-width: 767px)";
const SPOTS = TOUR_STEPS.filter((s) => s.target).length;

const SIZE_NAME: Record<TextSize, string> = { regular: "Regular", large: "Large", larger: "Larger" };

// Petals for the last card, at fixed spots so every render draws the same shower
const PETALS = Array.from({ length: 18 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: ((i * 13) % 20) / 10,
  duration: 3.5 + ((i * 7) % 10) / 5,
  size: 9 + ((i * 5) % 8),
  color: i % 3 === 0 ? "#ffb347" : i % 3 === 1 ? "#e3b341" : "#f2c14e",
}));

// The same button can be in the top bar (bigger screens) and the bottom bar (phones): use the
// one that is showing
function findTarget(id: string): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(`[data-tour="${id}"]`)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

const near = (a: Box, b: Box) =>
  Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && Math.abs(a.w - b.w) < 0.5 && Math.abs(a.h - b.h) < 0.5;

export function WelcomeTour() {
  const step = useTourStep();
  const path = usePathname();

  // Starts by itself once: on Home, in the iPhone app or on a phone, after the opening animation,
  // and only once they've asked their first question (agreeing to the AI box is that moment). A
  // newcomer's first job is to ask; the tour would cover the question box.
  useEffect(() => {
    if (path !== "/" || getSettings().tourDone || !getSettings().aiConsent) return;
    if (!isNativeApp() && !matchMedia(PHONE).matches) return;
    const wait = (document.documentElement.dataset.intro ? INTRO_MS : 0) + 900;
    const t = setTimeout(() => {
      if (getSettings().tourDone) return;
      startTour();
      track("tour_started", { auto: true });
    }, wait);
    return () => clearTimeout(t);
  }, [path]);

  // Holds the one overlay turn while it runs, so no sheet opens over the spotlight
  const shown = useOverlayTurn("tour", step !== null);
  if (step === null || !shown) return null;
  return <Tour index={step} />;
}

function Tour({ index }: { index: number }) {
  const step = TOUR_STEPS[index];
  const router = useRouter();
  const { textSize, voice, speed, update } = useSettings();
  const [box, setBox] = useState<{ id: string; box: Box } | null>(null);
  const [view, setView] = useState<View>({ w: 0, h: 0, top: 0, bottom: 0 });
  const [cardH, setCardH] = useState(0);
  const [reading, setReading] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  useFocusTrap(card, true);
  const safeTop = useRef<HTMLDivElement>(null);
  const safeBottom = useRef<HTMLDivElement>(null);

  const isLast = index === TOUR_STEPS.length - 1;
  const spot = step.target ? TOUR_STEPS.slice(0, index + 1).filter((s) => s.target).length : 0;

  const finish = (how: "completed" | "skipped") => {
    stopSpeaking();
    update({ tourDone: true });
    setTourStep(null);
    track("tour_finished", { how, step: step.id });
  };
  const next = () => {
    if (step.tap === "settings") router.push("/settings");
    if (isLast) finish("completed");
    else setTourStep(index + 1);
  };
  const back = () => setTourStep(Math.max(0, index - 1));

  // The page stays still while the tour is open (it scrolls things into view itself)
  useEffect(() => {
    const html = document.documentElement;
    const was = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = was;
    };
  }, []);

  // Each step: count it, bring screen readers and the keyboard to the card (not a button, so no
  // focus ring flashes for people tapping), and stop any reading when it changes
  useEffect(() => {
    track("tour_step_viewed", { step: step.id });
    card.current?.focus({ preventScroll: true });
    return () => stopSpeaking();
  }, [step.id]);

  // Follow the button every frame, so the ring stays on it when the text grows or a page loads
  useEffect(() => {
    let raf = 0;
    const began = performance.now();
    const tick = () => {
      const now = performance.now();
      const v: View = {
        w: window.innerWidth,
        h: window.innerHeight,
        top: safeTop.current?.offsetHeight ?? 0,
        bottom: safeBottom.current?.offsetHeight ?? 0,
      };
      setView((p) => (p.w === v.w && p.h === v.h && p.top === v.top && p.bottom === v.bottom ? p : v));

      if (!step.target) {
        // No button: the hole closes to a point in the middle, so the whole screen is dimmed
        const c = { x: v.w / 2, y: v.h / 2, w: 0, h: 0 };
        setBox((p) => (p?.id === step.id && near(p.box, c) ? p : { id: step.id, box: c }));
      } else {
        const el = findTarget(step.target);
        if (el) {
          let r = el.getBoundingClientRect();
          // Lower on a page (Settings): kept near the top so the card fits under it, even when a
          // page that has just opened scrolls itself, or bigger text pushes it down. Anything else
          // that is off screen (the top bar after scrolling) is scrolled into view.
          if (step.scroll || r.top < 0 || r.bottom > v.h) {
            const room = document.documentElement.scrollHeight - v.h;
            const goal = Math.min(room, Math.max(0, window.scrollY + r.top - v.top - (step.scroll ? 28 : 16)));
            if (Math.abs(goal - window.scrollY) > 2) {
              window.scrollTo({ top: goal, behavior: "instant" });
              r = el.getBoundingClientRect();
            }
          }
          const b = { x: r.left - PAD, y: r.top - PAD, w: r.width + PAD * 2, h: r.height + PAD * 2 };
          setBox((p) => (p?.id === step.id && near(p.box, b) ? p : { id: step.id, box: b }));
        } else if (now - began > 4000) {
          // That button isn't on this screen: move on rather than leave someone stuck
          setTourStep(index + 1 < TOUR_STEPS.length ? index + 1 : null);
          return;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [step.id, step.target, step.scroll, index]);

  // The card's height decides whether it fits above or below the ring
  useEffect(() => {
    const el = card.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setCardH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Escape skips; the arrow keys go back and forth
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish("skipped");
      else if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft" && index > 0) back();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const listen = () => {
    if (reading) {
      stopSpeaking();
      setReading(false);
      return;
    }
    const done = () => setReading(false);
    // Saved after the first time it's read, so each line costs voice credits only once
    speak(step.say ?? `${step.title}. ${step.body}`, voice, speed, { onEnd: done, onStop: done }, true);
    setReading(true);
  };

  // ---- Where everything goes ----
  const shown = box?.id === step.id;
  const hole = step.target && shown ? box.box : null;
  const b = box?.box ?? { x: view.w / 2, y: view.h / 2, w: 0, h: 0 };
  const radius = Math.abs(b.w - b.h) < 6 ? b.w / 2 : Math.min(22, Math.min(b.w, b.h) / 2);

  const cw = Math.max(0, Math.min(view.w - EDGE * 2, CARD_MAX));
  const minTop = view.top + EDGE;
  const maxTop = Math.max(minTop, view.h - view.bottom - EDGE - cardH);
  let top = (view.h - cardH) / 2;
  let left = (view.w - cw) / 2;
  let side: "above" | "below" | null = null;
  if (hole) {
    const below = view.h - view.bottom - EDGE - (hole.y + hole.h + GAP);
    const above = hole.y - GAP - minTop;
    side = cardH <= below ? "below" : cardH <= above ? "above" : below >= above ? "below" : "above";
    top = side === "below" ? hole.y + hole.h + GAP : hole.y - GAP - cardH;
    left = Math.min(Math.max(hole.x + hole.w / 2 - cw / 2, EDGE), view.w - EDGE - cw);
  }
  top = Math.min(Math.max(top, minTop), maxTop);
  // The little point on the card only shows when the card sits clear of the ring
  const clear = hole && (side === "below" ? top >= hole.y + hole.h + 8 : top + cardH <= hole.y - 8);
  const arrowX = hole ? Math.min(Math.max(hole.x + hole.w / 2 - left, 28), cw - 28) : 0;

  // Taps outside the ring do nothing; a tap on the ring does what Next does, except on the try-it
  // steps, where it reaches the real button underneath
  const catchers: Box[] = hole
    ? [
        { x: 0, y: 0, w: view.w, h: Math.max(0, hole.y) },
        { x: 0, y: hole.y + hole.h, w: view.w, h: Math.max(0, view.h - hole.y - hole.h) },
        { x: 0, y: hole.y, w: Math.max(0, hole.x), h: hole.h },
        { x: hole.x + hole.w, y: hole.y, w: Math.max(0, view.w - hole.x - hole.w), h: hole.h },
      ]
    : [{ x: 0, y: 0, w: view.w, h: view.h }];

  const centered = !step.target;
  const primaryBtn =
    "min-h-14 rounded-2xl bg-kesar px-5 text-[1.1rem] font-bold text-on-kesar hover:bg-kesar-deep hover:text-sandal";
  const quietBtn =
    "min-h-14 rounded-2xl border border-sandal-edge px-4 text-[1rem] font-semibold text-kajal hover:border-kajal-soft";

  return (
    <div className="pointer-events-none fixed inset-0 z-[60]">
      <div ref={safeTop} aria-hidden="true" className="invisible fixed top-0 h-[env(safe-area-inset-top)] w-0" />
      <div ref={safeBottom} aria-hidden="true" className="invisible fixed bottom-0 h-[env(safe-area-inset-bottom)] w-0" />

      <div
        aria-hidden="true"
        className="tour-hole"
        data-ring={hole ? "" : undefined}
        style={{ left: b.x, top: b.y, width: b.w, height: b.h, borderRadius: radius }}
      />

      {catchers.map((c, i) => (
        <div
          key={i}
          aria-hidden="true"
          className="pointer-events-auto fixed touch-none"
          style={{ left: c.x, top: c.y, width: c.w, height: c.h }}
        />
      ))}
      {hole && step.tap !== "real" && (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          onClick={next}
          className="pointer-events-auto fixed cursor-pointer touch-none"
          style={{ left: hole.x, top: hole.y, width: hole.w, height: hole.h, borderRadius: radius }}
        />
      )}

      {isLast && (
        <div aria-hidden="true" className="fixed inset-0 overflow-hidden">
          {PETALS.map((p, i) => (
            <span
              key={i}
              className="petal absolute top-0 rounded-[60%_10%]"
              style={
                {
                  left: `${p.left}%`,
                  width: p.size,
                  height: p.size * 1.4,
                  background: p.color,
                  "--delay": `${0.4 + p.delay}s`,
                  "--t": `${p.duration}s`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      <div
        ref={card}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        tabIndex={-1}
        className="tour-card pointer-events-auto fixed outline-none rounded-[28px] border border-kesar/40 bg-sandal p-5 shadow-[0_24px_70px_rgba(0,0,0,0.55)]"
        style={{ top, left, width: cw, opacity: (shown || centered) && cardH > 0 && view.w > 0 ? 1 : 0 }}
      >
        {clear && <span aria-hidden="true" className="tour-arrow" data-side={side} style={{ left: arrowX - 9 }} />}

        <div key={step.id} className={`tour-in ${centered ? "flex flex-col items-center text-center" : ""}`}>
          {centered ? (
            <Om size={isLast ? 64 : 80} />
          ) : (
            <div className="flex min-h-11 items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <ol aria-hidden="true" className="flex items-center gap-1">
                  {Array.from({ length: SPOTS }, (_, i) => (
                    <li
                      key={i}
                      className={`h-1.5 rounded-full transition-all ${
                        i + 1 === spot ? "w-5 bg-kesar" : i + 1 < spot ? "w-1.5 bg-kesar/70" : "w-1.5 bg-sandal-edge"
                      }`}
                    />
                  ))}
                </ol>
                <span className="whitespace-nowrap text-[0.85rem] text-kajal-soft">
                  {spot} of {SPOTS}
                </span>
              </div>
              <button
                type="button"
                onClick={() => finish("skipped")}
                className="min-h-11 shrink-0 whitespace-nowrap rounded-full px-2 text-[0.95rem] font-medium text-kajal-soft underline-offset-4 hover:text-kajal hover:underline"
              >
                Skip tour
              </button>
            </div>
          )}

          <h2 id="tour-title" className={`font-display text-[1.45rem] leading-tight ${centered ? "mt-4" : "mt-2"}`}>
            {step.title}
          </h2>
          <p id="tour-body" className="mt-2 text-[1.1rem] leading-relaxed text-kajal">
            {step.body}
          </p>

          {step.id === "size" && (
            <p className="mt-3 inline-flex rounded-full bg-sandal-deep px-3 py-1 text-[0.95rem] font-semibold text-kesar-deep" aria-live="polite">
              Now: {SIZE_NAME[textSize]}
            </p>
          )}

          {centered ? (
            <div className="mt-6 flex w-full flex-col gap-3">
              <button
                type="button"
                onClick={() => {
                  if (!isLast) return next();
                  finish("completed");
                  router.push("/ask");
                }}
                className={primaryBtn}
              >
                {isLast ? "Ask my first question" : "Show me around"}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!isLast) return finish("skipped");
                  finish("completed");
                  router.push("/");
                }}
                className={quietBtn}
              >
                {isLast ? "Go to Home" : "Skip for now"}
              </button>
              <ListenButton reading={reading} onClick={listen} className="mx-auto mt-1" />
            </div>
          ) : (
            <div className="mt-5 flex flex-wrap items-center gap-2">
              {index > 1 && (
                <button type="button" onClick={back} aria-label="Back" className={`${quietBtn} min-w-14 px-0`}>
                  ←
                </button>
              )}
              <ListenButton reading={reading} onClick={listen} />
              <button type="button" onClick={next} className={`${primaryBtn} grow basis-28`}>
                Next →
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ListenButton({ reading, onClick, className = "" }: { reading: boolean; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={reading}
      className={`flex min-h-14 items-center gap-2 rounded-2xl border border-sandal-edge px-4 text-[1rem] font-semibold text-kajal hover:border-kajal-soft ${className}`}
    >
      {reading ? <StopIcon className="size-5" /> : <SpeakerIcon className="size-5" />}
      {reading ? "Stop" : "Listen"}
    </button>
  );
}
