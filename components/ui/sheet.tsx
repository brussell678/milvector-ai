"use client";

import { Drawer } from "@base-ui/react/drawer";
import { X } from "lucide-react";
import type { ReactNode } from "react";

// The one bottom sheet the workspace uses: the phone More menu now, and the
// My Plan item details later. Built on Base UI's Drawer, which handles focus
// trapping, Escape, scroll lock and swipe-down to close. Styles live in
// globals.css under "Sheet".

type SheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Read by screen readers as the sheet's name; shown unless hideTitle. */
  title: string;
  hideTitle?: boolean;
  description?: ReactNode;
  children: ReactNode;
};

export function Sheet({ open, onOpenChange, title, hideTitle = false, description, children }: SheetProps) {
  return (
    <Drawer.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
      <Drawer.Portal>
        <Drawer.Backdrop className="sheet-backdrop" />
        <Drawer.Viewport className="sheet-viewport">
          <Drawer.Popup className="sheet-popup">
            <div className="sheet-handle" aria-hidden="true" />
            <Drawer.Content className="sheet-content">
              <div className={hideTitle ? "sr-only" : "sheet-header"}>
                <Drawer.Title className="sheet-title">{title}</Drawer.Title>
                {!hideTitle ? (
                  <Drawer.Close className="sheet-close" aria-label="Close">
                    <X size={20} strokeWidth={2} aria-hidden="true" />
                  </Drawer.Close>
                ) : null}
              </div>
              {description ? <Drawer.Description className="sheet-description">{description}</Drawer.Description> : null}
              {children}
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
