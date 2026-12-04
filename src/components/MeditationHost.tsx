"use client";

import { usePathname } from "next/navigation";
import { MEDITATIONS } from "@/lib/meditations";
import { useNowPlaying } from "@/lib/now-playing";
import { MeditationPlayer } from "./MeditationPlayer";

// Lives in the root layout, so a meditation keeps playing when you open another page.
// On the meditation's own page it fills the screen; anywhere else it is the small bar above the tabs.
export function MeditationHost() {
  const path = usePathname();
  const playing = useNowPlaying();
  const onPage = MEDITATIONS.find((m) => path === `/meditate/${m.slug}`);
  const meditation = onPage ?? MEDITATIONS.find((m) => m.slug === playing);
  if (!meditation) return null;
  // Opening a different meditation ends the one playing (its key changes, so it stops and resets)
  return <MeditationPlayer key={meditation.slug} meditation={meditation} collapsed={!onPage} />;
}
