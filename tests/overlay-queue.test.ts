import { afterEach, describe, expect, it, vi } from "vitest";
import { activeOverlay, releaseOverlay, requestOverlay, resetOverlays } from "../src/lib/overlay-queue";

const tick = () => new Promise<void>((r) => queueMicrotask(r));

describe("OverlayQueue", () => {
  afterEach(() => {
    resetOverlays();
    vi.useRealTimers();
  });

  it("shows the most important of overlays that ask at the same moment", async () => {
    requestOverlay("paywall");
    requestOverlay("ai-consent");
    requestOverlay("mala");
    await tick();
    expect(activeOverlay()).toBe("ai-consent");
  });

  it("never pushes aside the overlay on screen, and waits for it to slide away", async () => {
    vi.useFakeTimers();
    requestOverlay("paywall");
    await tick();
    requestOverlay("ai-consent");
    await tick();
    expect(activeOverlay()).toBe("paywall");

    releaseOverlay("paywall");
    expect(activeOverlay()).toBe(null);
    vi.advanceTimersByTime(499);
    expect(activeOverlay()).toBe(null);
    vi.advanceTimersByTime(1);
    expect(activeOverlay()).toBe("ai-consent");
  });

  it("breaks ties by who asked first, and forgets overlays that stop asking", async () => {
    vi.useFakeTimers();
    requestOverlay("welcome");
    requestOverlay("usage");
    requestOverlay("paywall");
    await tick();
    expect(activeOverlay()).toBe("welcome");

    releaseOverlay("usage"); // gave up while waiting
    releaseOverlay("welcome");
    vi.advanceTimersByTime(500);
    expect(activeOverlay()).toBe("paywall");
  });
});
