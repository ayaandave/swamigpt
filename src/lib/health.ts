"use client";

import { Capacitor, registerPlugin } from "@capacitor/core";
import { isNativeApp } from "./native";
import { getSettings } from "./settings";

// Apple Health, through SwamiGPT's own small iPhone plugin (ios/App/App/HealthPlugin.swift).
// Write-only: finished meditations are saved as Mindful Minutes, only when turned on in Settings.
// Nothing is read from Health and nothing is sent to our servers.
type SwamiHealth = {
  isAvailable(): Promise<{ available: boolean }>;
  requestAccess(): Promise<{ granted: boolean }>;
  saveMindful(o: { start: number; end: number }): Promise<{ saved: boolean }>;
};
const plugin = registerPlugin<SwamiHealth>("SwamiHealth");

// Only in an iPhone app build that has the plugin (older builds from the App Store don't)
export async function healthAvailable() {
  if (!isNativeApp() || !Capacitor.isPluginAvailable("SwamiHealth")) return false;
  return (await plugin.isAvailable().catch(() => ({ available: false }))).available;
}

// Shows Apple's permission sheet the first time; true when saving is allowed
export async function connectHealth() {
  return (await plugin.requestAccess().catch(() => ({ granted: false }))).granted;
}

// A finished session of `minutes`, ending now
export function saveToHealth(minutes: number) {
  if (!getSettings().appleHealth || !isNativeApp() || !Capacitor.isPluginAvailable("SwamiHealth")) return;
  const end = Date.now();
  void plugin.saveMindful({ start: end - Math.round(minutes * 60_000), end }).catch(() => {});
}
