// Swami remembers you: short notes about a signed-in person ("has a big exam in May"), written by
// /api/ask alongside an answer and given back to the Swami in later conversations.
// Server only. People see and delete their own notes in Settings (components/SwamiMemory.tsx).
import "server-only";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;

// Enough to know someone, little enough to stay a short note in every question
export const MAX_NOTES = 40;
const NEW_PER_ANSWER = 2;

const admin = () =>
  url && secret ? createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } }) : null;

// What the Swami already knows about them, newest first. Memory switched off in Settings (synced
// to their account) means nothing is read or written. Fails quietly: an answer never waits on this.
export async function loadMemory(uid: string): Promise<{ on: boolean; notes: string[] }> {
  const sb = admin();
  if (!sb) return { on: false, notes: [] };
  try {
    const [{ data: profile }, { data: rows }] = await Promise.all([
      sb.from("profiles").select("settings").eq("id", uid).maybeSingle<{ settings: { memory?: boolean } | null }>(),
      sb.from("memories").select("note").eq("user_id", uid).order("created_at", { ascending: false }).limit(MAX_NOTES),
    ]);
    if (profile?.settings?.memory === false) return { on: false, notes: [] };
    return { on: true, notes: (rows ?? []).map((r) => r.note as string) };
  } catch (error) {
    console.error("memory load failed", error);
    return { on: false, notes: [] };
  }
}

// Things that must never be stored, whatever the model wrote: contact details and links
const PRIVATE = /@|https?:|www\.|\d{3}[\s.-]?\d{3}[\s.-]?\d{4}|\b\d{5}(-\d{4})?\b/i;

// The notes worth saving from one answer: short, new and free of contact details
export function cleanNotes(notes: string[], known: string[]): string[] {
  const seen = new Set(known.map((n) => n.toLowerCase()));
  const out: string[] = [];
  for (const raw of notes) {
    const note = raw.replace(/\s+/g, " ").trim().replace(/^[-•]\s*/, "");
    if (note.length < 3 || note.length > 160 || PRIVATE.test(note) || seen.has(note.toLowerCase())) continue;
    seen.add(note.toLowerCase());
    out.push(note);
    if (out.length === NEW_PER_ANSWER) break;
  }
  return out;
}

// Saves new notes and drops the oldest beyond MAX_NOTES. Returns what was really saved.
export async function saveNotes(uid: string, notes: string[]): Promise<string[]> {
  const sb = admin();
  if (!sb || !notes.length) return [];
  const { error } = await sb.from("memories").insert(notes.map((note) => ({ user_id: uid, note })));
  if (error) {
    console.error("memory save failed", error.message);
    return [];
  }
  const { data: old } = await sb
    .from("memories")
    .select("id")
    .eq("user_id", uid)
    .order("created_at", { ascending: false })
    .range(MAX_NOTES, MAX_NOTES + 20);
  if (old?.length) await sb.from("memories").delete().in("id", old.map((r) => r.id as string));
  return notes;
}
