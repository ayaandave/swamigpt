"use client";

import { useOverlayTurn } from "@/lib/overlay-queue";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { setNowPlaying } from "@/lib/now-playing";
import { SOUNDS, type Meditation } from "@/lib/meditations";
import { startAmbient } from "@/lib/ambient";
import { logSession } from "@/lib/meditation-log";
import { speak, speechProgress, stopSpeaking, VOICE_OUT } from "@/lib/speak";
import { playChime } from "@/lib/sounds";
import { useSettings, type VoiceId } from "@/lib/settings";
import { VOICES } from "@/lib/voices";
import { BackIcon, CloseIcon, DownIcon, PauseIcon, PlayIcon, SpeakerIcon } from "./icons";
import { SheetTitle, SutraSheet } from "./SutraSheet";

// Where a line tells you to breathe in or out, so the label and ring change as the voice says it
type Breath = "in" | "out";
const BREATH: [RegExp, Breath][] = [
  [/\b(?:breathe|breathing|slow breath|deep breath|(?<!than )the breath) in\b|\bcom(?:es|ing) in\b|(?:^|\. )In, two/gi, "in"],
  [/\b(?:breathe|breathing|the breath) out\b|\bsigh out\b|\bgo(?:es|ing) out\b|\bAnd out\b|\blet it go\b/gi, "out"],
];
function breathMarks(text: string) {
  const marks: { at: number; breath: Breath }[] = [];
  for (const [re, breath] of BREATH) {
    for (const m of text.matchAll(re)) marks.push({ at: (m.index ?? 0) / text.length, breath });
  }
  return marks.sort((a, b) => a.at - b.at);
}

function fmt(s: number) {
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
}

// collapsed: you've gone to another page while it plays, so it shows as the mini-player
export function MeditationPlayer({ meditation, collapsed = false }: { meditation: Meditation; collapsed?: boolean }) {
  const router = useRouter();
  const { meditationVoice, speed, update } = useSettings();
  const total = meditation.minutes * 60;
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [sound, setSound] = useState<string>("tanpura");
  const [line, setLine] = useState<string | null>(null);
  const [breath, setBreath] = useState<Breath | null>(null);
  const stopAmbient = useRef<() => void>(() => {});
  const elapsedRef = useRef(0);
  const timers = useRef<number[]>([]);
  const done = elapsed >= total;
  // While it fills the screen, no new sheet opens over it; they wait until it shrinks to the
  // mini-player. The result is ignored on purpose: the full-screen player IS the meditation page,
  // not a popup, so it never hides; a sheet that was already open simply stays on top (z-50 > z-40).
  // If the voice runs out mid-session it lets go at once, so "Listening has run out" can say why
  // the voice stopped (the meditation itself keeps going).
  const [voiceOut, setVoiceOut] = useState(false);
  useEffect(() => {
    const onOut = () => setVoiceOut(true);
    window.addEventListener(VOICE_OUT, onOut);
    return () => window.removeEventListener(VOICE_OUT, onOut);
  }, []);
  const hasTurn = useOverlayTurn("player", !collapsed && !voiceOut);
  // Voice and background sound live in a "Sound" sheet. It belongs to the player, so it uses the
  // player's own turn instead of asking for another (which would wait behind the player forever).
  const [soundOpen, setSoundOpen] = useState(false);

  // The clock below runs for the whole session, so it reads the voice and speed from here:
  // a voice picked mid-session is used from the very next line
  const latest = useRef({ voice: meditationVoice, speed });
  useEffect(() => {
    latest.current = { voice: meditationVoice, speed };
  });

  // The words on screen follow the voice: a line appears when the voice starts saying it,
  // and a cue that comes due while the voice is still talking waits for it to finish
  const speaking = useRef(false);
  const queue = useRef<string[]>([]);
  const fallback = useRef(0);
  const marks = useRef<ReturnType<typeof breathMarks>>([]);
  const lastBreath = useRef(0);

  // Meditation is read a little slower than everything else
  const speakNow = (text: string) => {
    clearTimeout(fallback.current);
    speaking.current = true;
    let ended = false;
    const show = () => {
      clearTimeout(fallback.current);
      setLine(text);
      marks.current = breathMarks(text);
    };
    const finish = () => {
      if (ended) return;
      ended = true;
      show();
      speaking.current = false;
      const next = queue.current.shift();
      if (next) speakNow(next);
    };
    // If the voice can't play at all, the words still appear and the session carries on
    fallback.current = window.setTimeout(() => {
      setLine(text);
      fallback.current = window.setTimeout(finish, 4000 + text.length * 60);
    }, 6000);
    speak(text, latest.current.voice, latest.current.speed * 0.9, { onStart: show, onEnd: finish }, true);
  };

  const say = (text: string, delay = 0) => {
    timers.current.push(
      window.setTimeout(() => {
        if (speaking.current) queue.current.push(text);
        else speakNow(text);
      }, delay),
    );
  };

  const hush = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    clearTimeout(fallback.current);
    queue.current = [];
    speaking.current = false;
    marks.current = [];
    setBreath(null);
    stopSpeaking();
  };

  // Switching voice mid-session re-reads the current line, so the change is heard right away
  const chooseVoice = (voice: VoiceId) => {
    update({ meditationVoice: voice });
    if (running && line) {
      latest.current = { voice, speed };
      speakNow(line);
    }
  };

  // Clock: each cue is spoken at its second; the session ends with a bell and a closing line.
  // Time is read from the clock, not counted in ticks, because phones slow or pause timers when the
  // screen locks: a 5-minute session still ends after 5 minutes. After a pause in the timers, only
  // the latest missed line is spoken, so lines never pile up.
  useEffect(() => {
    if (!running) return;
    let startedAt: number | null = null; // set on the first tick, counting any time already played
    const t = window.setInterval(() => {
      const before = elapsedRef.current;
      startedAt ??= Date.now() - before * 1000;
      const e = Math.min(total, Math.floor((Date.now() - startedAt) / 1000));
      if (e === before) return;
      elapsedRef.current = e;
      setElapsed(e);
      if (e >= total) {
        setRunning(false);
        logSession(meditation.minutes);
        if (meditation.quietEnd) return; // the sleep session ends in silence
        playChime();
        if (meditation.closing) say(meditation.closing, 2500);
        return;
      }
      const cue = meditation.cues.filter((c) => c.at > before && c.at <= e).at(-1);
      if (cue) say(cue.text);
    }, 250);
    return () => clearInterval(t);
  }, [running, meditation, total]);

  // Breathe in / out follows the voice: checked a few times a second against how far it has read.
  // After the line, the last one stays a few seconds while you finish that breath.
  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => {
      const p = speechProgress();
      if (p !== null && marks.current.length) {
        const said = marks.current.filter((m) => m.at <= p).at(-1);
        if (said) {
          lastBreath.current = Date.now();
          setBreath(said.breath);
          return;
        }
      }
      if (Date.now() - lastBreath.current > 6000) setBreath(null);
    }, 200);
    return () => clearInterval(t);
  }, [running]);

  // Background sound follows play/pause and the chosen sound
  useEffect(() => {
    stopAmbient.current();
    stopAmbient.current = running ? startAmbient(sound) : () => {};
    return () => stopAmbient.current();
  }, [running, sound]);

  useEffect(() => hush, []);

  const toggle = () => {
    if (running) {
      hush();
      setRunning(false);
      return;
    }
    if (done || elapsedRef.current === 0) {
      // A fresh start: bell first, then the first words once it has rung out
      elapsedRef.current = 0;
      setElapsed(0);
      playChime();
      const first = meditation.cues.find((c) => c.at === 0);
      if (first) say(first.text, 2500);
    }
    setRunning(true);
  };

  // A session that has started (playing or paused partway) keeps going when you leave its page.
  // One not started yet, or finished, simply closes.
  const inSession = elapsed > 0 && !done;
  useEffect(() => {
    // On its page and not started, it replaces whatever was playing
    setNowPlaying(inSession || running ? meditation.slug : null);
  }, [inSession, running, meditation.slug]);

  const end = () => {
    hush();
    setRunning(false);
    elapsedRef.current = 0;
    setElapsed(0); // no longer partway through, so it closes rather than waiting as "Paused"
    setNowPlaying(null);
  };

  // Lock screen and Control Center: the meditation's name with play and pause, in the iPhone app
  // and in browsers that support it
  const toggleRef = useRef(toggle);
  useEffect(() => {
    toggleRef.current = toggle;
  });
  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: meditation.title,
      artist: "SwamiGPT",
      album: `${meditation.minutes}-minute meditation`,
      artwork: [{ src: "/pwa-icon/512.png", sizes: "512x512", type: "image/png" }],
    });
    const run = () => toggleRef.current();
    navigator.mediaSession.setActionHandler("play", run);
    navigator.mediaSession.setActionHandler("pause", run);
    return () => {
      navigator.mediaSession.setActionHandler("play", null);
      navigator.mediaSession.setActionHandler("pause", null);
      navigator.mediaSession.metadata = null;
    };
  }, [meditation]);
  useEffect(() => {
    if ("mediaSession" in navigator) navigator.mediaSession.playbackState = running ? "playing" : "paused";
  }, [running]);

  // The orb grows as you breathe in and settles as you breathe out; otherwise it rests
  const orb = !running
    ? "scale-[.85] duration-1000"
    : breath === "in"
      ? "scale-100 duration-[4000ms]"
      : breath === "out"
        ? "scale-[.78] duration-[6000ms]"
        : "scale-[.88] duration-[3000ms]";
  // The halo brightens as you breathe in and dims as you breathe out
  const halo = !running
    ? "opacity-75 scale-95 duration-1000"
    : breath === "in"
      ? "opacity-100 scale-110 duration-[4000ms]"
      : breath === "out"
        ? "opacity-60 scale-90 duration-[6000ms]"
        : "opacity-80 scale-100 duration-[3000ms]";
  const state = running
    ? breath === "in"
      ? "Breathe in"
      : breath === "out"
        ? "Breathe out"
        : "Breathe gently"
    : done
      ? "Om shanti"
      : elapsed
        ? "Paused"
        : "When you are ready";

  // A small segmented control, like the mockup's voice picker
  const seg = (on: boolean) =>
    `flex min-h-12 flex-1 cursor-pointer items-center justify-center rounded-lg px-3 text-center text-[0.85rem] font-medium has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-kesar ${
      on ? "bg-sandal-edge text-kajal" : "text-kajal-soft hover:text-kajal"
    }`;

  if (collapsed) {
    return (
      <div
        role="region"
        aria-label="Now playing"
        className="mini-player fixed inset-x-3 bottom-[calc(var(--tab-bar-height)+0.5rem)] z-30 mx-auto flex max-w-[calc(48rem-1.5rem)] items-center gap-[8px] rounded-2xl border border-sandal-edge bg-sandal-deep/95 p-[6px] pl-[8px] shadow-[0_12px_40px_-16px_rgba(0,0,0,.8)] backdrop-blur-xl md:bottom-4"
      >
        <Link href={`/meditate/${meditation.slug}`} className="flex min-h-[clamp(44px,3rem,52px)] min-w-0 flex-1 items-center gap-[12px] rounded-xl px-[4px]">
          <span aria-hidden="true" className={`orb orb-still orb-glow size-[clamp(32px,2.25rem,40px)] shrink-0 ${running ? "mini-orb-breathe" : ""}`} />
          <span className="min-w-0">
            <span className="block truncate text-[clamp(15px,0.95rem,19px)] font-medium leading-tight">{meditation.title}</span>
            <span className="block truncate font-mono text-[clamp(12px,0.75rem,14px)] tabular-nums text-kajal-soft">
              {running ? "Playing" : "Paused"} · {fmt(Math.min(elapsed, total))} / {fmt(total)}
            </span>
          </span>
        </Link>
        <button
          type="button"
          onClick={toggle}
          aria-label={running ? "Pause" : "Continue"}
          className="flex size-[clamp(44px,3rem,52px)] shrink-0 items-center justify-center rounded-full bg-kajal text-sandal hover:opacity-90"
        >
          {running ? <PauseIcon className="size-[clamp(22px,1.5rem,26px)]" /> : <PlayIcon className="size-[clamp(22px,1.5rem,26px)]" />}
        </button>
        <button
          type="button"
          onClick={end}
          aria-label="End meditation"
          className="flex size-[clamp(44px,3rem,52px)] shrink-0 items-center justify-center rounded-full text-kajal-soft hover:text-kajal"
        >
          <CloseIcon className="size-[clamp(22px,1.5rem,26px)]" />
        </button>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-40 flex flex-col overflow-x-hidden overflow-y-auto bg-sandal pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] text-kajal">
      <div className="relative mx-auto flex w-full max-w-3xl items-center justify-between px-4 pt-4 sm:px-6">
        {inSession || running ? (
          // Leaves the page but keeps the meditation playing, as the small bar above the tabs
          <Link
            href="/meditate"
            className="flex min-h-12 items-center gap-1 rounded-full border border-sandal-edge pl-2 pr-4 text-[0.9rem] font-medium hover:border-kajal-soft"
          >
            <DownIcon className="size-5" />
            Keep playing
          </Link>
        ) : (
          <Link
            href="/meditate"
            className="flex min-h-12 items-center gap-1 rounded-full border border-sandal-edge pl-2 pr-4 text-[0.9rem] font-medium hover:border-kajal-soft"
          >
            <BackIcon className="size-5" />
            Back
          </Link>
        )}
        {inSession || running ? (
          <button
            type="button"
            onClick={() => {
              end();
              router.push("/meditate");
            }}
            className="flex min-h-12 items-center rounded-full border border-sandal-edge px-5 text-[0.9rem] font-medium hover:border-kajal-soft"
          >
            End
          </button>
        ) : (
          <span className="font-mono text-[0.75rem] text-kajal-soft">{meditation.minutes} min</span>
        )}
      </div>

      <div className="relative flex flex-1 flex-col items-center justify-center px-4 py-6 text-center">
        <p className="font-mono text-[0.75rem] text-kajal-soft">{meditation.title}</p>
        <h1 className="mt-1 text-[1.4rem] font-medium tracking-tight">{state}</h1>

        <div className="relative mt-14 mb-4 flex size-[15rem] items-center justify-center sm:size-[19rem]" aria-hidden="true">
          <div className={`orb-halo ${halo}`} />
          <div className={`orb orb-still orb-glow size-full ${orb}`} />
        </div>

        <p className="mt-10 min-h-[4.5rem] max-w-[34ch] text-[1rem] leading-relaxed text-kajal-soft" aria-live="polite">
          {line ?? meditation.description}
        </p>
        <p className="mt-2 font-mono text-[0.8rem] tabular-nums text-kajal-soft">
          {fmt(Math.min(elapsed, total))} / {fmt(total)}
        </p>

        <button
          type="button"
          onClick={toggle}
          aria-label={running ? "Pause" : done ? "Begin again" : elapsed ? "Continue" : "Begin"}
          className="mt-6 flex size-16 items-center justify-center rounded-full bg-kajal text-sandal hover:opacity-90"
        >
          {running ? <PauseIcon /> : <PlayIcon />}
        </button>
      </div>

      <div className="relative mb-8 flex justify-center px-4">
        <button
          type="button"
          onClick={() => setSoundOpen(true)}
          aria-haspopup="dialog"
          className="flex min-h-12 items-center gap-2 rounded-full border border-sandal-edge px-5 text-[0.9rem] font-medium text-kajal-soft hover:border-kajal-soft hover:text-kajal"
        >
          <SpeakerIcon className="size-5" />
          Sound
        </button>
      </div>

      <SutraSheet open={soundOpen && hasTurn} onClose={() => setSoundOpen(false)}>
        <SheetTitle className="sheet-title mb-5">Sound</SheetTitle>
        <div className="flex flex-col gap-5">
          <fieldset>
            <legend className="mb-2 px-1 font-mono text-[0.75rem] text-kajal-soft">Voice</legend>
            <div className="flex flex-wrap gap-1 rounded-xl border border-sandal-edge bg-sandal p-1">
              {VOICES.map((v) => (
                <label key={v.id} className={seg(meditationVoice === v.id)}>
                  <input
                    type="radio"
                    name="voice"
                    value={v.id}
                    checked={meditationVoice === v.id}
                    onChange={() => chooseVoice(v.id as VoiceId)}
                    className="sr-only"
                  />
                  {v.name}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-2 px-1 font-mono text-[0.75rem] text-kajal-soft">Background sound</legend>
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-sandal-edge bg-sandal p-1">
              {SOUNDS.map((s) => (
                <label key={s.id} className={seg(sound === s.id)}>
                  <input
                    type="radio"
                    name="sound"
                    value={s.id}
                    checked={sound === s.id}
                    onChange={() => setSound(s.id)}
                    className="sr-only"
                  />
                  {s.name}
                </label>
              ))}
            </div>
          </fieldset>
          <button
            type="button"
            onClick={() => setSoundOpen(false)}
            className="sheet-action flex w-full items-center justify-center rounded-2xl bg-kajal px-5 font-semibold text-sandal hover:opacity-90"
          >
            Done
          </button>
        </div>
      </SutraSheet>
    </div>
  );
}
