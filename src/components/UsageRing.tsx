"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { useFocusTrap } from "@/lib/focus-trap";
import { showPaywall } from "@/lib/paywall";
import { plusSold } from "@/lib/plus";
import { VOICE_OUT } from "@/lib/speak";
import {
  dismissWarning,
  meterFor,
  toneOf,
  useUsage,
  useWarning,
  whenBack,
  type Kind,
  type Meter,
  type Tone,
} from "@/lib/usage";

/*
  Usage, shown the way Claude shows it: a small ring that fills as a limit gets close (it appears
  once half is used, turns gold at 75% and red when used up), and a Usage sheet with a bar for each
  limit and when it comes back. Plus warnings at 75% and 90%, and a clear "listening has run out"
  card instead of the phone's robotic voice.
*/

const STROKE: Record<Tone, string> = {
  calm: "stroke-kajal-soft",
  close: "stroke-kesar",
  out: "stroke-kumkum",
};
const FILL: Record<Tone, string> = { calm: "bg-kajal-soft", close: "bg-kesar", out: "bg-kumkum" };

// ---- The Usage sheet: one for the page, opened by any ring or notice ----
let sheetOpen = false;
const sheetListeners = new Set<() => void>();
const setSheet = (open: boolean) => {
  sheetOpen = open;
  sheetListeners.forEach((l) => l());
};
export const openUsage = () => setSheet(true);

function Ring({ share, tone, size = 22 }: { share: number; tone: Tone; size?: number }) {
  const r = 8;
  const length = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 22 22" width={size} height={size} aria-hidden="true">
      <circle cx="11" cy="11" r={r} fill="none" strokeWidth="3" className="stroke-sandal-edge" />
      <circle
        cx="11"
        cy="11"
        r={r}
        fill="none"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray={`${Math.max(0.04, share) * length} ${length}`}
        transform="rotate(-90 11 11)"
        className={`${STROKE[tone]} transition-[stroke-dasharray] duration-500`}
      />
    </svg>
  );
}


const pctText = (share: number) => (share >= 1 ? "Used up" : `${Math.round(share * 100)}% used`);
const TEXT: Record<Tone, string> = { calm: "text-kajal-soft", close: "text-kesar-deep", out: "text-kumkum" };

// The small ring by the Ask box (questions) or a Listen button (listening), with "60% used" beside
// it so it's clear what it means. Hidden until half is used. label=false where there's no room.
export function UsageRing({ kind, label = true }: { kind: Kind; label?: boolean }) {
  const usage = useUsage();
  if (!usage) return null;
  const meter = meterFor(usage, kind);
  if (meter.share < 0.5) return null;
  const tone = toneOf(meter.share);
  return (
    <button
      type="button"
      onClick={openUsage}
      aria-label={`${kind === "questions" ? "Questions" : "Listening"}: ${pctText(meter.share)}. See your usage`}
      className={`arrive flex min-h-11 shrink-0 items-center gap-1.5 rounded-full hover:bg-sandal-edge/60 ${
        label ? "px-2" : "-mx-1 size-10 justify-center"
      }`}
    >
      <Ring share={meter.share} tone={tone} />
      {label && <span className={`whitespace-nowrap text-[0.85rem] font-semibold ${TEXT[tone]}`}>{pctText(meter.share)}</span>}
    </button>
  );
}

// Always in the top bar, on every page: a ring for whichever limit is closest, and "Usage" on
// wide screens. Tap for the Usage sheet. Sizes in px like the rest of the header.
export function HeaderUsage() {
  const usage = useUsage();
  const share = usage ? Math.max(usage.questions.share, meterFor(usage, "voice").share) : 0;
  const tone = toneOf(share);
  return (
    <button
      type="button"
      data-tour="usage"
      onClick={openUsage}
      aria-label={`Your usage: ${pctText(share)}`}
      className="flex h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-full border border-sandal-edge text-[14px] font-semibold hover:border-kajal lg:px-4"
    >
      <Ring share={share} tone={tone} size={24} />
      <span className="hidden lg:inline">Usage</span>
    </button>
  );
}

function Bar({ title, meter, unit }: { title: string; meter: Meter; unit?: string }) {
  const tone = toneOf(meter.share);
  const pct = Math.round(meter.share * 100);
  const used = unit ? `${meter.used} of ${meter.limit} ${unit}` : `${pct}% used`;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">{title}</span>
        <span className="text-[0.9rem] text-kajal-soft">{tone === "out" ? "Used up" : used}</span>
      </div>
      <div
        className="mt-2 h-2.5 overflow-hidden rounded-full bg-sandal-edge"
        role="progressbar"
        aria-label={title}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div className={`h-full rounded-full ${FILL[tone]} transition-[width] duration-500`} style={{ width: `${Math.max(2, pct)}%` }} />
      </div>
      <p className="mt-1.5 text-[0.85rem] text-kajal-soft">
        {meter.share > 0 ? `${tone === "out" ? "More comes back" : "Resets"} ${whenBack(meter.resetsAt)}` : "Nothing used yet"}
      </p>
    </div>
  );
}

// Every limit as a bar: in the Usage sheet and on the account page
export function UsageBars() {
  const usage = useUsage();
  if (!usage) return <p className="text-kajal-soft">Checking your usage…</p>;
  const plan = { guest: "Not signed in", free: "Free plan", plus: "Plus" }[usage.plan];
  return (
    <div className="flex flex-col gap-5">
      <Bar title="Questions today" meter={usage.questions} unit="questions" />
      <Bar title="Listening today" meter={usage.voiceDay} />
      {usage.voiceMonth && <Bar title="Listening this month" meter={usage.voiceMonth} />}
      <div className="flex items-center justify-between gap-3 border-t border-sandal-edge pt-4">
        <span className="text-[0.95rem] text-kajal-soft">{plan}</span>
        <PlusButton plan={usage.plan} label="Get more with Plus" />
      </div>
    </div>
  );
}

function PlusButton({ plan, label }: { plan: string; label: string }) {
  if (plan === "plus" || !plusSold()) return null;
  return (
    <button
      type="button"
      onClick={() => {
        setSheet(false);
        dismissWarning();
        setOut(false);
        showPaywall("voice");
      }}
      className="min-h-12 rounded-full bg-kesar px-5 font-semibold text-on-kesar hover:bg-kesar-deep hover:text-sandal"
    >
      {label}
    </button>
  );
}

function UsageSheet() {
  const open = useSyncExternalStore(
    (l) => {
      sheetListeners.add(l);
      return () => {
        sheetListeners.delete(l);
      };
    },
    () => sheetOpen,
    () => false,
  );
  const box = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  useFocusTrap(box, open);
  useEffect(() => {
    if (!open) return;
    close.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSheet(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-kajal/50 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:items-center"
      onClick={(e) => e.target === e.currentTarget && setSheet(false)}
    >
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby="usage-title"
        className="arrive relative w-full max-w-md rounded-3xl border border-sandal-edge bg-sandal-deep p-6 text-left shadow-xl"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 id="usage-title" className="font-display text-[1.5rem]">
            Your usage
          </h2>
          <button
            ref={close}
            type="button"
            onClick={() => setSheet(false)}
            aria-label="Close"
            className="flex size-11 items-center justify-center rounded-full text-[1.3rem] text-kajal-soft hover:bg-sandal hover:text-kajal"
          >
            ✕
          </button>
        </div>
        <UsageBars />
      </div>
    </div>
  );
}

// ---- "Listening has run out" ----
let outShown = false;
const outListeners = new Set<() => void>();
const setOut = (v: boolean) => {
  outShown = v;
  outListeners.forEach((l) => l());
};

// A card above the tab bar, for warnings and for listening that has run out
function Card({ title, line, children, onClose }: { title: string; line: string; children?: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-x-3 bottom-[calc(var(--tab-bar-height)+var(--mini)+0.75rem)] z-40 mx-auto max-w-md md:bottom-[calc(var(--mini)+1.5rem)]">
      <div role="status" className="arrive rounded-2xl border border-sandal-edge bg-sandal-deep p-4 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{title}</p>
            <p className="mt-1 text-[0.95rem] text-kajal-soft">{line}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-1 -mt-1 flex size-11 shrink-0 items-center justify-center rounded-full text-kajal-soft hover:bg-sandal hover:text-kajal"
          >
            ✕
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">{children}</div>
      </div>
    </div>
  );
}

const SeeUsage = ({ then }: { then: () => void }) => (
  <button
    type="button"
    onClick={() => {
      then();
      openUsage();
    }}
    className="min-h-12 rounded-full border border-sandal-edge px-5 font-semibold hover:border-kajal"
  >
    See usage
  </button>
);

// Mounted once in the layout
export function UsageNotices() {
  const usage = useUsage();
  const warning = useWarning();
  const out = useSyncExternalStore(
    (l) => {
      outListeners.add(l);
      return () => {
        outListeners.delete(l);
      };
    },
    () => outShown,
    () => false,
  );

  // A warning steps aside on its own after a while; the ring keeps showing how close it is
  useEffect(() => {
    if (!warning) return;
    const t = window.setTimeout(dismissWarning, 12_000);
    return () => clearTimeout(t);
  }, [warning]);

  useEffect(() => {
    const onOut = () => setOut(true);
    window.addEventListener(VOICE_OUT, onOut);
    return () => window.removeEventListener(VOICE_OUT, onOut);
  }, []);

  if (out) {
    const meter = usage ? meterFor(usage, "voice") : null;
    const plus = usage?.plan === "plus";
    const back = meter ? `More listening comes back ${whenBack(meter.resetsAt)}.` : "More listening comes back soon.";
    return (
      <>
        <Card
          title="Listening has run out for now"
          line={plus ? back : `${back} Plus gives you much more listening every month.`}
          onClose={() => setOut(false)}
        >
          {usage && <PlusButton plan={usage.plan} label="Get Plus" />}
          <SeeUsage then={() => setOut(false)} />
        </Card>
        <UsageSheet />
      </>
    );
  }

  if (warning) {
    const pct = Math.round(warning.share * 100);
    const what = warning.kind === "questions" ? "today's questions" : warning.month ? "this month's listening" : "today's listening";
    return (
      <>
        <Card title={`You've used ${pct}% of ${what}`} line={`It resets ${whenBack(warning.resetsAt)}.`} onClose={dismissWarning}>
          {usage && <PlusButton plan={usage.plan} label="Get Plus" />}
          <SeeUsage then={dismissWarning} />
        </Card>
        <UsageSheet />
      </>
    );
  }

  return <UsageSheet />;
}
