// Client side of /api/ask. Until an Anthropic API key is set on the server, falls back to
// the mock answers so the app keeps working.
import type { AgeGroup, Depth } from "./settings";
import { askSwami as mockAnswer } from "./mock/answers";
import { CRISIS, CRISIS_HELP, type SwamiAnswer } from "./swami";
import { PLUS } from "./plans";
import { plusSold } from "./plus";
import { accessToken, supabase } from "./supabase";
import { requestAiConsent } from "./ai-consent";
import { getSettings } from "./settings";
import { openPaywall } from "./paywall";

export type PastTurn = { question: string; answer: SwamiAnswer };

const SORRY: SwamiAnswer = {
  paragraphs: ["I couldn't gather my thoughts just now. Please give me a moment and ask again."],
  verses: [],
  notice: "error",
};

// What the model said last time, as plain text, so follow-up questions have context
const asText = (a: SwamiAnswer) =>
  [...a.paragraphs, ...a.verses.map((v) => `(Quoted ${v.verse.source}. ${v.meaning})`)].join("\n\n");

// Whether the signed-in person has Plus, for the out-of-questions message
async function hasPlus() {
  const sb = supabase();
  const { data } = (await sb?.from("plus_members").select("expires_at").maybeSingle()) ?? { data: null };
  return Boolean(data) && (data!.expires_at === null || new Date(data!.expires_at) > new Date());
}

const STOPPED: SwamiAnswer = { paragraphs: ["You stopped this answer."], verses: [], notice: "stopped" };

export type LessonContext = { title: string; text: string };

async function fetchAnswer(
  question: string,
  depth: Depth,
  ageGroup: AgeGroup | null,
  history: PastTurn[] = [],
  lesson?: LessonContext, // when asked from inside a lesson
  about?: string, // the library passage they were reading, by id
  signal?: AbortSignal, // the Stop button
  onPartial?: (paragraphs: string[]) => void, // shows the answer word by word as it's written
): Promise<SwamiAnswer> {
  try {
    // Signed-in people are counted by their account for the daily limit
    const token = await accessToken();
    const res = await fetch("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      signal,
      body: JSON.stringify({
        question,
        depth,
        ageGroup,
        lesson,
        about,
        stream: Boolean(onPartial),
        memory: getSettings().memory,
        history: history.slice(-3).map((t) => ({ question: t.question, answer: asText(t.answer).slice(0, 4000) })),
      }),
    });
    if (res.status === 503) {
      // No API key: only while building on this Mac do the practice answers stand in. On the live site
      // that's a fault, and saying so is more honest than a made-up answer
      if (process.env.NODE_ENV === "production") {
        return {
          paragraphs: ["The Swami can't answer right now. Please try again in a little while."],
          verses: [],
          notice: "error",
        };
      }
      // The practice answers are about general topics, not lessons, so be honest
      return lesson
        ? {
            paragraphs: ["The Swami can't answer questions about lessons just yet. This will switch on very soon."],
            verses: [],
            notice: "error",
          }
        : mockAnswer(question, depth);
    }
    if (res.status === 429) {
      const { error } = (await res.json().catch(() => ({}))) as { error?: string };
      if (error === "site_limit") {
        return {
          paragraphs: [
            "SwamiGPT has answered so many questions today that it is resting until tomorrow. Please come back then. The lessons, meditations and library are all still open.",
          ],
          verses: [],
          notice: "limit",
        };
      }
      if (error === "limit") {
        if (token && (!plusSold() || (await hasPlus()))) {
          return {
            paragraphs: ["That's all the questions for today. Rest with what we talked about, and come back tomorrow."],
            verses: [],
            notice: "limit",
          };
        }
        if (token && plusSold()) openPaywall("questions");
        return token
          ? {
              paragraphs: [
                `That's your ${PLUS.questions.free} questions for today. Rest with what we talked about, and come back tomorrow. With Plus, you can ask up to ${PLUS.questions.plus} a day.`,
              ],
              verses: [],
              notice: "limit",
              plusPrompt: true,
            }
          : {
              paragraphs: [
                `That's your ${PLUS.questions.guest} free questions for today. Make a free account and you get ${PLUS.questions.free} a day, starting now, and our conversations are saved.`,
              ],
              verses: [],
              notice: "limit",
              signInPrompt: true,
            };
      }
    }
    if (!res.ok) return SORRY;
    if (res.headers.get("content-type")?.includes("ndjson") && res.body) return await readStream(res.body, onPartial);
    // `left` (questions left today) is shown as a quiet count under the box, and never saved
    return (await res.json()) as SwamiAnswer;
  } catch (e) {
    if (signal?.aborted || (e instanceof DOMException && e.name === "AbortError")) return STOPPED;
    return SORRY;
  }
}

// Reads the answer as it's written: lines of {"paragraphs":[…]}, then {"answer":…} or {"error":…}
async function readStream(body: ReadableStream<Uint8Array>, onPartial?: (p: string[]) => void): Promise<SwamiAnswer> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const lines = buffer.split("\n");
    buffer = done ? "" : (lines.pop() ?? "");
    for (const line of lines) {
      if (!line.trim()) continue;
      const msg = JSON.parse(line) as { paragraphs?: string[]; answer?: SwamiAnswer; error?: string };
      if (msg.answer) return msg.answer;
      if (msg.error) return SORRY;
      if (msg.paragraphs) onPartial?.(msg.paragraphs);
    }
    if (done) return SORRY; // ended without an answer (the connection dropped)
  }
}

// Saying "Not now" to sending questions to the AI: nothing was sent
const NO_CONSENT: SwamiAnswer = {
  paragraphs: [
    "That's all right. Nothing was sent. To answer, SwamiGPT needs to send your question to its AI helper, so ask again whenever you're ready and choose \"I agree\". The lessons, meditations and library are all open without it.",
  ],
  verses: [],
  notice: "error",
};

// Every reply, even "that's all for today" or an error, shows the 988 card when the question
// sounds like someone may be in danger. The check runs here on the phone, so it never depends
// on the server, the daily limit or the AI.
export async function askSwami(...args: Parameters<typeof fetchAnswer>): Promise<SwamiAnswer> {
  const [question, depth, ageGroup, ...rest] = args;
  // The age group may have just been chosen in the consent box, after this question was typed
  const answer = (await requestAiConsent())
    ? await fetchAnswer(question, depth, getSettings().ageGroup ?? ageGroup, ...rest)
    : NO_CONSENT;
  return CRISIS.test(args[0]) && !answer.help ? { ...answer, help: CRISIS_HELP } : answer;
}
