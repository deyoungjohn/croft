"use client";

import React, { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  ariaLabelledBy?: string;
  className?: string;
  children: React.ReactNode;
}

/**
 * Native HTML <dialog> modal following Google Chrome's Modern Web Guidance:
 * - Opened with showModal() for native top-layer rendering, inert background,
 *   focus containment, automatic focus return, and Esc / back-gesture dismissal.
 * - Supports click-on-backdrop dismissal cleanly without manual focus traps.
 */
export default function ModalDialog({
  open,
  onClose,
  ariaLabelledBy,
  className,
  children,
}: ModalDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open) {
      if (!el.open) {
        el.showModal();
      }
    } else if (el.open) {
      el.close();
    }
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={ref}
      aria-labelledby={ariaLabelledBy}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) {
          onClose();
        }
      }}
      className={cn(
        "fixed inset-0 m-auto max-h-[85vh] w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 p-0 text-foreground shadow-2xl outline-none",
        "backdrop:bg-black/75 backdrop:backdrop-blur-sm",
        className
      )}
    >
      {children}
    </dialog>
  );
}
