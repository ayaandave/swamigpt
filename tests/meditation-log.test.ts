import { describe, expect, it } from "vitest";
import { applyAccountMeditation, clearMeditationLog, logSession, pendingMeditation } from "../src/lib/meditation-log";
import { getPracticeDays } from "../src/lib/practice";

// Browser storage isn't there in tests; the store keeps values in memory instead
describe("meditation totals", () => {
  it("counts sessions as unsent until the account takes them", () => {
    clearMeditationLog();
    logSession(10);
    logSession(5);
    expect(pendingMeditation()).toEqual({ sessions: 2, minutes: 15 });
    expect(getPracticeDays().length).toBe(1);
  });

  it("takes the account's totals and keeps sessions finished while sending", () => {
    clearMeditationLog();
    logSession(10);
    const sent = pendingMeditation();
    logSession(20); // finished while the first one was on its way
    applyAccountMeditation(sent, { sessions: 7, minutes: 70 }); // account had 6 sessions from another phone
    expect(pendingMeditation()).toEqual({ sessions: 1, minutes: 20 });
  });

  it("clears everything on sign-out", () => {
    logSession(3);
    clearMeditationLog();
    expect(pendingMeditation()).toEqual({ sessions: 0, minutes: 0 });
  });
});
