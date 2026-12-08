"use client";

import { Toaster } from "sonner";

// Where small, non-blocking notices appear (MOBILE-DESIGN.md): above the tab bar, the meditation
// mini-player and a docked Ask box, using the heights MobileChrome measures. Each toast draws its
// own Sutra card (toast.custom), so sonner only places and animates them.
const ABOVE = "calc(var(--tab-bar-height) + var(--mini) + var(--ask-dock-height) + 12px)";

export function Toasts() {
  return (
    <Toaster
      position="bottom-center"
      offset={{ bottom: ABOVE }}
      mobileOffset={{ bottom: ABOVE, left: "12px", right: "12px" }}
      visibleToasts={2}
      toastOptions={{ unstyled: true }}
      containerAriaLabel="Notices"
    />
  );
}
