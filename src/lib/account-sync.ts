"use client";

// Keeps this device and the signed-in account in step: settings, the age answer, mala progress,
// practice days and meditation totals.
// On sign-in the two are merged (nothing earned on either side is lost); after that, changes
// made here are saved to the account as they happen. Practice days and meditation totals are
// only ever ADDED on the server, so a phone with an old copy can't erase another phone's.
import { applyAccountMeditation, clearMeditationLog, onMeditation, pendingMeditation } from "./meditation-log";
import { clearPracticeDays, getPracticeDays, mergePracticeDays, onPractice } from "./practice";
import { clearProgress, getProgress, mergeProgress, onLessonDone, type Progress } from "./progress";
import { getSettings, onSettingsChange, updateSettings, type Settings } from "./settings";
import { supabase } from "./supabase";

type Remote = { settings: Partial<Settings>; age_group: Settings["ageGroup"] };
type Sb = NonNullable<ReturnType<typeof supabase>>;

// Apple Health stays on this phone only: Apple's permission is per phone, so one phone's choice
// must never switch it on or off on another
const synced = (s: Settings) => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { ageGroup, appleHealth, ...rest } = s;
  return { settings: rest, age_group: ageGroup };
};

// A Supabase query only runs once something waits for it (a bare "void query" never sends
// anything), so each save goes through here: it runs, and a failure is tried once more later.
type Query = PromiseLike<{ error: { message: string } | null }>;
function save(run: () => Query, retried = false) {
  void Promise.resolve(run()).then(
    ({ error }) => {
      if (!error) return;
      if (!retried) setTimeout(() => save(run, true), 5000);
      else console.error("saving to your account failed", error.message);
    },
    () => !retried && setTimeout(() => save(run, true), 5000),
  );
}

// Each sync run gets a number. Signing out (or another account signing in) moves the number on,
// so a run still waiting on the network stops instead of copying the old account back onto this phone.
let run = 0;
let stopCurrent: (() => void) | null = null;

// Stops the current sync, including one still waiting on the network
export function endAccountSync() {
  run++;
  stopCurrent?.();
  stopCurrent = null;
}

// On signing out: this phone forgets the account's lessons, practice days, meditation totals and
// picture, so the next person to use it doesn't see them or merge them into their own account.
// They're all saved in the account and come back on signing in. Text size and voice stay.
export function forgetAccountOnThisDevice() {
  endAccountSync(); // stop listening first, so clearing the picture here isn't saved to the account
  clearProgress();
  clearPracticeDays();
  clearMeditationLog();
  updateSettings({ avatar: null });
}

// Sends this phone's unsent meditation sessions and takes the account's totals back.
// Only one send at a time; sessions finished meanwhile go in the next one.
function meditationSender(sb: Sb, alive: () => boolean) {
  let sending = false;
  const send = async (retried = false): Promise<void> => {
    if (sending || !alive()) return;
    sending = true;
    const sent = pendingMeditation();
    const { data, error } = await sb
      .rpc("add_meditation", { p_sessions: sent.sessions, p_minutes: sent.minutes })
      .single<{ sessions: number; minutes: number }>()
      .then(
        (r) => r,
        (e: Error) => ({ data: null, error: e }),
      );
    sending = false;
    if (!alive()) return;
    if (error || !data) {
      if (!retried) setTimeout(() => void send(true), 5000);
      else console.error("saving meditation to your account failed", error?.message);
      return;
    }
    applyAccountMeditation(sent, data);
    const left = pendingMeditation();
    if (left.sessions || left.minutes) await send();
  };
  return send;
}

function practiceSender(sb: Sb, alive: () => boolean) {
  return async (retried = false): Promise<void> => {
    const { data, error } = await sb.rpc("add_practice_days", { p_days: getPracticeDays() }).then(
      (r) => r,
      (e: Error) => ({ data: null, error: e }),
    );
    if (!alive()) return;
    if (error) {
      if (!retried) setTimeout(() => void practiceSender(sb, alive)(true), 5000);
      else console.error("saving practice days to your account failed", error.message);
      return;
    }
    mergePracticeDays((data as string[] | null) ?? []);
  };
}

export async function startAccountSync(userId: string): Promise<() => void> {
  const sb = supabase();
  if (!sb) return () => {};
  stopCurrent?.();
  const mine = ++run;
  const alive = () => run === mine;
  const stopped = () => {};

  // ---- Settings: the account wins if it has any, otherwise this device's are saved ----
  const { data: profile } = await sb.from("profiles").select("settings, age_group").eq("id", userId).maybeSingle<Remote>();
  if (!alive()) return stopped;
  if (profile && Object.keys(profile.settings).length) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { appleHealth, ...fromAccount } = profile.settings; // never taken from the account (see synced)
    updateSettings({ ...fromAccount, ...(profile.age_group ? { ageGroup: profile.age_group } : {}) });
  } else {
    await sb.from("profiles").upsert({ id: userId, ...synced(getSettings()) });
    if (!alive()) return stopped;
  }

  // ---- Progress: union of both sides ----
  const { data: rows } = await sb.from("lesson_progress").select("path_slug, lesson_index");
  if (!alive()) return stopped;
  const remote: Progress = {};
  for (const r of rows ?? []) (remote[r.path_slug] ??= []).push(r.lesson_index);
  const local = getProgress();
  const missing = Object.entries(local).flatMap(([slug, done]) =>
    done.filter((i) => !remote[slug]?.includes(i)).map((i) => ({ user_id: userId, path_slug: slug, lesson_index: i })),
  );
  if (missing.length) await sb.from("lesson_progress").upsert(missing, { ignoreDuplicates: true });
  if (!alive()) return stopped;
  mergeProgress(remote);

  // ---- Practice days and meditation totals: added on the server, then read back ----
  const sendPractice = practiceSender(sb, alive);
  const sendMeditation = meditationSender(sb, alive);
  await Promise.all([sendPractice(), sendMeditation()]);
  if (!alive()) return stopped;

  // ---- From now on, save changes as they happen ----
  let timer: ReturnType<typeof setTimeout> | undefined;
  const offSettings = onSettingsChange(() => {
    clearTimeout(timer); // a burst of slider moves becomes one save
    timer = setTimeout(() => alive() && save(() => sb.from("profiles").upsert({ id: userId, ...synced(getSettings()) })), 800);
  });
  const offLessons = onLessonDone(
    (slug, index) =>
      alive() &&
      save(() => sb.from("lesson_progress").upsert({ user_id: userId, path_slug: slug, lesson_index: index }, { ignoreDuplicates: true })),
  );
  const offPractice = onPractice(() => void sendPractice());
  const offMeditation = onMeditation(() => void sendMeditation());

  const stop = () => {
    clearTimeout(timer);
    offSettings();
    offLessons();
    offPractice();
    offMeditation();
    if (stopCurrent === stop) stopCurrent = null;
  };
  stopCurrent = stop;
  return stop;
}
