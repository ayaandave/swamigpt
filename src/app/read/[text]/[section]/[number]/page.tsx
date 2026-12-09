import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PASSAGES, attribution, getPassage, getText, passageHref, shortRef, type Passage } from "@/lib/scripture/library";
import { JsonLd, ORGANIZATION, SITE, breadcrumbs, pageMeta } from "@/lib/seo";
import { caption, whoSays } from "@/lib/scripture/who";
import { ListenButton } from "@/components/ListenButton";

export function generateStaticParams() {
  return PASSAGES.map((p) => ({ text: p.textId, section: p.section, number: p.number }));
}

async function load(props: PageProps<"/read/[text]/[section]/[number]">) {
  const { text, section, number } = await props.params;
  return getPassage(text, section, number);
}

export async function generateMetadata(props: PageProps<"/read/[text]/[section]/[number]">): Promise<Metadata> {
  const found = await load(props);
  if (!found) return {};
  const p = found.passage;
  // The verse as a picture, for link previews in messages and social apps
  return pageMeta({
    title: `${p.source} meaning · SwamiGPT`,
    description: p.plain ?? p.translation,
    path: passageHref(p),
    image: `/api/card?id=${encodeURIComponent(p.id)}`,
    type: "article",
  });
}

// The passage as structured data: its words, who says them, the book it's from, the translator,
// and its meaning in plain words, so search engines and AI assistants can quote it correctly
function passageData(p: Passage) {
  const t = getText(p.textId);
  const sectionPath = `/read/${p.textId}/${p.section}`;
  return {
    "@graph": [
      {
        "@type": "Quotation",
        "@id": `${SITE}${passageHref(p)}#passage`,
        name: p.source,
        url: `${SITE}${passageHref(p)}`,
        text: p.translation,
        ...(p.plain && { abstract: p.plain }),
        ...(p.speaker && { spokenByCharacter: { "@type": "Person", name: p.speaker } }),
        ...(p.translator && { translator: { "@type": "Person", name: p.translator.replace(/\s*\(.*\)$/, "") } }),
        ...(t && { isPartOf: { "@type": "Book", name: t.title, url: `${SITE}/read/${t.id}` } }),
        inLanguage: "en",
        isAccessibleForFree: true,
        publisher: ORGANIZATION,
      },
      breadcrumbs([
        { name: "Home", path: "/" },
        { name: "Learn", path: "/learn" },
        ...(t ? [{ name: t.title, path: `/read/${t.id}` }] : []),
        { name: p.sectionName, path: sectionPath },
        { name: p.source, path: passageHref(p) },
      ]),
    ],
  };
}

export default async function PassagePage(props: PageProps<"/read/[text]/[section]/[number]">) {
  const found = await load(props);
  if (!found) notFound();
  const { passage: p, prev, next } = found;
  // Names the book, not just a number like "10.11" that other texts share; the id goes along too
  const question = `What does this passage from ${caption(p)} mean for my life?`;
  const [firstThoughts, ...moreThoughts] = p.commentary ?? [];
  const commentator = getText(p.textId)?.commentaryBy;

  const listenText = [`${whoSays(p)}:`, p.translation, p.plain && `In plain words: ${p.plain}`, ...(p.commentary ?? [])]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="pt-8">
      <JsonLd data={passageData(p)} />
      <Link href={`/read/${p.textId}/${p.section}`} className="inline-flex min-h-11 items-center text-[0.95rem] font-semibold text-kesar-deep hover:underline">
        ← {p.sectionName}
      </Link>
      <h1 className="mt-3 font-display text-[1.75rem] leading-tight">{p.source}</h1>
      {attribution(p) && <p className="mt-1 text-[1rem] text-kajal-soft">{attribution(p)}</p>}

      {/* The verse on the page itself, no box: Sanskrit, then the translation in display type,
          between two hairlines, like a page in a book */}
      <figure className="m-0 mt-8 border-y border-sandal-edge py-7">
        {p.sanskrit && (
          <p lang="sa" className="whitespace-pre-line break-words text-[1.3rem] leading-[1.8] text-kesar-deep">
            {p.sanskrit}
          </p>
        )}
        {p.transliteration && (
          <p className="mt-3 whitespace-pre-line break-words text-[0.875rem] italic leading-relaxed text-kajal-soft">
            {p.transliteration}
          </p>
        )}
        <blockquote
          className={`m-0 max-w-[62ch] whitespace-pre-line break-words font-deva text-[1.35rem] leading-[1.6] ${p.sanskrit || p.transliteration ? "mt-6" : ""}`}
        >
          {p.translation}
        </blockquote>
        {p.plain && (
          <p className="mt-5 max-w-[62ch] text-[1.05rem] leading-[1.75] text-kajal-soft">
            <span className="font-medium text-kajal">In plain words: </span>
            {p.plain}
          </p>
        )}
      </figure>

      <Link
        href={`/ask?ask=${encodeURIComponent(question)}&about=${encodeURIComponent(p.id)}`}
        className="-mx-1 mt-4 inline-flex min-h-11 items-center gap-1.5 px-1 text-[1rem] font-semibold text-kesar-deep underline-offset-4 hover:underline"
      >
        Ask the Swami about this
        <span aria-hidden="true">→</span>
      </Link>

      {firstThoughts && commentator && (
        <section className="mt-10">
          <h2 className="font-display text-[1.25rem]">{commentator} explains</h2>
          <div className="mt-3 flex max-w-[62ch] flex-col gap-4 text-[1.05rem] leading-[1.75]">
            <p>{firstThoughts}</p>
            {moreThoughts.length > 0 && (
              <details className="group">
                <summary className="-mx-1 inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 px-1 font-semibold text-kesar-deep underline-offset-4 hover:underline group-open:hidden">
                  Keep reading
                  <span aria-hidden="true">↓</span>
                </summary>
                <div className="flex flex-col gap-4">
                  {moreThoughts.map((t, i) => (
                    <p key={i}>{t}</p>
                  ))}
                </div>
              </details>
            )}
          </div>
        </section>
      )}

      {/* Room at the end so the docked bar never covers the last lines */}
      <div aria-hidden="true" className="h-[var(--ask-dock-height)]" />
      <ReaderDock prev={prev} next={next} listenText={listenText} />
    </div>
  );
}

const dockLink =
  "flex min-h-[clamp(44px,2.75rem,52px)] min-w-0 items-center gap-1 rounded-full px-[clamp(8px,0.5rem,12px)] font-display text-[clamp(15px,1rem,19px)] hover:text-kesar-deep";

// A slim bar docked above the tab bar (and the mini-player): Previous, Listen, Next.
// It's measured like the Ask box (--ask-dock-height), so toasts sit above it.
function ReaderDock({ prev, next, listenText }: { prev?: Passage; next?: Passage; listenText: string }) {
  return (
    <nav
      aria-label="Passages"
      className="reader-dock fixed inset-x-[12px] bottom-[calc(var(--tab-bar-height)+var(--mini)+8px)] z-20 mx-auto grid max-w-[calc(48rem-1.5rem)] grid-cols-[1fr_auto_1fr] items-center gap-[6px] rounded-full border border-sandal-edge bg-sandal-deep/95 p-[4px] shadow-[0_12px_40px_-16px_rgba(0,0,0,.8)] backdrop-blur-xl md:bottom-[calc(var(--mini)+16px)]"
    >
      {prev ? (
        <Link href={passageHref(prev)} className={`${dockLink} justify-self-start`}>
          <span aria-hidden="true" className="text-[1.3em] leading-none text-kajal-soft">‹</span>
          <span className="sr-only">Previous: </span>
          <span className="truncate">{shortRef(prev)}</span>
        </Link>
      ) : (
        <span />
      )}
      <ListenButton save slim label="Listen" text={listenText} />
      {next ? (
        <Link href={passageHref(next)} className={`${dockLink} justify-self-end`}>
          <span className="sr-only">Next: </span>
          <span className="truncate">{shortRef(next)}</span>
          <span aria-hidden="true" className="text-[1.3em] leading-none text-kajal-soft">›</span>
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
