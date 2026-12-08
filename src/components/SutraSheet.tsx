"use client";

import { Drawer } from "vaul";
import type { ReactNode } from "react";

// The one bottom sheet every popup uses (MOBILE-DESIGN.md). Built on vaul: swipe down, tap
// outside or press Escape to close, unless dismissible={false} (then only its own buttons close
// it). Focus stays inside while it's open. Open it through useOverlayTurn so it never stacks on
// another overlay. Put the sheet's heading in <SheetTitle> so screen readers announce it.
export function SutraSheet({
  open,
  onClose,
  dismissible = true,
  children,
  backdrop,
}: {
  open: boolean;
  onClose: () => void;
  dismissible?: boolean;
  children: ReactNode;
  backdrop?: ReactNode; // drawn over the dimmed page, behind the sheet (the mala's petals)
}) {
  return (
    <Drawer.Root
      open={open}
      onOpenChange={(o) => !o && onClose()}
      dismissible={dismissible}
      autoFocus
      repositionInputs={false}
    >
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 overflow-hidden bg-kajal/50">{backdrop}</Drawer.Overlay>
        <Drawer.Content
          aria-describedby={undefined}
          className="sutra-sheet fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[calc(100dvh-env(safe-area-inset-top)-12px)] w-full max-w-md flex-col rounded-t-[28px] border border-b-0 border-sandal-edge bg-sandal-deep text-left text-kajal shadow-[0_-16px_48px_-20px_rgba(0,0,0,.7)] outline-none sm:bottom-4 sm:rounded-[28px] sm:border-b"
        >
          {dismissible ? (
            <Drawer.Handle aria-hidden="true" className="sutra-sheet-handle" />
          ) : (
            <div aria-hidden="true" className="h-4 shrink-0" />
          )}
          <div className="overflow-y-auto overscroll-contain px-6 pt-1 pb-[max(1.5rem,calc(env(safe-area-inset-bottom)+0.5rem))]">
            {children}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

export const SheetTitle = Drawer.Title;
