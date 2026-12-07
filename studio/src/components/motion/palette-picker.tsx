"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, ChevronDown } from "lucide-react";
import { AccentColor, getAccentPalette, GNOWEB_ACCENT_PALETTES } from "@/lib/types";
import { SPRING_LAYOUT, SPRING_PANEL, SPRING_PRESS } from "@/lib/ease";
import { cn } from "@/lib/utils";

interface Props {
  value?: AccentColor;
  onValueChange: (next: AccentColor) => void;
  title?: string;
}

const POPOVER_ESTIMATED_WIDTH = 264;

/**
 * Compact 6-circle color selector popover for the 6 native gnoweb button palettes.
 * Auto-aligns left/right within the viewport so it never clips on desktop or mobile.
 */
export default function PalettePicker({
  value,
  onValueChange,
  title = "Page Color",
}: Props) {
  const [open, setOpen] = useState(false);
  const [align, setAlign] = useState<"left" | "right">("left");
  const rootRef = useRef<HTMLDivElement>(null);
  const ringId = useId();
  const active = getAccentPalette(value);
  const reduce = useReducedMotion() ?? false;

  const handleToggle = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next && rootRef.current && typeof window !== "undefined") {
        const rect = rootRef.current.getBoundingClientRect();
        const spaceRight = window.innerWidth - rect.left;
        const spaceLeft = rect.right;
        if (spaceRight < POPOVER_ESTIMATED_WIDTH && spaceLeft > spaceRight) {
          setAlign("right");
        } else {
          setAlign("left");
        }
      }
      return next;
    });
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative inline-flex">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={handleToggle}
        className="inline-flex h-8 items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 text-xs font-semibold text-zinc-200 transition hover:border-zinc-600 focus-visible:border-emerald-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/35"
      >
        <span
          className="h-3.5 w-3.5 shrink-0 rounded-full ring-1 ring-white/15"
          style={{ backgroundColor: active.hex }}
        />
        <span>{active.label}</span>
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 text-zinc-400 transition-transform duration-200 ease-out",
            open && "rotate-180"
          )}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label={`Choose ${title.toLowerCase()}`}
            initial={{ opacity: 0, scale: 0.94, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: -4 }}
            transition={reduce ? { duration: 0 } : SPRING_PANEL}
            style={{
              transformOrigin: align === "right" ? "top right" : "top left",
            }}
            className={cn(
              "absolute top-full z-50 mt-2 w-max min-w-[264px] max-w-[calc(100vw-2rem)] rounded-xl border border-zinc-700/90 bg-[#09090b] p-3.5 shadow-2xl",
              align === "right" ? "right-0" : "left-0"
            )}
          >
            <div className="mb-2 flex items-center justify-between gap-4">
              <span className="whitespace-nowrap text-[11px] font-semibold text-zinc-200">
                {title}
              </span>
              <span className="whitespace-nowrap text-[11px] font-normal text-zinc-400">
                {active.label}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {GNOWEB_ACCENT_PALETTES.map((pal) => {
                const selected = pal.id === active.id;
                return (
                  <motion.button
                    key={pal.id}
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    transition={SPRING_PRESS}
                    onClick={() => {
                      onValueChange(pal.id);
                      setOpen(false);
                    }}
                    title={pal.label}
                    aria-label={pal.label}
                    aria-pressed={selected}
                    className="relative flex h-8 w-8 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                  >
                    {selected && (
                      <motion.span
                        layoutId={`${ringId}-ring`}
                        transition={SPRING_LAYOUT}
                        className="absolute inset-0 rounded-full ring-2 ring-white/85 ring-offset-2 ring-offset-zinc-950"
                      />
                    )}
                    <span
                      className="flex h-7 w-7 items-center justify-center rounded-full shadow-inner ring-1 ring-black/20"
                      style={{ backgroundColor: pal.hex }}
                    >
                      {selected && (
                        <Check className="h-3.5 w-3.5 stroke-[3] text-zinc-950 drop-shadow-sm" />
                      )}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
