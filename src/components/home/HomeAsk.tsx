"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { setPendingQuestion } from "@/lib/pending-question";
import { SendIcon } from "../icons";

// The home screen's question box: one slim field and a send button. The question opens on /ask,
// where the suggested questions live.
export function HomeAsk() {
  const router = useRouter();
  const [draft, setDraft] = useState("");
  const id = useId();
  const go = (q: string) => {
    const question = q.trim();
    if (!question) return;
    // Handed over out of sight so it's asked once; if storage is blocked, it arrives typed in instead
    if (setPendingQuestion(question.slice(0, 500))) router.push("/ask");
    else router.push(`/ask?ask=${encodeURIComponent(question.slice(0, 500))}`);
  };

  // Clamped like the Ask dock: it grows a little with big text but never swallows the screen
  return (
    <form
      aria-label="Ask a question"
      onSubmit={(e) => {
        e.preventDefault();
        go(draft);
      }}
      className="mt-5 flex items-center gap-2 rounded-full border border-sandal-edge bg-sandal-deep py-1 pr-1 pl-[clamp(16px,1.25rem,24px)] focus-within:border-kesar"
    >
      <label htmlFor={id} className="sr-only">
        Your question
      </label>
      <input
        id={id}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="Ask the Swami anything"
        maxLength={500}
        enterKeyHint="send"
        className="min-h-[44px] min-w-0 flex-1 bg-transparent text-[clamp(16px,1rem,22px)] text-kajal placeholder:text-kajal-soft focus:outline-none"
      />
      <button
        type="submit"
        aria-label="Ask"
        className="flex size-[clamp(44px,2.75rem,52px)] shrink-0 items-center justify-center rounded-full bg-kajal text-sandal hover:opacity-85"
      >
        <SendIcon className="size-[20px]" />
      </button>
    </form>
  );
}
