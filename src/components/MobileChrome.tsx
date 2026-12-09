"use client";

import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";

// Mounted once in the layout. Keeps three things true on phones (see MOBILE-DESIGN.md):
// 1. --tab-bar-height, --mini-player-height, --mini and --ask-dock-height on <html> are the real measured sizes, so
//    everything docked above the tab bar sits exactly on it at any text size.
// 2. <html data-keyboard="open"> while the on-screen keyboard is up; CSS hides the tab bar then,
//    so the Ask box rests on the keyboard instead of being squeezed under a raised tab bar.
// 3. In the iPhone app, the clock and battery icons are light on Sutra Dark and dark on Sutra Light.
const MINI_GAP = 16; // px between the mini-player and whatever sits above it

export function MobileChrome() {
  useEffect(() => {
    const root = document.documentElement;
    const cleanups: (() => void)[] = [];

    // ---- 1. Measured heights ----
    const setPx = (name: string, px: number) => root.style.setProperty(name, `${Math.round(px)}px`);
    const ro = new ResizeObserver(() => measure());
    const watched = new Set<Element>();
    function measure() {
      const bar = document.querySelector("[data-tab-bar]");
      const mini = document.querySelector(".mini-player");
      const dock = document.querySelector(".ask-dock, .reader-dock");
      for (const el of [bar, mini, dock]) {
        if (el && !watched.has(el)) {
          watched.add(el);
          ro.observe(el);
        }
      }
      // A hidden bar (laptops, keyboard open) measures 0
      setPx("--tab-bar-height", bar?.getBoundingClientRect().height ?? 0);
      const h = mini?.getBoundingClientRect().height ?? 0;
      setPx("--mini-player-height", h);
      setPx("--mini", h ? h + MINI_GAP : 0);
      // The docked follow-up box on /ask (or the reader bar on a passage), so toasts sit above it too
      setPx("--ask-dock-height", dock?.getBoundingClientRect().height ?? 0);
    }
    measure();
    // The mini-player comes and goes, so watch for it being added or removed
    // (at most once a frame: answers stream in word by word)
    let frame = 0;
    const mo = new MutationObserver(() => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        for (const el of watched) {
          if (el.isConnected) continue;
          ro.unobserve(el);
          watched.delete(el);
        }
        measure();
      });
    });
    mo.observe(document.body, { childList: true, subtree: true });
    cleanups.push(() => (ro.disconnect(), mo.disconnect(), cancelAnimationFrame(frame)));

    // ---- 2. Keyboard ----
    const setKeyboard = (open: boolean) => {
      if (open) root.dataset.keyboard = "open";
      else delete root.dataset.keyboard;
      measure();
    };
    const native = Capacitor.isNativePlatform();
    if (native && Capacitor.isPluginAvailable("Keyboard")) {
      void import("@capacitor/keyboard").then(async ({ Keyboard }) => {
        const shown = await Keyboard.addListener("keyboardWillShow", () => setKeyboard(true));
        const hidden = await Keyboard.addListener("keyboardWillHide", () => setKeyboard(false));
        cleanups.push(() => (void shown.remove(), void hidden.remove()));
      });
    } else if (window.visualViewport) {
      // Safari and older app builds: the visible area shrinks a lot only when a keyboard is up
      // Compared with the tallest height seen at this width (not innerHeight: browsers that honour
      // interactive-widget=resizes-content shrink innerHeight along with the keyboard)
      const vv = window.visualViewport;
      let width = vv.width;
      let tallest = vv.height;
      const onResize = () => {
        if (Math.abs(vv.width - width) > 1) {
          // turned the phone: start over
          width = vv.width;
          tallest = vv.height;
        }
        tallest = Math.max(tallest, vv.height);
        const typing = document.activeElement?.matches("input, textarea, [contenteditable=true]") ?? false;
        setKeyboard(typing && tallest - vv.height > 150);
      };
      vv.addEventListener("resize", onResize);
      cleanups.push(() => vv.removeEventListener("resize", onResize));
    }

    // ---- 3. Status bar (older app builds don't have the plugin, so check first) ----
    if (native && Capacitor.isPluginAvailable("StatusBar")) {
      const dark = matchMedia("(prefers-color-scheme: dark)");
      const apply = () => {
        const theme = root.dataset.theme ?? (dark.matches ? "dark" : "light");
        // Style.Dark means light icons, for a dark page
        void import("@capacitor/status-bar").then(({ StatusBar, Style }) =>
          StatusBar.setStyle({ style: theme === "light" ? Style.Light : Style.Dark }),
        );
      };
      apply();
      const themeWatch = new MutationObserver(apply);
      themeWatch.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
      dark.addEventListener("change", apply);
      cleanups.push(() => (themeWatch.disconnect(), dark.removeEventListener("change", apply)));
    }

    return () => cleanups.forEach((c) => c());
  }, []);
  return null;
}
