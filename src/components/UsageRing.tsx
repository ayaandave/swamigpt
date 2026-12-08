"use client";

import { useEffect, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { useOverlayTurn } from "@/lib/overlay-queue";
import { SheetTitle, SutraSheet } from "./SutraSheet";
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
  type Warning,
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
      className={`arrive flex min-h-[clamp(44px,2.75rem,52px)] shrink-0 items-center gap-1.5 rounded-full hover:bg-sandal-edge/60 ${
        label ? "px-2" : "-mx-1 size-[clamp(44px,2.75rem,52px)] justify-center"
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
        showPaywall("tap"); // the general Plus pitch: nothing has necessarily run out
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
  const shown = useOverlayTurn("usage", open);
  return (
    <SutraSheet open={shown} onClose={() => setSheet(false)}>
      <div className="mb-5 flex items-center justify-between">
        <SheetTitle className="sheet-title">Your usage</SheetTitle>
        <button
          type="button"
          onClick={() => setSheet(false)}
          aria-label="Close"
          className="-mr-2 flex size-11 items-center justify-center rounded-full text-[1.3rem] text-kajal-soft hover:bg-sandal hover:text-kajal"
        >
          ✕
        </button>
      </div>
      <UsageBars />
    </SutraSheet>
  );
}

// ---- "Listening has run out": a sheet, not a toast, so there's time to read it and choose ----
let outShown = false;
const outListeners = new Set<() => void>();
const setOut = (v: boolean) => {
  outShown = v;
  outListeners.forEach((l) => l());
};

function ListeningOutSheet() {
  const usage = useUsage();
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
  const shown = useOverlayTurn("listening-out", out);
  useEffect(() => {
    const onOut = () => setOut(true);
    window.addEventListener(VOICE_OUT, onOut);
    return () => window.removeEventListener(VOICE_OUT, onOut);
  }, []);

  const meter = usage ? meterFor(usage, "voice") : null;
  const plus = usage?.plan === "plus";
  const back = meter ? `More listening comes back ${whenBack(meter.resetsAt)}.` : "More listening comes back soon.";
  const canBuy = usage && !plus && plusSold();
  return (
    <SutraSheet open={shown} onClose={() => setOut(false)}>
      <SheetTitle className="sheet-title">Listening has run out for now</SheetTitle>
      <p className="mt-2 text-[1rem] text-kajal-soft">
        {plus ? back : `${back} Plus gives you much more listening every month.`} You can still read every answer.
      </p>
      <div className="mt-6 flex flex-col gap-3">
        {canBuy && (
          <button
            type="button"
            onClick={() => {
              setOut(false);
              showPaywall("voice");
            }}
            className="sheet-action rounded-2xl bg-kesar px-5 font-bold text-on-kesar hover:bg-kesar-deep hover:text-sandal"
          >
            Get Plus
          </button>
        )}
        <button
          type="button"
          onClick={() => setOut(false)}
          className="sheet-action rounded-2xl border border-sandal-edge px-5 font-semibold hover:border-kajal-soft"
        >
          {canBuy ? "Maybe later" : "OK"}
        </button>
      </div>
    </SutraSheet>
  );
}

// ---- 75% and 90% warnings: a quiet toast that steps aside on its own ----
function WarningToast({ id, warning, plan }: { id: string | number; warning: Warning; plan: string | undefined }) {
  const pct = Math.round(warning.share * 100);
  const what = warning.kind === "questions" ? "today's questions" : warning.month ? "this month's listening" : "today's listening";
  return (
    <div role="status" className="flex w-full items-start gap-3 rounded-2xl border border-sandal-edge bg-sandal-deep p-4 text-kajal shadow-xl">
      <span aria-hidden="true" className="mt-1.5 size-2.5 shrink-0 rounded-full bg-kesar shadow-[0_0_10px_var(--glow)]" />
      <div className="min-w-0 flex-1">
        <p className="text-[clamp(15px,1rem,19px)] font-semibold">{`You've used ${pct}% of ${what}`}</p>
        <p className="mt-0.5 text-[clamp(14px,0.95rem,18px)] text-kajal-soft">{`It resets ${whenBack(warning.resetsAt)}.`}</p>
        <div className="mt-2 flex flex-wrap gap-x-4">
          <button
            type="button"
            onClick={() => {
              toast.dismiss(id);
              openUsage();
            }}
            className="min-h-11 text-[clamp(14px,0.95rem,18px)] font-semibold text-kesar-deep underline-offset-4 hover:underline"
          >
            See usage
          </button>
          {plan && plan !== "plus" && plusSold() && (
            <button
              type="button"
              onClick={() => {
                toast.dismiss(id);
                showPaywall("tap");
              }}
              className="min-h-11 text-[clamp(14px,0.95rem,18px)] font-semibold text-kesar-deep underline-offset-4 hover:underline"
            >
              Get Plus
            </button>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={() => toast.dismiss(id)}
        aria-label="Close"
        className="-mr-2 -mt-2 flex size-11 shrink-0 items-center justify-center rounded-full text-kajal-soft hover:bg-sandal hover:text-kajal"
      >
        ✕
      </button>
    </div>
  );
}

const toasted = new Set<string>(); // once per visit, on top of lib/usage's once per limit period

// Mounted once in the layout
export function UsageNotices() {
  const usage = useUsage();
  const warning = useWarning();
  const plan = usage?.plan;

  useEffect(() => {
    if (!warning) return;
    const key = `${warning.kind}|${warning.month}|${warning.share >= 0.9 ? 90 : 75}`;
    dismissWarning();
    if (toasted.has(key)) return;
    toasted.add(key);
    toast.custom((id) => <WarningToast id={id} warning={warning} plan={plan} />, { duration: 10_000 });
  }, [warning, plan]);

  return (
    <>
      <UsageSheet />
      <ListeningOutSheet />
    </>
  );
}
