"use client";

import React, { useState } from "react";
import { StudioPage } from "@/lib/types";
import { buildGnoMCPPrompt, EXAMPLE_PROMPTS } from "@/lib/promptGenerator";
import { compileCroftfile, parseCroftfile } from "@/lib/croftfile";
import { FloatingLabelTextarea } from "@/components/spectrumui/floating-label-input";
import {
  AlertCircle,
  Check,
  Copy,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  Terminal,
  Wand2,
} from "lucide-react";

export interface PromptChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  model?: string;
  widgetCount?: number;
  slug?: string;
  warnings?: string[];
}

export interface PromptSessionState {
  input: string;
  messages: PromptChatMessage[];
  followups: string[];
  rawCroftfile: string;
  pasteMode: boolean;
  loading: boolean;
  error?: string;
  status: string;
  modelUsed?: string;
}

export function createInitialPromptSession(): PromptSessionState {
  return {
    input: "",
    messages: [],
    followups: [],
    rawCroftfile: "",
    pasteMode: false,
    loading: false,
    error: undefined,
    status: "",
    modelUsed: undefined,
  };
}

interface Props {
  page: StudioPage;
  session: PromptSessionState;
  onUpdateSession: (updater: (prev: PromptSessionState) => PromptSessionState) => void;
  onApplyPage: (next: StudioPage) => void;
  onSwitchToVisual: () => void;
}

export default function PromptBuilder({
  page,
  session,
  onUpdateSession,
  onApplyPage,
  onSwitchToVisual,
}: Props) {
  const [croftfileError, setCroftfileError] = useState<string | undefined>(undefined);
  const [copiedMcp, setCopiedMcp] = useState(false);

  const submitPrompt = async (textOverride?: string) => {
    const promptText = (textOverride ?? session.input).trim();
    if (!promptText) {
      onUpdateSession((prev) => ({
        ...prev,
        error: "Describe the page or change you want first.",
      }));
      return;
    }
    if (session.loading) return;

    const userMsg: PromptChatMessage = {
      id: `u_${Date.now()}`,
      role: "user",
      content: promptText,
    };

    const nextMessages = [...session.messages, userMsg];

    onUpdateSession((prev) => ({
      ...prev,
      input: "",
      messages: nextMessages,
      loading: true,
      error: undefined,
      status: "Decoding intent & validating Croftfile…",
    }));

    try {
      const hasExistingPage =
        session.messages.length > 0 ||
        Boolean(page.title.trim()) ||
        page.slots.length > 0;

      const res = await fetch("/api/generate-croftfile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
          currentCroftfile: hasExistingPage ? compileCroftfile(page) : "",
          currentSlug: page.slug || "",
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const errMsg =
          typeof data?.error === "string"
            ? data.error
            : `Generation failed (${res.status}).`;
        onUpdateSession((prev) => ({
          ...prev,
          loading: false,
          error: errMsg,
          status: "",
        }));
        return;
      }

      const generatedPage: StudioPage | undefined = data?.page;
      if (generatedPage) {
        onApplyPage(generatedPage);
      }

      const assistantMsg: PromptChatMessage = {
        id: `a_${Date.now()}`,
        role: "assistant",
        content:
          typeof data?.reply === "string" && data.reply.trim()
            ? data.reply.trim()
            : `Updated "${generatedPage?.title || page.title}" (${generatedPage?.slots.length ?? 0} widgets).`,
        model: typeof data?.model === "string" ? data.model : undefined,
        widgetCount: generatedPage?.slots.length,
        slug: generatedPage?.slug,
        warnings: Array.isArray(data?.warnings) ? data.warnings : [],
      };

      onUpdateSession((prev) => ({
        ...prev,
        messages: [...prev.messages, assistantMsg],
        followups: Array.isArray(data?.followups) ? data.followups : [],
        loading: false,
        error: undefined,
        modelUsed: assistantMsg.model || prev.modelUsed,
        status: generatedPage
          ? `Synced "${generatedPage.title}" (${generatedPage.slots.length} widgets) to Live Preview.`
          : "Updated response.",
      }));
    } catch {
      onUpdateSession((prev) => ({
        ...prev,
        loading: false,
        error: "Could not reach the AI generator endpoint. Check your connection and try again.",
        status: "",
      }));
    }
  };

  const handleImportCroftfile = () => {
    if (!session.rawCroftfile.trim()) {
      setCroftfileError("Paste a Croftfile before loading into preview.");
      return;
    }
    setCroftfileError(undefined);
    const parsed = parseCroftfile(session.rawCroftfile, page.slug || "agent-page");
    onApplyPage(parsed);
    onUpdateSession((prev) => ({
      ...prev,
      status: `Loaded Croftfile into Live Preview (${parsed.slots.length} widgets). Ready to publish!`,
      pasteMode: false,
    }));
  };

  const handleResetChat = () => {
    onUpdateSession((prev) => ({
      ...prev,
      input: "",
      messages: [],
      followups: [],
      error: undefined,
      status: "",
      modelUsed: undefined,
    }));
  };

  const lastUserPrompt =
    [...session.messages].reverse().find((m) => m.role === "user")?.content ||
    session.input ||
    "My Croft page";
  const mcpPrompt = buildGnoMCPPrompt(lastUserPrompt, page.slug || "my-page");

  const copyMcp = async () => {
    await navigator.clipboard.writeText(mcpPrompt);
    setCopiedMcp(true);
    setTimeout(() => setCopiedMcp(false), 2000);
  };

  const hasConversation = session.messages.length > 0;

  return (
    <div className="space-y-5 pb-12">
      {/* Option 2A: Ephemeral OpenRouter LLM -> Validated Croftfile -> Live Preview */}
      <section className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
            <Sparkles className="h-3.5 w-3.5" /> AI Prompt to Croftfile
          </h2>
          <div className="flex items-center gap-1.5">
            <span
              title="Conversation lives only in browser memory — nothing is saved once you close this tab."
              className="rounded-full border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] font-medium text-zinc-400"
            >
              Ephemeral · Not saved
            </span>
            {hasConversation && (
              <button
                type="button"
                disabled={session.loading}
                onClick={handleResetChat}
                className="inline-flex items-center gap-1 rounded-full border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] font-semibold text-zinc-300 transition hover:border-zinc-500 hover:text-white disabled:opacity-40"
              >
                <RotateCcw className="h-2.5 w-2.5" /> New chat
              </button>
            )}
          </div>
        </div>

        <p className="text-xs font-normal text-zinc-400">
          Describe your page or ask for follow-up edits in plain English. An OpenRouter LLM decodes your intent, compiles and validates a Croftfile against on-chain limits, and syncs Live Preview. Nothing is stored — closing this tab wipes the chat.
        </p>

        {/* Ephemeral Conversation Thread */}
        {hasConversation && (
          <div className="max-h-72 space-y-2.5 overflow-y-auto rounded-lg border border-zinc-800/90 bg-zinc-950/70 p-3">
            {session.messages.map((msg) => (
              <div
                key={msg.id}
                className={
                  msg.role === "user"
                    ? "ml-6 rounded-lg border border-emerald-500/25 bg-emerald-950/30 px-3 py-2 text-xs text-emerald-100"
                    : "mr-4 space-y-1.5 rounded-lg border border-zinc-800 bg-zinc-900/90 px-3 py-2 text-xs text-zinc-200"
                }
              >
                <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                  <span>{msg.role === "user" ? "You" : "Croft AI"}</span>
                  {msg.role === "assistant" && msg.widgetCount !== undefined && (
                    <span className="font-normal normal-case text-emerald-400">
                      {msg.slug ? `:${msg.slug} · ` : ""}
                      {msg.widgetCount} widgets
                    </span>
                  )}
                </div>
                <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                {msg.warnings && msg.warnings.length > 0 && (
                  <div className="rounded-md border border-amber-500/30 bg-amber-950/30 px-2.5 py-1.5 text-[11px] text-amber-200">
                    Validation notes: {msg.warnings.join(" ")}
                  </div>
                )}
              </div>
            ))}
            {session.loading && (
              <div className="mr-4 flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900/70 px-3 py-2 text-xs text-zinc-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" />
                <span>Building &amp; validating Croftfile…</span>
              </div>
            )}
          </div>
        )}

        {/* Clickable Follow-up Suggestions */}
        {session.followups.length > 0 && !session.loading && (
          <div className="space-y-1.5">
            <div className="text-[11px] font-normal text-zinc-500">Follow-up ideas:</div>
            <div className="flex flex-wrap gap-1.5">
              {session.followups.map((q, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => submitPrompt(q)}
                  className="rounded-full border border-emerald-500/30 bg-emerald-950/25 px-3 py-1 text-left text-[11px] font-medium text-emerald-200 transition hover:border-emerald-400 hover:bg-emerald-950/50"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="pt-1">
          <FloatingLabelTextarea
            rows={hasConversation ? 3 : 4}
            label={hasConversation ? "Ask a follow-up or request edits" : "Describe your page"}
            hint={
              hasConversation
                ? "e.g. Change capacity to 120 seats, add a Poll widget, and switch to Moss theme..."
                : "e.g. Create a Berlin Meetup page for Gno builders with RSVP, schedule, FAQ, and links..."
            }
            value={session.input}
            error={undefined}
            disabled={session.loading}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                submitPrompt();
              }
            }}
            onChange={(e) => {
              const val = e.target.value;
              onUpdateSession((prev) => ({
                ...prev,
                input: val,
                error: prev.error && val.trim() ? undefined : prev.error,
              }));
            }}
          />
        </div>

        {session.error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-950/30 px-3 py-2 text-xs text-red-200"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
            <span>{session.error}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={session.loading}
            onClick={() => submitPrompt()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
          >
            {session.loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : hasConversation ? (
              <Send className="h-3.5 w-3.5" />
            ) : (
              <Wand2 className="h-3.5 w-3.5" />
            )}
            {session.loading
              ? "Generating…"
              : hasConversation
              ? "Send Follow-up"
              : "Generate Croftfile & Preview"}
          </button>
          <button
            type="button"
            onClick={onSwitchToVisual}
            className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-200 hover:border-zinc-500"
          >
            Fine-tune in Visual Drag &amp; Drop →
          </button>
        </div>

        {/* Reserved zero-shift status slot */}
        <p
          aria-live="polite"
          className="h-5 truncate text-xs font-[450] leading-5 text-emerald-300"
        >
          {session.status || "\u00A0"}
        </p>

        {!hasConversation && (
          <div>
            <div className="mb-1.5 text-[11px] font-normal text-zinc-500">Try an example prompt:</div>
            <div className="space-y-1.5">
              {EXAMPLE_PROMPTS.map((ex, i) => (
                <button
                  key={i}
                  type="button"
                  disabled={session.loading}
                  onClick={() => {
                    onUpdateSession((prev) => ({
                      ...prev,
                      input: ex,
                      error: undefined,
                    }));
                  }}
                  className="block w-full rounded-lg border border-zinc-800/80 bg-zinc-950/60 px-3 py-1.5 text-left text-xs font-[450] text-zinc-300 transition hover:border-emerald-500/50 hover:text-white disabled:opacity-50"
                >
                  &ldquo;{ex}&rdquo;
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Option 2B: gnomcp Agent Handoff & Croftfile Importer */}
      <section className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-300">
            <Terminal className="h-3.5 w-3.5 text-purple-400" /> gnomcp Agent Mode (Claude / Cursor / MCP)
          </h2>
          <button
            type="button"
            onClick={() =>
              onUpdateSession((prev) => ({ ...prev, pasteMode: !prev.pasteMode }))
            }
            className="text-xs font-semibold text-emerald-400 hover:text-emerald-300"
          >
            {session.pasteMode ? "Hide Croftfile paste" : "Paste agent Croftfile"}
          </button>
        </div>

        <p className="text-xs font-normal text-zinc-400">
          Using an AI agent with <code className="rounded bg-zinc-800 px-1 py-0.5 font-semibold text-zinc-200">gnomcp</code> + <code className="rounded bg-zinc-800 px-1 py-0.5 font-semibold text-zinc-200">agent/SKILL.md</code>? Copy this ready-to-run prompt — the agent validates against Onyx/gnodev via <code className="rounded bg-zinc-800 px-1 py-0.5 font-semibold">gno_eval</code> and either publishes directly with <code className="rounded bg-zinc-800 px-1 py-0.5 font-semibold">PublishCroftfile</code> or hands you a Croftfile to preview here first.
        </p>

        <div className="relative rounded-lg border border-zinc-800 bg-zinc-950 p-3">
          <pre className="whitespace-pre-wrap text-[11px] font-normal leading-relaxed text-zinc-300">
            {mcpPrompt}
          </pre>
          <button
            type="button"
            onClick={copyMcp}
            className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px] font-semibold text-zinc-200 hover:border-zinc-500"
          >
            {copiedMcp ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
            {copiedMcp ? "Copied" : "Copy prompt"}
          </button>
        </div>

        {session.pasteMode && (
          <div className="space-y-2 pt-2">
            <FloatingLabelTextarea
              rows={6}
              label="Paste Croftfile from gnomcp agent"
              hint={"title: My Page\ntype: community\ntheme: moss\nwidget: feed"}
              value={session.rawCroftfile}
              error={croftfileError}
              onChange={(e) => {
                const val = e.target.value;
                onUpdateSession((prev) => ({ ...prev, rawCroftfile: val }));
                if (croftfileError && val.trim()) setCroftfileError(undefined);
              }}
            />
            <button
              type="button"
              onClick={handleImportCroftfile}
              className="rounded-lg bg-purple-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-purple-500"
            >
              Load into Live Preview
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
