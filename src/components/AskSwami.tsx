"use client";

import Link from "next/link";
import { rememberReturn } from "@/lib/after-login";
import { useEffect, useRef, useState } from "react";
import { askSwami } from "@/lib/ask";
import type { SwamiAnswer } from "@/lib/swami";
import { useSettings, type Depth } from "@/lib/settings";
import { saveTurn } from "@/lib/history";
import { useAuth } from "@/lib/supabase";
import { useIsClient } from "@/lib/store";
import { Om } from "./Om";
import { SheetTitle, SutraSheet } from "./SutraSheet";
import { useOverlayTurn } from "@/lib/overlay-queue";
import type { Verse } from "@/lib/scripture/types";
import { QuestionsLeft, SeePlusButton } from "./PlusPaywall";
import { SaveVerseButton } from "./SaveVerseButton";
import { followUps, suggestedQuestions } from "@/lib/suggestions";
import { markPractice } from "@/lib/practice";
import { track } from "@/lib/events";
import { caption, whoSays } from "@/lib/scripture/who";
import { ListenButton } from "./ListenButton";
import { UsageRing } from "./UsageRing";
import { refreshUsage } from "@/lib/usage";
import { ShareButton } from "./ShareButton";
import { ReportAnswer } from "./ReportAnswer";
import { AnswerFeedback } from "./AnswerFeedback";
import { CheckIcon, MicIcon, SendIcon, StopIcon } from "./icons";
import { MemoryNotice } from "./SwamiMemory";

// The longest question the server accepts (app/api/ask), so nothing typed is ever thrown away
const MAX_QUESTION = 2000;
type Turn = {
  id: number;
  question: string;
  depth: Depth;
  answer?: SwamiAnswer;
  partial?: string[]; // the answer so far, while it's being written
};

// initialDraft: a question handed over from elsewhere (e.g. a verse page), typed in but not sent.
// autoAsk: a question to ask straight away (from the home screen).
// about: the library passage a verse page sent them from, used for their first question.
export function AskSwami({
  initialDraft = "",
  autoAsk = "",
  about,
}: {
  initialDraft?: string;
  autoAsk?: string;
  about?: string;
}) {
  const { depth: defaultDepth, ageGroup, focus } = useSettings();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState(initialDraft);
  const [, setSpeakingId] = useState<number | null>(null);
  const thinking = turns.some((t) => !t.answer);
  const lastRef = useRef<HTMLElement>(null);
  const nextId = useRef(1);
  const { user } = useAuth();
  const conversation = useRef<string | null>(null); // saved-history conversation, when signed in
  const stopper = useRef<AbortController | null>(null);
  const [left, setLeft] = useState<number | null>(null); // questions left today, from the server
  const isClient = useIsClient();

  useEffect(() => {
    // Bring each new question to the top so the answer reads from its beginning
    lastRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [turns.length]);

  // retry: the id of a turn that failed or was stopped, asked again in place with the same words
  const ask = async (question: string, depth: Depth = defaultDepth, retry?: number) => {
    const q = question.trim();
    if (!q || thinking) return;
    const id = retry ?? nextId.current++;
    if (!retry) setDraft("");
    const earlier = retry ? turns.filter((t) => t.id < retry) : turns;
    const history = earlier.flatMap((t) =>
      t.answer && !t.answer.notice ? [{ question: t.question, answer: t.answer }] : [],
    );
    // The question shows straight away; only its answer is waited for
    setTurns((t) =>
      retry
        ? t.map((turn) => (turn.id === id ? { id, question: q, depth } : turn))
        : [...t, { id, question: q, depth }],
    );
    track("chat_sent", { signedIn: Boolean(user) });
    const controller = new AbortController();
    stopper.current = controller;
    const { left: remaining, ...answer } = await askSwami(
      q,
      depth,
      ageGroup,
      history,
      undefined,
      earlier.length === 0 ? about : undefined,
      controller.signal,
      (partial) => setTurns((t) => t.map((turn) => (turn.id === id && !turn.answer ? { ...turn, partial } : turn))),
    );
    stopper.current = null;
    if (remaining !== undefined) setLeft(remaining);
    void refreshUsage(); // the usage ring moves on
    setTurns((t) => t.map((turn) => (turn.id === id ? { ...turn, answer } : turn)));
    if (!answer.notice) {
      markPractice(); // a real conversation counts toward the day's practice
      if (!turns.some((t) => t.answer && !t.answer.notice)) track("first_answer_completed");
    }
    if (user && !answer.notice) conversation.current = await saveTurn(user.id, conversation.current, q, answer);
  };

  // Tapping a suggestion asks it straight away (one tap to an answer, easier for kids and elders)
  const answered = turns.filter((t) => t.answer && !t.answer.notice).length;
  const chips = suggestedQuestions(isClient ? focus : null, isClient ? new Date().getHours() : 12, answered);

  // Asked once, even though development mode runs effects twice
  const autoAsked = useRef(false);
  useEffect(() => {
    if (!autoAsk || autoAsked.current) return;
    autoAsked.current = true;
    void ask(autoAsk);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on arrival
  }, [autoAsk]);

  const started = turns.length > 0;

  return (
    <div className="flex flex-col">
      {!started ? (
        // A small, still Om and quiet rows: the only motion on this screen is the Om while it thinks
        <section className="arrive flex flex-col pt-6 sm:pt-14">
          <div className="flex flex-col items-center text-center">
            <Om size={48} />
            <h1 className="mt-3 font-display text-[1.75rem] leading-[1.1] sm:text-[2.4rem]">Namaste.</h1>
            <p className="mt-2 max-w-[32ch] text-[1.05rem] leading-snug text-kajal-soft">
              Ask about anything in your life, or about the Gita, karma or meditation. Every answer comes from real
              scripture.
            </p>
          </div>
          <HairlineList label="Try asking" items={chips} onPick={(q) => void ask(q)} className="mt-8" />
        </section>
      ) : (
        <section aria-live="polite" className="flex flex-col gap-12 pt-8">
          {turns.map((turn, i) => (
            <article
              key={turn.id}
              ref={i === turns.length - 1 ? lastRef : undefined}
              className="flex scroll-mt-6 flex-col gap-3"
            >
              {/* Their words sit on the right, like a message they sent; the answer reads from the left */}
              <h2 className="max-w-[88%] self-end rounded-2xl rounded-br-md border border-sandal-edge bg-sandal-deep px-4 py-2.5 text-[1rem] font-normal leading-snug tracking-normal">
                {turn.question}
              </h2>
              <Sources turn={turn} />
              <div className="flex flex-col items-start gap-3" aria-busy={!turn.answer}>
                {!turn.answer && turn.partial?.length ? (
                  // The answer appears as it's written; the verse and buttons follow when it's done
                  <div className="flex min-w-0 flex-1 flex-col gap-4">
                    {turn.partial.map((p, j) => (
                      <p key={j} className="max-w-[62ch] text-[1rem] leading-[1.7] text-kajal">
                        {p}
                        {j === turn.partial!.length - 1 && <span aria-hidden="true" className="writing-caret" />}
                      </p>
                    ))}
                  </div>
                ) : !turn.answer ? (
                  <div className="flex items-center gap-3">
                    <Om size={48} state="thinking" />
                    <p className="text-[0.95rem] text-kajal-soft">Reflecting on the scriptures…</p>
                  </div>
                ) : (
                  <Answer
                    turn={turn as Required<Turn>}
                    onSpeaking={(s) => setSpeakingId(s ? turn.id : null)}
                    onReask={(d) => ask(turn.question, d)}
                    onRetry={() => ask(turn.question, turn.depth, turn.id)}
                    onFollowUp={i === turns.length - 1 ? (q) => void ask(q) : undefined}
                    disabled={thinking}
                  />
                )}
              </div>
            </article>
          ))}
        </section>
      )}
      <p className="mt-10 text-center text-[0.8rem] text-kajal-soft">
        SwamiGPT is an AI guide, not a guru. It quotes real scriptures and can still make mistakes.{" "}
        <Link href="/sources" className="underline hover:text-kajal">
          Sources &amp; safety
        </Link>
      </p>
      {/* Room for the docked box, so the last words never hide behind it */}
      <div aria-hidden="true" className="h-[var(--ask-dock-height)] shrink-0" />
      {/* Docked above the tab bar from the start. The Simple | Deeper toggle sits beside the box when
          there's room (laptops) and wraps above it on phones and at big text sizes. */}
      <div className="ask-dock fixed inset-x-0 bottom-[calc(var(--tab-bar-height)+var(--mini))] z-20 bg-sandal/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center gap-x-3 gap-y-[clamp(6px,0.5rem,10px)] px-[clamp(16px,1rem,24px)] pt-[clamp(8px,0.5rem,12px)] pb-[clamp(10px,0.75rem,14px)]">
          <DepthToggle />
          <AskBox
            draft={draft}
            setDraft={setDraft}
            onAsk={ask}
            disabled={thinking}
            placeholder={started ? "Ask more" : "Ask anything"}
            autoFocus={!started}
            onStop={thinking ? () => stopper.current?.abort() : undefined}
            className="min-w-[min(100%,20rem)] flex-1"
          />
        </div>
        {left !== null && <QuestionsLeft left={left} />}
      </div>
    </div>
  );
}

// Quiet hairline rows that ask their question in one tap: the suggestions before the first
// question, and "Ask next" under the latest answer
function HairlineList({
  label,
  items,
  onPick,
  className = "",
}: {
  label: string;
  items: string[];
  onPick: (q: string) => void;
  className?: string;
}) {
  return (
    <section aria-label={label} className={className}>
      <h2 className="mb-1 font-mono text-[0.75rem] font-normal tracking-wide text-kajal-soft uppercase">{label}</h2>
      <ul className="border-t border-sandal-edge">
        {items.map((q) => (
          <li key={q} className="border-b border-sandal-edge">
            <button
              type="button"
              onClick={() => onPick(q)}
              className="flex min-h-14 w-full items-center gap-3 py-3 text-left text-[1rem] leading-snug text-kajal hover:text-kesar-deep"
            >
              <span className="min-w-0 flex-1 break-words">{q}</span>
              <span aria-hidden="true" className="shrink-0 text-[1.4rem] leading-none text-kajal-soft">
                ›
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

// How the next answer is written: Simple or Deeper (Deeper uses 2 questions). The same choice as
// in Settings. Chrome, so its size is clamped.
function DepthToggle() {
  const { depth, update } = useSettings();
  const isClient = useIsClient();
  const current: Depth = isClient ? depth : "simpler";
  const options: { id: Depth; label: string }[] = [
    { id: "simpler", label: "Simple" },
    { id: "deeper", label: "Deeper" },
  ];
  return (
    <div className="flex shrink-0 items-center gap-2">
      <div role="radiogroup" aria-label="How Swami explains" className="inline-flex rounded-full border border-sandal-edge p-[3px]">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={current === o.id}
            onClick={() => update({ depth: o.id })}
            className={`min-h-[clamp(44px,2.75rem,52px)] min-w-[44px] rounded-full px-[clamp(14px,0.9rem,20px)] text-[clamp(14px,0.8125rem,18px)] font-semibold transition-colors ${
              current === o.id ? "bg-kajal text-sandal" : "text-kajal-soft hover:text-kajal"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
      {current === "deeper" && (
        <span className="text-[clamp(12px,0.75rem,15px)] leading-tight text-kajal-soft">Uses 2 questions</span>
      )}
    </div>
  );
}

function Answer({
  turn,
  onSpeaking,
  onReask,
  onRetry,
  onFollowUp,
  disabled,
}: {
  turn: Required<Turn>;
  onSpeaking: (s: boolean) => void;
  onReask: (d: Depth) => void;
  onRetry: () => void;
  onFollowUp?: (q: string) => void; // only under the latest answer
  disabled: boolean;
}) {
  const { answer, depth } = turn;
  // Something went wrong or they pressed Stop: their question stays, and one tap asks it again
  if (answer.notice === "error" || answer.notice === "stopped") {
    return (
      <div className="flex flex-col items-start gap-3">
        {answer.paragraphs.map((p, i) => (
          <p key={i} className="max-w-[62ch] text-[1rem] leading-[1.7] text-kajal-soft">
            {p}
          </p>
        ))}
        {answer.help && <HelpCard help={answer.help} />}
        <button
          type="button"
          disabled={disabled}
          onClick={onRetry}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-kesar px-5 text-[0.95rem] font-semibold text-kesar-deep hover:bg-sandal-deep disabled:opacity-50"
        >
          <span aria-hidden="true">↻</span> Tap to retry
        </button>
      </div>
    );
  }
  const spoken = [
    ...answer.paragraphs,
    ...answer.verses.map(({ verse, meaning }) => `${whoSays(verse)}: ${verse.translation} ${meaning}`),
    ...(answer.practice ? [`Try this next: ${answer.practice.title}. ${answer.practice.why}`] : []),
  ].join(" ");

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-4">
      {answer.paragraphs.map((p, i) => (
        <p key={i} className="max-w-[62ch] text-[1rem] leading-[1.7] text-kajal">
          {p}
        </p>
      ))}
      {answer.help && <HelpCard help={answer.help} />}
      {answer.signInPrompt && (
        <Link
          href="/login?new=1"
          onClick={() => rememberReturn()}
          className="flex min-h-14 w-fit items-center rounded-xl bg-kesar px-7 text-[1.05rem] font-bold text-on-kesar hover:bg-kesar-deep hover:text-sandal"
        >
          Make a free account
        </Link>
      )}
      {answer.plusPrompt && <SeePlusButton />}
      {answer.verses.map(({ verse, meaning }) => (
        <div key={verse.id} className="mt-2 flex flex-col gap-4">
          <VerseQuote verse={verse} />
          <p className="max-w-[62ch] text-[1rem] leading-[1.65] text-kajal">
            <span className="font-medium text-kesar-deep">For you: </span>
            {meaning.replace(/^for you,?(\s+this means)?\s*[,:]?\s*/i, "")}
          </p>
        </div>
      ))}
      {answer.practice && (
        <Link
          href={answer.practice.href}
          className="mt-2 flex min-h-16 flex-col justify-center rounded-2xl border border-sandal-edge px-6 py-3 hover:border-kesar hover:bg-sandal-deep"
        >
          <span className="text-[0.85rem] font-semibold text-kesar-deep">Try this next</span>
          <span className="font-display text-[1.1rem]">{answer.practice.title}</span>
          <span className="text-[1rem] text-kajal-soft">{answer.practice.why}</span>
        </Link>
      )}
      {answer.remembered && answer.remembered.length > 0 && <MemoryNotice notes={answer.remembered} />}
      {/* One row: Listen (the gold one), Share, and everything else behind More */}
      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        {/* Not saved: an answer can repeat something personal, so its audio is never kept */}
        <ListenButton text={spoken} onSpeakingChange={onSpeaking} label="Listen" compact />
        {!answer.notice && <ShareButton question={turn.question} answer={answer} />}
        {!answer.notice && (
          <AnswerMore
            copyText={[
              ...answer.paragraphs,
              ...answer.verses.map(
                ({ verse, meaning }) => `${whoSays(verse)}: "${verse.translation}" (${verse.source})\n${meaning}`,
              ),
            ].join("\n\n")}
            depth={depth}
            verses={answer.verses.map(({ verse }) => verse)}
            onReask={onReask}
            disabled={disabled}
          />
        )}
      </div>
      {onFollowUp && !answer.notice && (
        <HairlineList
          label="Ask next"
          items={followUps({ hasVerse: answer.verses.length > 0, hasPractice: Boolean(answer.practice) })}
          onPick={onFollowUp}
          className="mt-2 w-full"
        />
      )}
      {/* Not under a crisis answer: that one is about getting help, not rating */}
      {!answer.notice && !answer.help && <AnswerFeedback question={turn.question} answer={answer} depth={depth} />}
      {!answer.notice && <ReportAnswer question={turn.question} answer={answer} depth={depth} />}
    </div>
  );
}

function HelpCard({ help }: { help: NonNullable<SwamiAnswer["help"]> }) {
  return (
    <a
      href={help.href}
      className="flex min-h-16 flex-col justify-center rounded-2xl bg-sandal-deep border border-kesar/40 px-6 py-3 text-kajal"
    >
      <span className="text-[0.85rem]">{help.text}</span>
      <span className="text-[1.2rem] font-bold">{help.label}</span>
    </a>
  );
}

// The verse as a pull-quote between two gold hairlines, no box: who says it (and that it's a real
// passage from the library), the Sanskrit, the translation in display type, and a link to the
// full passage so every quote can be checked
function VerseQuote({ verse }: { verse: Verse }) {
  return (
    <figure className="m-0 border-y border-kesar/50 py-5">
      <p className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.9rem] text-kajal-soft">
        {whoSays(verse)}:
        <span className="inline-flex max-w-full items-center gap-1 rounded-xl border border-kesar/50 px-2 py-0.5 text-[0.75rem] font-medium text-kesar-deep">
          <CheckIcon className="size-3" />
          From the scripture library
        </span>
      </p>
      {verse.sanskrit && (
        <p lang="sa" className="mb-3 whitespace-pre-line text-[1.1rem] leading-[1.75] text-kesar-deep">
          {verse.sanskrit}
        </p>
      )}
      <blockquote className="m-0 max-w-[40ch] whitespace-pre-line font-display text-[1.3rem] leading-[1.45] text-kajal">
        {verse.translation}
      </blockquote>
      {verse.plain && (
        <p className="mt-3 max-w-[62ch] text-[0.95rem] leading-relaxed text-kajal-soft">
          <span className="font-medium text-kajal">In plain words: </span>
          {verse.plain}
        </p>
      )}
      <figcaption className="mt-3 font-mono text-[0.75rem] text-kesar-deep">
        <Link
          href={`/v/${encodeURIComponent(verse.id)}`}
          className="-mx-2 -my-3 inline-flex min-h-11 max-w-full flex-wrap items-center gap-x-1.5 rounded-full px-2 underline-offset-4 [overflow-wrap:anywhere] hover:underline"
        >
          <span className="min-w-0">{caption(verse)}</span>
          <span aria-hidden="true">→</span>
          <span className="sr-only">(read the full passage)</span>
        </Link>
      </figcaption>
    </figure>
  );
}

// "More" under an answer: a sheet with Copy, the other way of explaining (simpler, or deeper for 2
// questions) and saving its verses
function AnswerMore({
  copyText,
  depth,
  verses,
  onReask,
  disabled,
}: {
  copyText: string;
  depth: Depth;
  verses: Verse[];
  onReask: (d: Depth) => void;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const shown = useOverlayTurn("answer-more", open);
  const action =
    "sheet-action flex w-full items-center justify-center gap-2 rounded-2xl border border-sandal-edge px-5 font-semibold hover:border-kajal-soft disabled:opacity-50";
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-sandal-edge px-3.5 text-[0.95rem] font-semibold hover:border-kajal"
      >
        <span aria-hidden="true" className="text-[1.2rem] leading-none tracking-[0.1em]">
          ···
        </span>
        More
      </button>
      <SutraSheet open={shown} onClose={() => setOpen(false)}>
        <SheetTitle className="sheet-title mb-5">This answer</SheetTitle>
        <div className="flex flex-col gap-3">
          <button
            type="button"
            className={action}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(copyText);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              } catch {
                // Clipboard blocked: nothing to do
              }
            }}
          >
            {copied && <CheckIcon className="size-5" />}
            {copied ? "Copied" : "Copy"}
          </button>
          <button
            type="button"
            disabled={disabled}
            className={action}
            onClick={() => {
              setOpen(false);
              onReask(depth === "simpler" ? "deeper" : "simpler");
            }}
          >
            {depth === "simpler" ? "Go deeper (uses 2)" : "Say it more simply"}
          </button>
          {verses.map((v) => (
            <SaveVerseButton key={v.id} verse={v} className="sheet-action w-full justify-center rounded-2xl px-5" />
          ))}
        </div>
      </SutraSheet>
    </>
  );
}

type SpeechRec = {
  lang: string;
  interimResults: boolean;
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onend: () => void;
  onerror: (e: { error: string }) => void;
  start: () => void;
  stop: () => void;
};

function AskBox({
  draft,
  setDraft,
  onAsk,
  disabled,
  placeholder = "Ask anything",
  autoFocus,
  onStop,
  className = "",
}: {
  draft: string;
  setDraft: (s: string) => void;
  onAsk: (q: string) => void;
  disabled: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  onStop?: () => void; // while an answer is coming: the send button becomes Stop
  className?: string;
}) {
  const [listening, setListening] = useState(false);
  const [micProblem, setMicProblem] = useState<string | null>(null);
  const recRef = useRef<SpeechRec | null>(null);
  const isClient = useIsClient();
  const canListen = isClient && ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);

  const toggleMic = () => {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const w = window as unknown as Record<string, new () => SpeechRec>;
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    const rec = new Rec();
    rec.lang = "en-US";
    rec.interimResults = true;
    rec.onresult = (e) => {
      setDraft(
        Array.from(e.results)
          .map((r) => r[0].transcript)
          .join("")
          .slice(0, MAX_QUESTION),
      );
    };
    rec.onend = () => setListening(false);
    // Said plainly, so the button never seems to do nothing
    rec.onerror = (e) =>
      setMicProblem(
        e.error === "not-allowed" || e.error === "service-not-allowed"
          ? "The microphone isn't allowed. You can type instead, or use the mic on your keyboard."
          : e.error === "no-speech"
            ? "I didn't hear anything. Tap the mic and try again."
            : null,
      );
    recRef.current = rec;
    setMicProblem(null);
    try {
      rec.start();
      setListening(true);
    } catch {
      setMicProblem("The microphone couldn't start. You can type instead.");
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onAsk(draft);
      }}
      className={`flex items-end gap-[clamp(6px,0.5rem,10px)] rounded-2xl border border-kajal bg-sandal-deep p-[clamp(6px,0.5rem,10px)] shadow-[0_0_0_1px_var(--sandal-edge),0_12px_40px_-20px_var(--glow)] focus-within:border-kesar-deep ${className}`}
    >
      <label htmlFor="ask" className="sr-only">
        Your question
      </label>
      <textarea
        id="ask"
        rows={1}
        value={draft}
        maxLength={MAX_QUESTION}
        autoFocus={autoFocus}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            onAsk(draft);
          }
        }}
        placeholder={listening ? "Listening… speak your question" : placeholder}
        className="w-full min-w-0 flex-1 resize-none bg-transparent px-[clamp(8px,0.6rem,12px)] py-[clamp(10px,0.8rem,16px)] font-display leading-snug outline-none placeholder:text-kajal-soft/70"
      />
      {/* Chrome: clamped, so the box keeps its room for words at the biggest text size */}
      <div className="flex items-center justify-end gap-[clamp(4px,0.4rem,8px)]">
        {micProblem && (
          <span className="mr-auto px-3 text-[0.85rem] text-kajal-soft" role="status">
            {micProblem}
          </span>
        )}
        {draft.length > MAX_QUESTION - 200 && (
          <span className="mr-auto px-3 text-[0.85rem] text-kajal-soft" aria-live="polite">
            {MAX_QUESTION - draft.length} characters left
          </span>
        )}
        <UsageRing kind="questions" label={false} />
        {canListen && (
          <button
            type="button"
            onClick={toggleMic}
            aria-pressed={listening}
            aria-label={listening ? "Stop listening" : "Speak your question"}
            className={`flex size-[clamp(44px,3rem,56px)] shrink-0 items-center justify-center rounded-full ${
              listening ? "animate-pulse bg-kumkum text-white" : "bg-sandal-deep hover:bg-sandal-edge"
            }`}
          >
            <MicIcon className="size-[clamp(22px,1.5rem,28px)]" />
          </button>
        )}
        {onStop ? (
          <button
            type="button"
            onClick={onStop}
            className="flex min-h-[clamp(44px,3rem,56px)] min-w-[clamp(44px,3rem,56px)] shrink-0 items-center justify-center gap-2 rounded-xl border border-kajal px-[clamp(10px,0.75rem,14px)] text-[clamp(15px,1rem,18px)] font-semibold hover:bg-sandal"
          >
            <StopIcon className="size-[clamp(22px,1.5rem,28px)]" />
            <span className="sr-only sm:not-sr-only">Stop</span>
          </button>
        ) : (
          <button
            type="submit"
            disabled={disabled || !draft.trim()}
            className="flex min-h-[clamp(44px,3rem,56px)] min-w-[clamp(44px,3rem,56px)] shrink-0 items-center justify-center gap-2 rounded-xl bg-kesar px-[clamp(10px,0.75rem,14px)] text-[clamp(15px,1rem,18px)] font-semibold text-on-kesar hover:bg-kesar-deep hover:text-sandal disabled:bg-sandal-deep disabled:text-kajal-soft"
          >
            <SendIcon className="size-[clamp(22px,1.5rem,28px)]" />
            <span className="sr-only sm:not-sr-only">Ask</span>
          </button>
        )}
      </div>
    </form>
  );
}

// "Searching…" while the answer comes, then which texts it quotes: the small technical line that
// shows the answer was built from real passages
function Sources({ turn }: { turn: Turn }) {
  if (!turn.answer) return null;
  const texts = [...new Set(turn.answer.verses.map(({ verse }) => verse.source.replace(/\s+[\d.:]+$/, "")))];
  if (!texts.length) return null;
  return (
    <p className="flex items-center gap-2 font-mono text-[0.75rem] text-kajal-soft">
      <span aria-hidden="true" className="size-1.5 rounded-full bg-kesar shadow-[0_0_8px_var(--kesar)]" />
      Quoting {turn.answer.verses.length} {turn.answer.verses.length === 1 ? "passage" : "passages"} ·{" "}
      {texts.join(", ")}
    </p>
  );
}
