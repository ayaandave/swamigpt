"use client";

import { isNativeApp } from "./native";

// A small tap you can feel: on each mantra bead, and as the breath turns, so you can follow with
// your eyes closed. In the iPhone app it uses the phone's own taptic engine (from the next App
// Store build on; the current build simply skips it). Android browsers vibrate; others do nothing.
// kind: "tick" for each bead or breath, "done" for finishing the mala.
export function feel(kind: "tick" | "done" = "tick") {
  if (isNativeApp()) {
    void import("@capacitor/haptics")
      .then(({ Haptics, ImpactStyle, NotificationType }) =>
        kind === "done" ? Haptics.notification({ type: NotificationType.Success }) : Haptics.impact({ style: ImpactStyle.Light }),
      )
      .catch(() => {}); // an older app build without haptics
    return;
  }
  navigator.vibrate?.(kind === "done" ? [40, 60, 40] : 12);
}
