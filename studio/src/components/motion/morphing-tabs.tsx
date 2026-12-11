"use client";

// Adapted from beui.dev/components/blocks/morphing-tabs
// Customized for Croft Studio: centered in its workspace bar, unremovable tabs,
// spring-driven liquid SVG morphing notch rising seamlessly from the workspace below.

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
  className?: string;
}

const RAIL_HEIGHT = 48;
const TAB_HEIGHT = 38;
const TAB_TOP = RAIL_HEIGHT - TAB_HEIGHT; // 10px headroom above active tab
const TAB_RADIUS = 14;
const LIQUID_JOIN = 16;

function buildLiquidSurfacePath(
  tabLeft: number,
  tabWidth: number,
  railWidth: number
): string {
  if (railWidth <= 0 || tabWidth <= 0) return "";
  const left = Math.max(LIQUID_JOIN, Math.min(railWidth - tabWidth - LIQUID_JOIN, tabLeft));
  const right = left + tabWidth;
  const top = TAB_TOP;
  const bottom = RAIL_HEIGHT;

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
    `V${bottom + 2}`,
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
  const left = Math.max(LIQUID_JOIN, Math.min(railWidth - tabWidth - LIQUID_JOIN, tabLeft));
  const right = left + tabWidth;
  const top = TAB_TOP;
  const bottom = RAIL_HEIGHT;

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

  useLayoutEffect(() => {
    measureActive(false);
  }, [measureActive, items]);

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
      {/* Liquid SVG Morphing Tab Surface */}
      {railWidth > 0 && measured && (
        <svg
          aria-hidden="true"
          width={railWidth}
          height={RAIL_HEIGHT + 2}
          viewBox={`0 0 ${railWidth} ${RAIL_HEIGHT + 2}`}
          className="pointer-events-none absolute inset-x-0 bottom-0 z-0"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id={`morph-fill-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(16, 185, 129, 0.14)" />
              <stop offset="55%" stopColor="rgba(24, 24, 27, 0.96)" />
              <stop offset="100%" stopColor="rgba(9, 9, 11, 1)" />
            </linearGradient>
            <linearGradient id={`morph-stroke-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(52, 211, 153, 0.55)" />
              <stop offset="100%" stopColor="rgba(39, 39, 42, 0.95)" />
            </linearGradient>
          </defs>
          <motion.path d={fillPath} fill={`url(#morph-fill-${uid})`} />
          <motion.path
            d={strokePath}
            fill="none"
            stroke={`url(#morph-stroke-${uid})`}
            strokeWidth={1.25}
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
