import Link from "next/link";
import type { ReactNode } from "react";

// The round outline that holds a row's icon
export const rowIcon =
  "flex size-[clamp(44px,2.75rem,52px)] shrink-0 items-center justify-center rounded-full border border-sandal-edge text-kesar-deep";

// One quiet row in a hairline list (Home, Meditate, Learn): an optional icon, a small line above the
// title, and › when it goes somewhere. A link with href, a button with onClick, otherwise plain.
export function HairlineRow({
  href,
  onClick,
  lead,
  kicker,
  title,
  note,
  below,
  haspopup,
  current,
}: {
  href?: string;
  onClick?: () => void;
  lead?: ReactNode;
  kicker?: ReactNode;
  title: ReactNode;
  note?: string;
  below?: ReactNode; // anything under the note, like a course's thin progress line
  haspopup?: boolean;
  current?: boolean; // marks the step you are on, like the next lesson in a course
}) {
  const body = (
    <>
      {lead}
      <span className="min-w-0 flex-1 break-words hyphens-auto">
        {kicker && <span className="block text-[0.8125rem] leading-snug text-kajal-soft">{kicker}</span>}
        <span className="block font-display text-[1.1rem] leading-snug">{title}</span>
        {note && <span className="mt-0.5 block text-[0.875rem] leading-snug text-kajal-soft">{note}</span>}
        {below}
      </span>
      {(href || onClick) && (
        <span aria-hidden="true" className="shrink-0 text-[1.4rem] leading-none text-kajal-soft">
          ›
        </span>
      )}
    </>
  );
  const cls = "flex min-h-16 w-full items-center gap-[clamp(12px,1rem,18px)] py-3 text-left text-kajal";
  return (
    <li className="border-b border-sandal-edge last:border-b-0">
      {href ? (
        <Link href={href} aria-current={current ? "step" : undefined} className={`${cls} hover:text-kesar-deep`}>
          {body}
        </Link>
      ) : onClick ? (
        <button type="button" onClick={onClick} aria-haspopup={haspopup ? "dialog" : undefined} className={`${cls} hover:text-kesar-deep`}>
          {body}
        </button>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </li>
  );
}

// The small capitals label above a hairline list, like "Try asking" on /ask
export const listLabel = "mb-1 font-mono text-[0.75rem] font-normal tracking-wide text-kajal-soft uppercase";
