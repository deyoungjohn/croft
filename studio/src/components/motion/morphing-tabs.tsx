"use client";

// Adapted from beui.dev/components/blocks/morphing-tabs
// Customized for Croft Studio: centered over the canvas pane, unremovable tabs,
// solid non-gradient active styling, and spring-driven liquid SVG morphing notch
// that recalculates synchronously when the split-pane slider moves.

import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { SPRING_GLIDE } from "@/lib/ease";
import { cn } from "@/lib/utils";

export interface MorphingTabItem {
  id: string;
  label: string;
  icon?: ReactNode;
  badge?: ReactNode;
  disabled?: boolean;
}

export interface MorphingTabsProps {
  items: MorphingTabItem[];
  value: string;
  onValueChange: (id: string) => void;
  ariaLabel?: string;
  /** Optional layout trigger (e.g. split-pane canvasPct) to force immediate re-centering without lag. */
  layoutKey?: number | string;
  className?: string;
}

export const MORPHING_TABS_RAIL_HEIGHT = 48;
const RAIL_HEIGHT = MORPHING_TABS_RAIL_HEIGHT;
const TAB_HEIGHT = 38;
const TAB_TOP = RAIL_HEIGHT - TAB_HEIGHT; // 10px headroom above active tab
const TAB_RADIUS = 14;
const LIQUID_JOIN = 16;
const BASELINE_Y = RAIL_HEIGHT - 1;
const ACCENT_INSET = 18;

function clampTabLeft(tabLeft: number, tabWidth: number, railWidth: number): number {
  return Math.max(LIQUID_JOIN, Math.min(railWidth - tabWidth - LIQUID_JOIN, tabLeft));
}

function buildLiquidSurfacePath(
  tabLeft: number,
  tabWidth: number,
  railWidth: number
): string {
  if (railWidth <= 0 || tabWidth <= 0) return "";
  const left = clampTabLeft(tabLeft, tabWidth, railWidth);
  const right = left + tabWidth;
  const top = TAB_TOP;
  const bottom = BASELINE_Y;

  const leftJoin = Math.max(0, left - LIQUID_JOIN);
  const rightJoin = Math.min(railWidth, right + LIQUID_JOIN);
  const leftDepth = Math.min(LIQUID_JOIN, left - leftJoin);
  const rightDepth = Math.min(LIQUID_JOIN, rightJoin - right);
  const leftCtrl = leftDepth * 0.55;
  const rightCtrl = rightDepth * 0.55;

  return [
    `M0 ${bottom}`,
    `H${leftJoin}`,
    `C${leftJoin + leftCtrl} ${bottom} ${left} ${bottom - leftDepth + leftCtrl} ${left} ${bottom - leftDepth}`,
    `V${top + TAB_RADIUS}`,
    `Q${left} ${top} ${left + TAB_RADIUS} ${top}`,
    `H${right - TAB_RADIUS}`,
    `Q${right} ${top} ${right} ${top + TAB_RADIUS}`,
    `V${bottom - rightDepth}`,
    `C${right} ${bottom - rightDepth + rightCtrl} ${rightJoin - rightCtrl} ${bottom} ${rightJoin} ${bottom}`,
    `H${railWidth}`,
    `V${RAIL_HEIGHT + 1}`,
    `H0`,
    "Z",
  ].join(" ");
}

function buildLiquidStrokePath(
  tabLeft: number,
  tabWidth: number,
  railWidth: number
): string {
  if (railWidth <= 0 || tabWidth <= 0) return "";
  const left = clampTabLeft(tabLeft, tabWidth, railWidth);
  const right = left + tabWidth;
  const top = TAB_TOP;
  const bottom = BASELINE_Y;

  const leftJoin = Math.max(0, left - LIQUID_JOIN);
  const rightJoin = Math.min(railWidth, right + LIQUID_JOIN);
  const leftDepth = Math.min(LIQUID_JOIN, left - leftJoin);
  const rightDepth = Math.min(LIQUID_JOIN, rightJoin - right);
  const leftCtrl = leftDepth * 0.55;
  const rightCtrl = rightDepth * 0.55;

  return [
    `M0 ${bottom}`,
    `H${leftJoin}`,
    `C${leftJoin + leftCtrl} ${bottom} ${left} ${bottom - leftDepth + leftCtrl} ${left} ${bottom - leftDepth}`,
    `V${top + TAB_RADIUS}`,
    `Q${left} ${top} ${left + TAB_RADIUS} ${top}`,
    `H${right - TAB_RADIUS}`,
    `Q${right} ${top} ${right} ${top + TAB_RADIUS}`,
    `V${bottom - rightDepth}`,
    `C${right} ${bottom - rightDepth + rightCtrl} ${rightJoin - rightCtrl} ${bottom} ${rightJoin} ${bottom}`,
    `H${railWidth}`,
  ].join(" ");
}

export function MorphingTabs({
  items,
  value,
  onValueChange,
  ariaLabel = "Workspace tabs",
  layoutKey,
  className,
}: MorphingTabsProps) {
  const uid = useId();
  const reduce = Boolean(useReducedMotion());
  const railRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const [railWidth, setRailWidth] = useState(0);
  const [measured, setMeasured] = useState(false);

  const targetLeft = useMotionValue(0);
  const targetWidth = useMotionValue(0);
  const springLeft = useSpring(targetLeft, SPRING_GLIDE);
  const springWidth = useSpring(targetWidth, SPRING_GLIDE);

  const activeLeft = reduce ? targetLeft : springLeft;
  const activeWidth = reduce ? targetWidth : springWidth;

  const fillPath = useTransform([activeLeft, activeWidth], ([l, w]: number[]) =>
    buildLiquidSurfacePath(l, w, railWidth)
  );
  const strokePath = useTransform([activeLeft, activeWidth], ([l, w]: number[]) =>
    buildLiquidStrokePath(l, w, railWidth)
  );
  const accentX = useTransform([activeLeft, activeWidth], ([l, w]: number[]) => {
    if (railWidth <= 0 || w <= 0) return 0;
    return clampTabLeft(l, w, railWidth) + ACCENT_INSET;
  });
  const accentWidth = useTransform(activeWidth, (w: number) =>
    Math.max(0, w - ACCENT_INSET * 2)
  );

  const measureActive = useCallback(
    (jump = false) => {
      const rail = railRef.current;
      const btn = tabRefs.current[value];
      if (!rail || !btn) return;
      const railRect = rail.getBoundingClientRect();
      const btnRect = btn.getBoundingClientRect();
      const nextLeft = btnRect.left - railRect.left;
      const nextWidth = btnRect.width;
      setRailWidth(railRect.width);
      targetLeft.set(nextLeft);
      targetWidth.set(nextWidth);
      if (jump || reduce || !measured) {
        springLeft.jump(nextLeft);
        springWidth.jump(nextWidth);
        setMeasured(true);
      }
    },
    [value, reduce, measured, targetLeft, targetWidth, springLeft, springWidth]
  );

  // Animate on tab switch
  useLayoutEffect(() => {
    measureActive(false);
  }, [measureActive, items]);

  // Snap synchronously while the split-pane slider is dragged (zero lag)
  useLayoutEffect(() => {
    if (layoutKey === undefined) return;
    measureActive(true);
  }, [layoutKey, measureActive]);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measureActive(true));
    ro.observe(rail);
    return () => ro.disconnect();
  }, [measureActive]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const enabled = items.filter((it) => !it.disabled);
    if (enabled.length < 2) return;
    const currEnabledIdx = enabled.findIndex((it) => it.id === items[idx]?.id);
    if (currEnabledIdx < 0) return;

    let nextItem: MorphingTabItem | undefined;
    if (e.key === "ArrowRight") {
      nextItem = enabled[(currEnabledIdx + 1) % enabled.length];
    } else if (e.key === "ArrowLeft") {
      nextItem = enabled[(currEnabledIdx - 1 + enabled.length) % enabled.length];
    } else if (e.key === "Home") {
      nextItem = enabled[0];
    } else if (e.key === "End") {
      nextItem = enabled[enabled.length - 1];
    }
    if (nextItem) {
      e.preventDefault();
      onValueChange(nextItem.id);
      tabRefs.current[nextItem.id]?.focus();
    }
  };

  return (
    <div
      ref={railRef}
      className={cn(
        "relative flex w-full items-end justify-center overflow-hidden bg-zinc-950/95 select-none",
        className
      )}
      style={{ height: RAIL_HEIGHT }}
    >
      {/* Liquid SVG Morphing Tab Surface — solid surface + crisp border + solid emerald bar (no gradients) */}
      {railWidth > 0 && measured && (
        <svg
          aria-hidden="true"
          width={railWidth}
          height={RAIL_HEIGHT}
          viewBox={`0 0 ${railWidth} ${RAIL_HEIGHT}`}
          className="pointer-events-none absolute inset-x-0 bottom-0 z-0"
          preserveAspectRatio="none"
        >
          <motion.path d={fillPath} fill="#141418" />
          <motion.path
            d={strokePath}
            fill="none"
            stroke="#3f3f46"
            strokeWidth={1.25}
          />
          <motion.rect
            x={accentX}
            y={RAIL_HEIGHT - 3}
            width={accentWidth}
            height={2.5}
            rx={1.25}
            fill="#10b981"
          />
        </svg>
      )}

      {/* Centered Unremovable Tab Buttons */}
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="relative z-10 flex items-end justify-center gap-2 px-4"
        style={{ height: TAB_HEIGHT }}
      >
        {items.map((item, idx) => {
          const active = item.id === value;
          return (
            <button
              key={item.id}
              ref={(el) => {
                tabRefs.current[item.id] = el;
              }}
              type="button"
              role="tab"
              id={`morph-tab-${uid}-${item.id}`}
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              disabled={item.disabled}
              onClick={() => onValueChange(item.id)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              style={{ height: TAB_HEIGHT }}
              className={cn(
                "relative inline-flex min-w-[132px] items-center justify-center gap-2 rounded-t-[14px] px-5 text-sm font-bold tracking-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60",
                active
                  ? "text-white"
                  : "text-zinc-400 hover:text-zinc-200",
                item.disabled && "cursor-not-allowed opacity-40"
              )}
            >
              {item.icon && (
                <span
                  className={cn(
                    "shrink-0 transition-colors",
                    active ? "text-emerald-400" : "text-zinc-500"
                  )}
                >
                  {item.icon}
                </span>
              )}
              <span>{item.label}</span>
              {item.badge}
            </button>
          );
        })}
      </div>
    </div>
  );
}
