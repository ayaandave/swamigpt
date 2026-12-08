import Link from "next/link";
import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { ExampleAnswer } from "@/components/home/ExampleAnswer";

export const metadata: Metadata = pageMeta({
  title: "About SwamiGPT",
  description: "A real answer from SwamiGPT, and why a high schooler built a guide to the Hindu scriptures.",
  path: "/about",
});

// Moved off the home screen: a real example answer, the founder's story and the small print links
export default function AboutPage() {
  return (
    <div className="pt-6 pb-6 sm:pt-10">
      <h1 className="font-display text-[1.75rem] leading-tight">About SwamiGPT</h1>
      <p className="mt-2 max-w-[48ch] text-[1rem] leading-snug text-kajal-soft">
        Answers only from real verses of the Gita, the Upanishads and more. Every one linked.
      </p>

      <ExampleAnswer />

      <section className="mt-14">
        <h2 className="font-display text-[1.2rem] leading-tight">Why I built this</h2>
        <div className="mt-4 flex max-w-[60ch] flex-col gap-3 text-[1rem] leading-[1.7] text-kajal-soft">
          <p>
            I&apos;m a high schooler. Last year I was stressed about everything: SATs, college, figuring out who I want
            to be. I wanted my Hindu scriptures to help, but they felt hard to understand and far from my everyday life.
          </p>
          <p>
            Then I got to meet <strong>Swami Paramatmananda</strong>. I asked him one question:{" "}
            <em>how do I stop being stressed, and how do I find what I&apos;m passionate about?</em>
          </p>
          <p className="font-display text-[1.15rem] leading-snug text-kesar-deep">That same day, I started SwamiGPT.</p>
          <p className="text-kajal-soft">— the founder</p>
        </div>
      </section>

      <nav aria-label="More about SwamiGPT" className="mt-14 flex flex-wrap gap-x-6 gap-y-2 text-[0.95rem] text-kajal-soft">
        <Link href="/sources" className="min-h-12 content-center underline-offset-4 hover:underline">
          Sources &amp; safety
        </Link>
        <Link href="/privacy" className="min-h-12 content-center underline-offset-4 hover:underline">
          Privacy
        </Link>
        <Link href="/terms" className="min-h-12 min-w-12 content-center text-center underline-offset-4 hover:underline">
          Terms
        </Link>
      </nav>
    </div>
  );
}
