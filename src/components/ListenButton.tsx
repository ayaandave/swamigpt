"use client";

import { useEffect, useRef, useState } from "react";
import { speak, stopSpeaking } from "@/lib/speak";
import { useSettings } from "@/lib/settings";
import { getVoice } from "@/lib/voices";
import { SpeakerIcon, StopIcon } from "./icons";
import { UsageRing } from "./UsageRing";

type Props = {
  text: string;
  save?: boolean; // fixed text (lesson, verse): keep the audio so replays cost nothing
  onSpeakingChange?: (speaking: boolean) => void;
  onDark?: boolean;
  label?: string; // shorter words for tight spots (the home card says just "Listen")
  compact?: boolean; // padding that stops growing with big text, for narrow cards
  slim?: boolean; // clamped height, padding and words, for a docked bar (the passage reader)
};

export function ListenButton({ text, onSpeakingChange, onDark = false, save = false, label, compact = false, slim = false }: Props) {
  const { voice, speed } = useSettings();
  const [playing, setPlaying] = useState(false);
  const mine = useRef(false); // this button started what's playing now

  // Leaving the page stops this button's audio, but never audio another button started
  useEffect(() => () => void (mine.current && stopSpeaking()), []);

  const set = (v: boolean) => {
    mine.current = v;
    setPlaying(v);
    onSpeakingChange?.(v);
  };

  const toggle = () => {
    if (playing) {
      stopSpeaking();
      set(false);
      return;
    }
    speak(text, voice, speed, { onStart: () => set(true), onEnd: () => set(false), onStop: () => set(false) }, save);
    set(true);
  };

  // The usage ring sits beside the button once half of listening is used
  return (
    <span className={`inline-flex items-center gap-1 ${slim ? "" : "flex-wrap"}`}>
    <button
      type="button"
      onClick={toggle}
      aria-pressed={playing}
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full ${
        slim
          ? "min-h-[clamp(44px,2.75rem,52px)] gap-2 px-[clamp(16px,1.25rem,22px)] text-[clamp(15px,1rem,19px)]"
          : `min-h-12 text-[1rem] ${compact ? "gap-2 px-[clamp(16px,1.25rem,22px)]" : "gap-2.5 px-5"}`
      } font-semibold transition-colors ${
        playing
          ? "bg-kajal text-sandal"
          : onDark
            ? "bg-flame text-on-kesar hover:bg-sandal"
            : "bg-kesar text-on-kesar hover:bg-kesar-deep hover:text-sandal"
      }`}
    >
      {playing ? <StopIcon /> : <SpeakerIcon />}
      {playing ? "Stop" : (label ?? `Listen with ${getVoice(voice).name}`)}
    </button>
    <UsageRing kind="voice" />
    </span>
  );
}
