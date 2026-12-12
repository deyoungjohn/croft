"use client";

import React, { useState } from "react";
import { Moon, Sun, ExternalLink, Puzzle, AlertTriangle, CheckSquare, Square } from "lucide-react";
import { CustomWidgetDraft, compileCustomWidgetCfg } from "@/lib/types";
import { ParsedWidgetElement, isWidgetElementNonEmpty, parseWidgetElement } from "@/lib/widgetElements";
import { MAX_SLOT_CFG_BYTES } from "@/lib/croftfile";
import { cn } from "@/lib/utils";

interface WidgetLivePreviewProps {
  draft: CustomWidgetDraft;
}

function renderWidgetElementNode(
  el: ParsedWidgetElement,
  key: number,
  dark: boolean,
  layout: CustomWidgetDraft["layout"]
): React.ReactNode {
  switch (el.kind) {
    case "divider":
      return (
        <hr
          key={key}
          className={cn("my-2 border-t", dark ? "border-zinc-800" : "border-zinc-200")}
        />
      );
    case "heading":
      return (
        <h4 key={key} className="pt-1 text-xs font-bold tracking-tight break-words [overflow-wrap:anywhere]">
          {el.text}
        </h4>
      );
    case "paragraph":
      return (
        <p key={key} className="text-xs leading-relaxed opacity-85 break-words [overflow-wrap:anywhere]">
          {el.text}
        </p>
      );
    case "quote":
      return (
        <blockquote
          key={key}
          className={cn(
            "border-l-2 pl-2.5 text-xs italic opacity-85 break-words [overflow-wrap:anywhere]",
            dark ? "border-emerald-500/60" : "border-emerald-600/60"
          )}
        >
          {el.text}
        </blockquote>
      );
    case "code":
      return (
        <div key={key} className="py-0.5">
          <code
            className={cn(
              "inline-block max-w-full rounded px-2 py-0.5 font-mono text-[11px] break-all",
              dark ? "bg-zinc-900 text-emerald-300" : "bg-zinc-100 text-emerald-800"
            )}
          >
            {el.text}
          </code>
        </div>
      );
    case "check":
      return (
        <div key={key} className="flex items-start gap-2 text-xs">
          {el.checked ? (
            <CheckSquare
              className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", dark ? "text-emerald-400" : "text-emerald-700")}
            />
          ) : (
            <Square
              className={cn("mt-0.5 h-3.5 w-3.5 shrink-0", dark ? "text-zinc-500" : "text-zinc-400")}
            />
          )}
          <span
            className={cn(
              "min-w-0 break-words [overflow-wrap:anywhere]",
              el.checked && "opacity-75"
            )}
          >
            {el.text}
          </span>
        </div>
      );
    case "kv": {
      const lbl = (el.label ?? "").trim();
      const val = (el.value ?? "").trim();
      if (layout === "card" && lbl) {
        return (
          <div key={key} className="flex items-baseline gap-1.5 text-xs break-words">
            <span className="shrink-0 font-semibold">{lbl}:</span>
            <span className="min-w-0 opacity-85 [overflow-wrap:anywhere]">{val}</span>
          </div>
        );
      }
      if (lbl) {
        return (
          <div key={key} className="flex items-start gap-2 text-xs">
            <span className={dark ? "text-emerald-400" : "text-emerald-700"}>•</span>
            <span className="min-w-0 break-words [overflow-wrap:anywhere]">
              <span className="font-semibold">{lbl}:</span> {val}
            </span>
          </div>
        );
      }
      return (
        <div key={key} className="flex items-start gap-2 text-xs">
          <span className={dark ? "text-emerald-400" : "text-emerald-700"}>•</span>
          <span className="min-w-0 break-words [overflow-wrap:anywhere]">{val || el.text}</span>
        </div>
      );
    }
    case "bullet":
    default:
      return (
        <div key={key} className="flex items-start gap-2 text-xs">
          <span className={dark ? "text-emerald-400" : "text-emerald-700"}>•</span>
          <span className="min-w-0 break-words [overflow-wrap:anywhere]">{el.text}</span>
        </div>
      );
  }
}

export default function WidgetLivePreview({ draft }: WidgetLivePreviewProps) {
  const [dark, setDark] = useState(true);
  const kind = `community.${draft.slug || "your-widget"}`;
  const compiled = compileCustomWidgetCfg(draft);
  const cfgBytes = new TextEncoder().encode(compiled).length;
  const overLimit = cfgBytes > MAX_SLOT_CFG_BYTES;
  const headline = draft.headline.trim() || draft.title.trim() || "Untitled Community Widget";
  const subtitle = draft.subtitle.trim();
  const parsedItems = draft.items
    .map((i) => i.text.trim())
    .filter((t) => isWidgetElementNonEmpty(t))
    .map((t) => parseWidgetElement(t));
  const hasCta = Boolean(
    draft.ctaLabel.trim() && /^https:\/\/[^\s]+$/i.test(draft.ctaUrl.trim())
  );

  const tone = draft.calloutTone || "info";
  const calloutStyle =
    tone === "alert"
      ? dark
        ? "border-red-500 bg-red-950/35 text-red-100"
        : "border-red-600 bg-red-50 text-red-950"
      : tone === "warning"
        ? dark
          ? "border-amber-500 bg-amber-950/35 text-amber-100"
          : "border-amber-600 bg-amber-50 text-amber-950"
        : dark
          ? "border-sky-500 bg-sky-950/30 text-sky-100"
          : "border-sky-600 bg-sky-50 text-sky-950";

  // In stats layout, kv and plain bullets render in the KPI grid; other rich elements render below
  const statMetrics = parsedItems.filter((el) => el.kind === "kv" || el.kind === "bullet");
  const statExtraElements = parsedItems.filter((el) => el.kind !== "kv" && el.kind !== "bullet");

  const statsGridCls =
    statMetrics.length === 1
      ? "grid grid-cols-1 gap-2.5"
      : statMetrics.length === 2 || statMetrics.length === 4
        ? "grid grid-cols-2 gap-2.5"
        : "grid grid-cols-2 gap-2.5 sm:grid-cols-3";

  const ctaColorCls =
    draft.layout === "callout"
      ? tone === "alert"
        ? dark
          ? "text-red-300"
          : "text-red-900"
        : tone === "warning"
          ? dark
            ? "text-amber-300"
            : "text-amber-900"
          : dark
            ? "text-sky-300"
            : "text-sky-900"
      : dark
        ? "text-emerald-400"
        : "text-emerald-800";

  const ctaNode = hasCta ? (
    <div className="pt-2">
      <span className={cn("text-xs font-semibold break-words [overflow-wrap:anywhere]", ctaColorCls)}>
        👉 {draft.ctaLabel.trim()}
        <ExternalLink className="ml-1 inline h-3 w-3 align-text-bottom opacity-75" />
      </span>
    </div>
  ) : null;

  return (
    <div
      className={cn(
        "flex min-h-full flex-col transition-colors",
        dark ? "bg-[#0d0d0d] text-[#ececec]" : "bg-[#fafafa] text-[#171717]"
      )}
    >
      {/* Top Preview Bar */}
      <div
        className={cn(
          "sticky top-0 z-10 flex items-center justify-between border-b px-4 py-2.5 text-xs backdrop-blur-sm",
          dark ? "border-zinc-800/80 bg-[#121212]" : "border-zinc-200 bg-white"
        )}
      >
        <div className="flex items-center gap-2 font-mono text-[11px]">
          <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-300">widget</span>
          <span className={dark ? "text-emerald-400" : "text-emerald-700"}>{kind}</span>
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-sans text-[10px] font-semibold text-emerald-400">
            community
          </span>
        </div>
        <button
          type="button"
          onClick={() => setDark((d) => !d)}
          className={cn(
            "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition",
            dark
              ? "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700"
              : "border-zinc-300 bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
          )}
        >
          {dark ? <Moon className="h-3 w-3" /> : <Sun className="h-3 w-3" />}
          {dark ? "Dark" : "Light"}
        </button>
      </div>

      {/* Live <gno-foreign> Sandboxed Preview */}
      <div className="flex-1 space-y-5 p-6">
        {overLimit && (
          <div className={cn("flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold", dark ? "border-red-500/40 bg-red-950/50 text-red-200" : "border-red-300 bg-red-50 text-red-900")}>
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Exceeds {MAX_SLOT_CFG_BYTES} B on-chain limit ({cfgBytes} / {MAX_SLOT_CFG_BYTES} B) — shorten before publishing.
            </span>
          </div>
        )}

        <div
          className={cn(
            "overflow-hidden rounded-xl border p-4",
            dark
              ? "border-zinc-800 bg-[#141414]"
              : "border-zinc-200 bg-white shadow-sm"
          )}
        >
          <div className="mb-3 flex items-center justify-between border-b border-dashed border-zinc-800/70 pb-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            <span className="inline-flex items-center gap-1.5">
              <Puzzle className="h-3 w-3 text-emerald-400" />
              Community widget · {kind}
            </span>
            <span>&lt;gno-foreign&gt; sandbox</span>
          </div>

          {draft.layout === "callout" ? (
            <div className={cn("space-y-1.5 rounded-lg border-l-4 p-3.5", calloutStyle)}>
              <div className="text-sm font-bold break-words">{headline}</div>
              {subtitle && <p className="text-xs opacity-85 break-words">{subtitle}</p>}
              {parsedItems.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {parsedItems.map((el, i) => renderWidgetElementNode(el, i, dark, "callout"))}
                </div>
              )}
              {ctaNode}
            </div>
          ) : draft.layout === "stats" ? (
            <div className="space-y-3">
              <div>
                <h3 className="text-base font-bold break-words">{headline}</h3>
                {subtitle && <p className="mt-0.5 text-xs opacity-75 break-words">{subtitle}</p>}
              </div>
              {statMetrics.length > 0 && (
                <div className={statsGridCls}>
                  {statMetrics.map((el, i) => {
                    const lbl = el.kind === "kv" ? (el.label ?? "").trim() : "";
                    const val = el.kind === "kv" ? (el.value ?? "").trim() : el.text;
                    return (
                      <div
                        key={i}
                        className={cn(
                          "min-w-0 rounded-lg border p-2.5",
                          dark ? "border-zinc-800 bg-zinc-900/70" : "border-zinc-200 bg-zinc-50"
                        )}
                      >
                        <div className={cn("text-base font-bold break-words [overflow-wrap:anywhere]", dark ? "text-emerald-400" : "text-emerald-700")}>
                          {val || "—"}
                        </div>
                        {lbl && (
                          <div className="text-[11px] opacity-70 break-words [overflow-wrap:anywhere]">
                            {lbl}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              {statExtraElements.length > 0 && (
                <div className="space-y-1.5">
                  {statExtraElements.map((el, i) => renderWidgetElementNode(el, i, dark, "stats"))}
                </div>
              )}
              {ctaNode}
            </div>
          ) : (
            <div className="space-y-2.5">
              <div>
                <h3 className="text-base font-bold break-words">{headline}</h3>
                {subtitle && <p className="mt-0.5 text-xs opacity-75 break-words">{subtitle}</p>}
              </div>
              {parsedItems.length > 0 && (
                <div className="space-y-1.5">
                  {parsedItems.map((el, i) => renderWidgetElementNode(el, i, dark, draft.layout))}
                </div>
              )}
              {ctaNode}
            </div>
          )}
        </div>

        {/* Croftfile Usage Snippet */}
        <div
          className={cn(
            "rounded-lg border p-3 font-mono text-[11px]",
            dark ? "border-zinc-800/80 bg-zinc-950 text-zinc-400" : "border-zinc-200 bg-zinc-100 text-zinc-700"
          )}
        >
          <div className="mb-1 font-sans text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
            Croftfile usage (after publishing)
          </div>
          <div className={cn("break-words [overflow-wrap:anywhere]", dark ? "text-emerald-400" : "text-emerald-800")}>widget: {kind}</div>
          {compiled && (
            <div className={cn("mt-1.5 break-words [overflow-wrap:anywhere] text-[10px]", dark ? "text-zinc-400" : "text-zinc-600")}>
              Default template: {compiled}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
