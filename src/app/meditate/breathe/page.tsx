import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { BreathingPlayer } from "@/components/BreathingPlayer";

export const metadata: Metadata = pageMeta({
  title: "Calm breathing: slow breathing backed by research · SwamiGPT",
  description:
    "Breathe at about six breaths a minute with a glowing guide, check how you feel before and after, and see the studies behind it.",
  path: "/meditate/breathe",
});

export default function BreathePage() {
  return <BreathingPlayer />;
}
