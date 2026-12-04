import Link from "next/link";
import type { Metadata } from "next";
import { ALT_NAMES, APP_STORE_URL, HOME_DESCRIPTION, HOME_TITLE, JsonLd, ORGANIZATION, SITE, SITE_NAME, pageMeta } from "@/lib/seo";
import { Suspense } from "react";
import { HomeHero } from "@/components/home/HomeHero";
import { HomeAsk } from "@/components/home/HomeAsk";
import { PASSAGES } from "@/lib/scripture/library";
import { ContinueLesson } from "@/components/home/ContinueLesson";
import { TodayCard } from "@/components/home/TodayCard";
import { PracticeStreak } from "@/components/PracticeStreak";
import { InstallApp } from "@/components/InstallApp";
import { dailyEntries } from "@/lib/daily";
import { OldAskLink } from "@/components/home/OldAskLink";
import { AskIcon, LearnIcon, MeditateIcon, ReadIcon } from "@/components/icons";
import { ExampleAnswer } from "@/components/home/ExampleAnswer";
import { TodayMeditation } from "@/components/home/TodayMeditation";
import { MEDITATIONS } from "@/lib/meditations";

const MEDITATION_SUMMARIES = MEDITATIONS.map(({ slug, title, minutes, description }) => ({ slug, title, minutes, description }));

const TILES = [
  { href: "/ask", title: "Ask", line: "Real answers from the scriptures, for your question", Icon: AskIcon },
  { href: "/learn", title: "Learn", line: "47 short lessons: the Gita, karma, yoga and stories of the gods", Icon: LearnIcon },
  { href: "/meditate", title: "Meditate", line: "Guided meditations and mantras, read aloud", Icon: MeditateIcon },
  { href: "/learn#read", title: "Read", line: "The Gita, 10 Upanishads, the Yoga Sutras and Vivekananda", Icon: ReadIcon },
];



// The home screen: what SwamiGPT is, in one look, and the way in to each part
export const metadata: Metadata = pageMeta({ title: HOME_TITLE, description: HOME_DESCRIPTION, path: "/" });

// Tells search engines and AI assistants what SwamiGPT is, in their own terms
const SITE_DATA = {
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE}/#website`,
      name: SITE_NAME,
      alternateName: ALT_NAMES,
      url: SITE,
      description: HOME_DESCRIPTION,
      inLanguage: "en",
      publisher: { "@id": `${SITE}/#organization` },
    },
    ORGANIZATION,
    {
      "@type": "WebApplication",
      name: SITE_NAME,
      alternateName: ALT_NAMES,
      url: SITE,
      description: HOME_DESCRIPTION,
      applicationCategory: "EducationalApplication",
      operatingSystem: "Any (web browser)",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      publisher: { "@id": `${SITE}/#organization` },
    },
    {
      "@type": "MobileApplication",
      name: SITE_NAME,
      alternateName: ALT_NAMES,
      url: APP_STORE_URL,
      installUrl: APP_STORE_URL,
      description: HOME_DESCRIPTION,
      applicationCategory: "EducationalApplication",
      operatingSystem: "iOS",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      publisher: { "@id": `${SITE}/#organization` },
    },
  ],
};

export default function Home() {
  return (
    <div className="pb-6">
      <JsonLd data={SITE_DATA} />
      <Suspense>
        <OldAskLink />
      </Suspense>
      <HomeHero>
        <HomeAsk passages={PASSAGES.length} />
      </HomeHero>
      <TodayCard entries={dailyEntries()} />
      <TodayMeditation meditations={MEDITATION_SUMMARIES} />
      <ContinueLesson />
      <PracticeStreak className="mt-6" />

      <ExampleAnswer />

      <section aria-label="What you can do" className="mt-12 grid grid-cols-2 gap-2.5 [perspective:900px] sm:gap-3">
        {TILES.map(({ href, title, line, Icon }) => (
          <Link key={href} href={href} className="tile flex min-h-36 flex-col gap-4 rounded-2xl border border-sandal-edge bg-sandal-deep p-4 text-kajal hover:border-kesar/50">
            <span className="gold-chip flex size-10 items-center justify-center rounded-xl">
              <Icon className="size-5" />
            </span>
            <span>
              <span className="block font-display text-[1.1rem] leading-tight">{title}</span>
              <span className="mt-1 block text-[0.85rem] leading-snug text-kajal-soft">{line}</span>
            </span>
          </Link>
        ))}
      </section>

      <InstallApp />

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

      <nav aria-label="About SwamiGPT" className="mt-14 flex flex-wrap gap-x-6 gap-y-2 text-[0.95rem] text-kajal-soft">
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
