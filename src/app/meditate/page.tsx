import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { GROUPS, MEDITATIONS } from "@/lib/meditations";
import { MANTRAS } from "@/lib/mantras";
import { HairlineRow, listLabel, rowIcon } from "@/components/HairlineRow";
import { PlayIcon } from "@/components/icons";
import { MeditateRows } from "@/components/meditate/MeditateRows";
import { StartCard } from "@/components/meditate/StartCard";

export const metadata: Metadata = pageMeta({
  title: "Guided meditations and mantras · SwamiGPT",
  description:
    "Calm guided meditations read aloud, from a three-minute reset to sleep, and mantras like Om and the Gayatri with real chanting and a mala counter.",
  path: "/meditate",
});

// M1: one start card (the only standout), then quiet hairline rows: other ways in, sessions by
// group, mantras.
export default function MeditatePage() {
  return (
    <div className="pt-10 pb-4">
      <h1 className="text-[1.75rem] font-medium leading-tight tracking-tight">Meditate</h1>
      <p className="mt-2 max-w-[44ch] text-[0.95rem] text-kajal-soft">
        Choose what fits this moment. The gold circle will breathe with you.
      </p>

      <StartCard />
      <MeditateRows />

      {GROUPS.map((g) => {
        const sessions = MEDITATIONS.filter((m) => m.group === g.id);
        if (!sessions.length) return null;
        return (
          <section key={g.id} aria-labelledby={`group-${g.id}`} className="mt-10">
            <h2 id={`group-${g.id}`} className={listLabel}>
              {g.title}
            </h2>
            <ul className="border-t border-sandal-edge">
              {sessions.map((m) => (
                <HairlineRow
                  key={m.slug}
                  href={`/meditate/${m.slug}`}
                  lead={
                    <span className={rowIcon}>
                      <PlayIcon className="size-[16px] translate-x-px" />
                    </span>
                  }
                  kicker={`${m.minutes} min`}
                  title={m.title}
                />
              ))}
            </ul>
          </section>
        );
      })}

      <section aria-labelledby="group-mantras" className="mt-10">
        <h2 id="group-mantras" className={listLabel}>
          Mantras
        </h2>
        <ul className="border-t border-sandal-edge">
          {MANTRAS.map((m) => (
            <HairlineRow
              key={m.slug}
              href={`/meditate/mantra/${m.slug}`}
              kicker={
                <span lang="sa" className="font-display text-[1rem] text-kesar-deep">
                  {m.sanskritName}
                </span>
              }
              title={m.title}
              note={m.short}
            />
          ))}
        </ul>
      </section>
    </div>
  );
}
