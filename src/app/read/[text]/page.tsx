import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { allTexts, getText } from "@/lib/scripture/library";
import { JsonLd, ORGANIZATION, SITE, breadcrumbs, pageMeta } from "@/lib/seo";
import { HairlineRow, listLabel, rowIcon } from "@/components/HairlineRow";

export function generateStaticParams() {
  return allTexts().map((t) => ({ text: t.id }));
}

export async function generateMetadata(props: PageProps<"/read/[text]">): Promise<Metadata> {
  const t = getText((await props.params).text);
  return t ? pageMeta({ title: `${t.title} · SwamiGPT`, description: t.description, path: `/read/${t.id}` }) : {};
}

export default async function TextPage(props: PageProps<"/read/[text]">) {
  const t = getText((await props.params).text);
  if (!t) notFound();

  return (
    <div className="pt-8">
      <JsonLd
        data={{
          "@graph": [
            {
              "@type": "Book",
              name: t.title,
              url: `${SITE}/read/${t.id}`,
              description: t.description,
              inLanguage: "en",
              isAccessibleForFree: true,
              publisher: ORGANIZATION,
              hasPart: t.sections.map((s) => ({ "@type": "Chapter", name: s.name, url: `${SITE}/read/${t.id}/${s.key}` })),
            },
            breadcrumbs([
              { name: "Home", path: "/" },
              { name: "Learn", path: "/learn" },
              { name: t.title, path: `/read/${t.id}` },
            ]),
          ],
        }}
      />
      <Link href="/learn" className="inline-flex min-h-11 items-center text-[0.95rem] font-semibold text-kesar-deep hover:underline">
        ← Learn
      </Link>
      <h1 className="mt-3 break-words font-display text-[1.75rem] leading-tight">{t.title}</h1>
      <p className="mt-2 max-w-[44ch] text-[0.95rem] text-kajal-soft">{t.description}</p>

      <section aria-labelledby="sections-title" className="mt-8">
        <h2 id="sections-title" className={listLabel}>
          {t.sectionLabel}s
        </h2>
        <ol>
          {t.sections.map((s, i) => (
            <HairlineRow
              key={s.key}
              href={`/read/${t.id}/${s.key}`}
              lead={
                <span aria-hidden="true" className={`${rowIcon} font-mono text-[0.875rem]`}>
                  {i + 1}
                </span>
              }
              title={s.name}
              note={`${s.passages.length} ${t.passageLabel}s`}
            />
          ))}
        </ol>
      </section>
    </div>
  );
}
