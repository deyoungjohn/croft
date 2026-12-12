"use client";

import React, { useRef, useState } from "react";
import { Sparkles, Send, ArrowRight, RotateCcw } from "lucide-react";
import type { CustomWidgetDraft } from "@/lib/types";

export interface WidgetPromptMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

interface WidgetPromptBuilderProps {
  draft: CustomWidgetDraft;
  messages: WidgetPromptMessage[];
  input: string;
  onInputChange: (val: string) => void;
  onMessagesChange: (next: WidgetPromptMessage[]) => void;
  onApplyWidget: (next: CustomWidgetDraft) => void;
  onSwitchToVisual: () => void;
}

const EXAMPLE_PROMPTS = [
  "Build a Release Notes list widget with v1.2 highlights and changelog bullets",
  "Build a Protocol Stats widget showing TVL, Active Builders, and Uptime",
  "Build a Team Office Hours card with weekly call times and topics",
];

export default function WidgetPromptBuilder({
  draft,
  messages,
  input,
  onInputChange,
  onMessagesChange,
  onApplyWidget,
  onSwitchToVisual,
}: WidgetPromptBuilderProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSubmit = async (promptText?: string, reuseLastUserMsg = false) => {
    const text = (promptText ?? input).trim();
    if (!text || loading) return;
    setError(null);
    setLoading(true);
    const nextMsgs = reuseLastUserMsg
      ? messages
      : [
          ...messages,
          {
            id: `wu_${Date.now()}`,
            role: "user" as const,
            content: text,
          },
        ];
    if (!reuseLastUserMsg) {
      onMessagesChange(nextMsgs);
      onInputChange("");
    }

    try {
      const res = await fetch("/api/generate-widget", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: text,
          currentWidget: draft.title.trim() ? draft : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.widget) {
        setError(data?.error || "Could not generate widget. Please try again.");
        setLoading(false);
        return;
      }
      const w = data.widget;
      onApplyWidget({
        slug: w.slug || "",
        title: w.title || "",
        description: w.description || "",
        layout: w.layout || "card",
        calloutTone:
          w.calloutTone === "alert" || w.calloutTone === "warning" || w.calloutTone === "info"
            ? w.calloutTone
            : "info",
        headline: w.headline || w.title || "",
        subtitle: w.subtitle || "",
        items: (Array.isArray(w.items) ? w.items : []).map((t: string, i: number) => ({
          id: `wi_${Date.now()}_${i}`,
          text: String(t),
        })),
        ctaLabel: w.ctaLabel || "",
        ctaUrl: w.ctaUrl || "",
      });
      onMessagesChange([
        ...nextMsgs,
        {
          id: `wa_${Date.now()}`,
          role: "assistant",
          content: data.reply || `Built "${w.title}" and synced Live Preview.`,
        },
      ]);
    } catch {
      setError("Could not reach the AI widget builder. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-emerald-400" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
            AI Prompt to Community Widget
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-zinc-800 bg-zinc-950 px-2.5 py-0.5 text-[10px] text-zinc-400">
            Ephemeral · Not saved
          </span>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onMessagesChange([]);
                onInputChange("");
                setError(null);
              }}
              className="inline-flex items-center gap-1 rounded-full border border-zinc-800 bg-zinc-950 px-2.5 py-0.5 text-[10px] font-semibold text-zinc-300 hover:border-zinc-700"
            >
              <RotateCcw className="h-3 w-3" /> New chat
            </button>
          )}
        </div>
      </div>

      <p className="text-xs text-zinc-400">
        Describe any reusable widget in plain English. Croft AI compiles a safe, no-code Community Widget and syncs Live Preview—publish on-chain in 1 Adena click with zero terminal.
      </p>

      {messages.length === 0 && (
        <div className="flex flex-wrap gap-1.5">
          {EXAMPLE_PROMPTS.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => {
                onInputChange(ex);
                textareaRef.current?.focus();
              }}
              className="rounded-full border border-emerald-500/30 bg-emerald-950/30 px-3 py-1.5 text-left text-[11px] text-emerald-200 transition hover:border-emerald-400/60 hover:bg-emerald-900/40"
            >
              {ex}
            </button>
          ))}
        </div>
      )}

      {messages.length > 0 && (
        <div className="max-h-72 space-y-2.5 overflow-y-auto rounded-lg border border-zinc-800/80 bg-zinc-950/70 p-3">
          {messages.map((m) => (
            <div
              key={m.id}
              className={
                m.role === "user"
                  ? "ml-auto max-w-[85%] rounded-xl bg-emerald-600 px-3 py-2 text-xs text-white"
                  : "mr-auto max-w-[90%] rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-200"
              }
            >
              {m.content}
            </div>
          ))}
          {loading && (
            <div className="mr-auto inline-flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-400">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              Building widget blueprint…
            </div>
          )}
        </div>
      )}

      {error && (
        <div role="alert" className="flex items-center justify-between gap-2 rounded-lg border border-red-500/30 bg-red-950/40 px-3 py-2 text-xs text-red-300">
          <span>{error}</span>
          {messages.length > 0 && messages[messages.length - 1]?.role === "user" && (
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                const lastUser = messages[messages.length - 1];
                if (lastUser) handleSubmit(lastUser.content, true);
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-red-400/40 bg-red-500/20 px-2.5 py-1 text-[11px] font-semibold text-red-100 transition hover:bg-red-500/35 disabled:opacity-40"
            >
              <RotateCcw className="h-3 w-3" />
              Retry
            </button>
          )}
        </div>
      )}

      <textarea
        ref={textareaRef}
        rows={3}
        value={input}
        onChange={(e) => onInputChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSubmit();
          }
        }}
        placeholder="Describe your custom widget (e.g. 'A sponsor perks card with 3 tiers and a contact note')…"
        className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-xs text-white placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
      />

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={loading || !input.trim()}
          onClick={() => handleSubmit()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-40"
        >
          <Send className="h-3.5 w-3.5" />
          {loading ? "Generating…" : messages.some((m) => m.role === "assistant") ? "Send Follow-up" : "Generate Widget"}
        </button>
        <button
          type="button"
          onClick={onSwitchToVisual}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-xs font-semibold text-zinc-300 transition hover:border-zinc-700 hover:text-white"
        >
          Fine-tune in Visual Drag &amp; Drop <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
