"use client";

import { isNativeApp } from "@/lib/native";
import { useIsClient } from "@/lib/store";
import { APP_STORE_URL } from "@/lib/seo";

// A plain "Download on the App Store" link. It's in the page's HTML, so Google and AI assistants
// see the official app link; inside the iPhone app itself it hides, since you already have it.
export function AppStoreLink({ className = "min-h-12 content-center underline-offset-4 hover:underline" }: { className?: string }) {
  const isClient = useIsClient();
  if (isClient && isNativeApp()) return null;
  return (
    <a href={APP_STORE_URL} className={className}>
      Download on the App Store
    </a>
  );
}
