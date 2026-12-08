import Link from "next/link";
import type { Metadata } from "next";
import { ALT_NAMES, APP_STORE_URL, HOME_DESCRIPTION, HOME_TITLE, JsonLd, ORGANIZATION, SITE, SITE_NAME, pageMeta } from "@/lib/seo";
import { Suspense } from "react";
import { HomeGreeting } from "@/components/home/HomeGreeting";
import { HomeAsk } from "@/components/home/HomeAsk";
import { TodayCard } from "@/components/home/TodayCard";
import { HomeRows } from "@/components/home/HomeRows";
import { InstallApp } from "@/components/InstallApp";
import { dailyEntries } from "@/lib/daily";
import { OldAskLink } from "@/components/home/OldAskLink";
import { MEDITATIONS } from "@/lib/meditations";

const MEDITATION_SUMMARIES = MEDITATIONS.map(({ slug, title, minutes }) => ({ slug, title, minutes }));

// The home screen ("One thing today"): a greeting, today's verse as the one standout, a slim
// question box, and quiet rows for today's meditation, the next lesson, the streak and About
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
      <HomeGreeting />
      <TodayCard entries={dailyEntries()} />
      <HomeAsk />
      <HomeRows meditations={MEDITATION_SUMMARIES} />
      <InstallApp />
      <nav aria-label="Small print" className="mt-10 flex flex-wrap gap-x-6 text-[0.875rem] text-kajal-soft">
        <Link href="/sources" className="min-h-11 content-center underline-offset-4 hover:underline">
          Sources &amp; safety
        </Link>
        <Link href="/privacy" className="min-h-11 content-center underline-offset-4 hover:underline">
          Privacy
        </Link>
        <Link href="/terms" className="min-h-11 min-w-11 content-center text-center underline-offset-4 hover:underline">
          Terms
        </Link>
      </nav>
    </div>
  );
}
