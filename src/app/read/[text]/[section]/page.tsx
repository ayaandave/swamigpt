import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { allTexts, getText, passageHref, shortRef } from "@/lib/scripture/library";
import { JsonLd, SITE, breadcrumbs, pageMeta } from "@/lib/seo";
import { listLabel } from "@/components/HairlineRow";

export function generateStaticParams() {
  return allTexts().flatMap((t) => t.sections.map((s) => ({ text: t.id, section: s.key })));
}

async function load(props: PageProps<"/read/[text]/[section]">) {
  const { text, section } = await props.params;
  const t = getText(text);
  const s = t?.sections.find((s) => s.key === section);
  return t && s ? { t, s, label: `${t.sectionLabel} ${t.sections.indexOf(s) + 1}` } : undefined;
}

export async function generateMetadata(props: PageProps<"/read/[text]/[section]">): Promise<Metadata> {
  const found = await load(props);
  if (!found) return {};
  const { t, s, label } = found;
  const name = `${t.numberedSections ? `${t.short} ${label.toLowerCase()}: ` : ""}${s.name}`;
  return pageMeta({
    title: `${name} · SwamiGPT`,
    description: `${name}: all ${s.passages.length} ${t.passageLabel}s from ${t.title}, each with its meaning in plain words.`,
    path: `/read/${t.id}/${s.key}`,
  });
}

export default async function SectionPage(props: PageProps<"/read/[text]/[section]">) {
  const found = await load(props);
  if (!found) notFound();
  const { t, s, label } = found;

  return (
    <div className="pt-8">
      <JsonLd
        data={{
          "@graph": [
            {
              "@type": "Chapter",
              name: s.name,
              url: `${SITE}/read/${t.id}/${s.key}`,
              isPartOf: { "@type": "Book", name: t.title, url: `${SITE}/read/${t.id}` },
              inLanguage: "en",
            },
            breadcrumbs([
              { name: "Home", path: "/" },
              { name: "Learn", path: "/learn" },
              { name: t.title, path: `/read/${t.id}` },
              { name: s.name, path: `/read/${t.id}/${s.key}` },
            ]),
          ],
        }}
      />
      <Link href={`/read/${t.id}`} className="inline-flex min-h-11 items-center text-[0.95rem] font-semibold text-kesar-deep hover:underline">
        ← {t.title}
      </Link>
      {t.numberedSections && (
        <p className="mt-3 text-[0.8125rem] text-kajal-soft">
          {t.short} · {label}
        </p>
      )}
      <h1 className="mt-1 break-words font-display text-[1.75rem] leading-tight">{s.name}</h1>

      <ol className="mt-6">
        {s.passages.map((p, i) => {
          // Upanishads and prose books have parts within a section: label each new one
          // ("Part 1.2", or the chapter title when there is one)
          const part = p.number.includes(".") ? p.number.slice(0, p.number.lastIndexOf(".")) : "";
          const prev = s.passages[i - 1];
          const newPart = part && !prev?.number.startsWith(part + ".");
          return (
            <li key={p.id} className="border-b border-sandal-edge last:border-b-0">
              {newPart && (
                <h2 className={`${listLabel} ${i > 0 ? "pt-8" : "pt-2"}`}>
                  {p.partName ? `${part}. ${p.partName}` : `Part ${part}`}
                </h2>
              )}
              <Link href={passageHref(p)} className="flex min-h-16 items-center gap-4 py-3 text-kajal hover:text-kesar-deep">
                <span className="min-w-12 shrink-0 self-start pt-1 font-mono text-[0.875rem] text-kesar-deep">{shortRef(p)}</span>
                <span className="min-w-0 flex-1 break-words">
                  {p.speaker && <span className="block text-[0.8125rem] leading-snug text-kajal-soft">{p.speaker}</span>}
                  <span className="line-clamp-2 text-[1.05rem] leading-relaxed">{p.plain ?? p.translation}</span>
                </span>
                <span aria-hidden="true" className="shrink-0 text-[1.4rem] leading-none text-kajal-soft">
                  ›
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
