"use client";

import { useOverlayTurn } from "@/lib/overlay-queue";
import { SheetTitle, SutraSheet } from "./SutraSheet";
import { MalaRing } from "./MalaRing";

type Props = {
  total: number;
  done: number[];
  fresh: number;
  onNext?: () => void;
  onClose: () => void;
};

// Petals fall at spread-out but fixed spots, so every render draws the same shower
const PETALS = Array.from({ length: 22 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: ((i * 13) % 20) / 10,
  duration: 3.5 + ((i * 7) % 10) / 5,
  size: 10 + ((i * 5) % 9),
  color: i % 3 === 0 ? "#ffb347" : i % 3 === 1 ? "#d9741a" : "#f2c14e",
}));

// Shown the moment a lesson is marked done: the new bead drops onto the mala. A sheet, so it
// waits its turn (OverlayQueue) and swipes away like every other popup.
export function MalaCelebration({ total, done, fresh, onNext, onClose }: Props) {
  const complete = done.length >= total;
  const shown = useOverlayTurn("mala", true);

  const petals =
    complete &&
    PETALS.map((p, i) => (
      <span
        key={i}
        aria-hidden="true"
        className="petal pointer-events-none absolute top-0 rounded-[60%_10%]"
        style={
          {
            left: `${p.left}%`,
            width: p.size,
            height: p.size * 1.4,
            background: p.color,
            "--delay": `${0.9 + p.delay}s`,
            "--t": `${p.duration}s`,
          } as React.CSSProperties
        }
      />
    ));

  return (
    <SutraSheet open={shown} onClose={onClose} backdrop={petals}>
      <div className="flex flex-col items-center text-center">
        <MalaRing total={total} done={done} fresh={fresh} celebrate={complete} size={250} />
        <SheetTitle className="sheet-title mt-1">{complete ? "Your mala is complete" : "A new bead for your mala"}</SheetTitle>
        <p className="mt-2 text-[1.05rem] text-kajal-soft">
          {complete
            ? `All ${total} lessons done. Well walked.`
            : `Lesson ${fresh + 1} done. ${total - done.length} ${total - done.length === 1 ? "bead" : "beads"} to go.`}
        </p>
        <div className="mt-6 flex w-full flex-col gap-3">
          {onNext && !complete && (
            <button
              type="button"
              onClick={onNext}
              className="sheet-action rounded-xl bg-kesar px-7 font-bold text-on-kesar hover:bg-kesar-deep hover:text-sandal"
            >
              Next lesson
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="sheet-action rounded-xl border border-kajal px-7 font-semibold hover:bg-kajal hover:text-sandal"
          >
            {complete ? "Close" : "Stay here"}
          </button>
        </div>
      </div>
    </SutraSheet>
  );
}
