"use client";

import React, { useEffect, useRef, useState } from "react";
import { StudioPage } from "@/lib/types";
import { buildGnoMCPPrompt, EXAMPLE_PROMPTS } from "@/lib/promptGenerator";
import { compileCroftfile, parseCroftfile } from "@/lib/croftfile";
import { FloatingLabelTextarea } from "@/components/spectrumui/floating-label-input";
import {
  Message,
  MessageAvatar,
  MessageBubble,
  MessageBubbleContent,
  MessageContent,
  MessageGroup,
  MessageHeader,
  MessageScroller,
} from "@/components/agents/message";
import {
  AgentActivity,
  type AgentActivityItem,
} from "@/components/agents/agent-activity";
import { AgentProgress } from "@/components/agents/loading-states/agent-progress";
import {
  ApprovalCard,
  type ApprovalCardAnswers,
  type ApprovalCardStatus,
} from "@/components/agents/approval-card";
import type {
  AgentTraceStep,
  SerializedApprovalRequest,
} from "@/app/api/generate-croftfile/route";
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
  timestamp: string;
  model?: string;
  widgetCount?: number;
  slug?: string;
  warnings?: string[];
  trace?: AgentTraceStep[];
  durationSec?: number;
  approval?: SerializedApprovalRequest;
  approvalStatus?: ApprovalCardStatus;
  approvalResult?: string;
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

function nowTimeLabel(): string {
  try {
    return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "Just now";
  }
}

const LIVE_STEPS: AgentActivityItem[] = [
  {
    id: "live-decode",
    type: "trace",
    kind: "thinking",
    label: "Decode intent",
    detail: "Reading prompt & current Croftfile context…",
  },
  {
    id: "live-model",
    type: "trace",
    kind: "write",
    label: "Call OpenRouter LLM",
    detail: "Drafting Croftfile or confirmation checks…",
  },
  {
    id: "live-validate",
    type: "trace",
    kind: "run",
    label: "Validate croftkit/v1 rules",
    detail: "Checking schema, URLs & 4096 B budget…",
  },
];

function formatApprovalAnswers(
  approval: SerializedApprovalRequest,
  answers: ApprovalCardAnswers
): string {
  const lines: string[] = ["Confirmed details:"];
  const qs = approval.questions || [];
  for (const q of qs) {
    const ans = answers[q.id];
    if (!ans) continue;
    const pickedLabels = (ans.selected || []).map((val) => {
      const opt = q.options?.find((o) => o.value === val);
      return opt ? opt.label : val;
    });
    const parts = [...pickedLabels];
    if (ans.custom?.trim()) parts.push(ans.custom.trim());
    if (parts.length > 0) {
      lines.push(`- ${q.title}: ${parts.join(", ")}`);
    }
  }
  return lines.join("\n");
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
  const [liveVisibleSteps, setLiveVisibleSteps] = useState(1);
  const inputContainerRef = useRef<HTMLDivElement>(null);

  // Progressive animation for the live AgentActivity trace while waiting on OpenRouter
  useEffect(() => {
    if (!session.loading) {
      setLiveVisibleSteps(1);
      return;
    }
    setLiveVisibleSteps(1);
    const t1 = window.setTimeout(() => setLiveVisibleSteps(2), 700);
    const t2 = window.setTimeout(() => setLiveVisibleSteps(3), 1800);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [session.loading]);

  const hasPendingApproval = session.messages.some(
    (m) => m.approval && m.approvalStatus === "pending"
  );

  const runAgentTurn = async (
    promptText: string,
    baseMessages?: PromptChatMessage[],
    reuseLastUserMsg = false
  ) => {
    const clean = promptText.trim();
    if (!clean) {
      onUpdateSession((prev) => ({
        ...prev,
        error: "Describe the page or change you want first.",
      }));
      return;
    }
    if (session.loading) return;

    const startingMessages = baseMessages ?? session.messages;
    const nextMessages = reuseLastUserMsg
      ? startingMessages
      : [
          ...startingMessages,
          {
            id: `u_${Date.now()}`,
            role: "user" as const,
            content: clean,
            timestamp: nowTimeLabel(),
          },
        ];

    onUpdateSession((prev) => ({
      ...prev,
      input: "",
      messages: nextMessages,
      loading: true,
      error: undefined,
      status: "Running Croft agent trace…",
    }));

    try {
      const hasExistingPage =
        startingMessages.length > 0 ||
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

      const mode: "chat" | "confirm" | "apply" =
        data?.mode === "chat" || data?.mode === "confirm" || data?.mode === "apply"
          ? data.mode
          : data?.approval
          ? "confirm"
          : data?.page
          ? "apply"
          : "chat";

      const generatedPage: StudioPage | undefined =
        mode === "apply" ? data?.page : undefined;
      if (generatedPage) {
        onApplyPage(generatedPage);
      }

      const approval: SerializedApprovalRequest | undefined =
        mode === "confirm" && data?.approval ? data.approval : undefined;

      const assistantMsg: PromptChatMessage = {
        id: `a_${Date.now()}`,
        role: "assistant",
        content:
          typeof data?.reply === "string" && data.reply.trim()
            ? data.reply.trim()
            : generatedPage
            ? `Updated "${generatedPage.title}" (${generatedPage.slots.length} widgets).`
            : "Ready when you are.",
        timestamp: nowTimeLabel(),
        model: typeof data?.model === "string" ? data.model : undefined,
        widgetCount: generatedPage?.slots.length,
        slug: generatedPage?.slug,
        warnings: Array.isArray(data?.warnings) ? data.warnings : [],
        trace: Array.isArray(data?.trace) ? data.trace : undefined,
        durationSec:
          typeof data?.durationSec === "number" ? data.durationSec : undefined,
        approval,
        approvalStatus: approval ? "pending" : undefined,
      };

      onUpdateSession((prev) => ({
        ...prev,
        messages: [...prev.messages, assistantMsg],
        followups: Array.isArray(data?.followups) ? data.followups : [],
        loading: false,
        error: undefined,
        modelUsed: assistantMsg.model || prev.modelUsed,
        status: approval
          ? "Waiting for your confirmation above…"
          : generatedPage
          ? `Synced "${generatedPage.title}" (${generatedPage.slots.length} widgets) to Live Preview.`
          : "",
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

  const handleSubmitQuestions = (
    msgId: string,
    approval: SerializedApprovalRequest,
    answers: ApprovalCardAnswers
  ) => {
    const formatted = formatApprovalAnswers(approval, answers);
    const updatedMessages = session.messages.map((m) =>
      m.id === msgId
        ? {
            ...m,
            approvalStatus: "answered" as ApprovalCardStatus,
            approvalResult: "Preferences confirmed — continuing build.",
          }
        : m
    );
    runAgentTurn(formatted, updatedMessages);
  };

  const handleApproveReview = (
    msgId: string,
    approval: SerializedApprovalRequest
  ) => {
    if (approval.proposedPage) {
      onApplyPage(approval.proposedPage);
    }
    onUpdateSession((prev) => ({
      ...prev,
      messages: prev.messages.map((m) =>
        m.id === msgId
          ? {
              ...m,
              approvalStatus: "approved",
              approvalResult: approval.proposedPage
                ? `Applied "${approval.proposedPage.title}" (${approval.proposedPage.slots.length} widgets) to Live Preview.`
                : "Changes approved.",
              widgetCount: approval.proposedPage?.slots.length,
              slug: approval.proposedPage?.slug,
            }
          : m
      ),
      status: approval.proposedPage
        ? `Approved & synced "${approval.proposedPage.title}" to Live Preview.`
        : "Approved.",
    }));
  };

  const handleRequestChanges = (msgId: string) => {
    onUpdateSession((prev) => ({
      ...prev,
      messages: prev.messages.map((m) =>
        m.id === msgId
          ? {
              ...m,
              approvalStatus: "changes-requested",
              approvalResult: "Paused — tell the agent what to change below.",
            }
          : m
      ),
      status: "Describe the changes you want below.",
    }));
    requestAnimationFrame(() => {
      const ta = inputContainerRef.current?.querySelector("textarea");
      ta?.focus();
    });
  };

  const handleRejectReview = (msgId: string) => {
    onUpdateSession((prev) => ({
      ...prev,
      messages: prev.messages.map((m) =>
        m.id === msgId
          ? {
              ...m,
              approvalStatus: "rejected",
              approvalResult: "Declined — your current Studio draft was kept unchanged.",
            }
          : m
      ),
      status: "Kept your current page unchanged.",
    }));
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
  const hasAssistantReply = session.messages.some((m) => m.role === "assistant");

  return (
    <div className="space-y-5 pb-12">
      {/* Option 2A: Ephemeral OpenRouter Agent (BeUI Message + AgentActivity + ApprovalCard) */}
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
          Describe your page or ask for edits in plain English. Croft&apos;s OpenRouter agent traces its work, pauses with an approval card whenever confirmation is needed, and validates every Croftfile against on-chain rules. Closing this tab wipes the chat.
        </p>

        {/* BeUI MessageScroller + MessageGroup + AgentActivity + ApprovalCard */}
        {hasConversation && (
          <div className="rounded-xl border border-zinc-800/90 bg-zinc-950/70">
            <MessageScroller
              busy={session.loading}
              label="Croft AI agent conversation"
              viewportClassName="max-h-[420px] p-3"
            >
              <MessageGroup spacing="default">
                {session.messages.map((msg) => (
                  <Message key={msg.id} from={msg.role} animateIn>
                    <MessageAvatar
                      className={
                        msg.role === "user"
                          ? "bg-emerald-600/20 text-emerald-300 ring-1 ring-emerald-500/30"
                          : "bg-zinc-800 text-emerald-400 ring-1 ring-zinc-700"
                      }
                    >
                      {msg.role === "user" ? "Y" : <Sparkles className="size-3.5" />}
                    </MessageAvatar>

                    <MessageContent>
                      <MessageHeader>
                        <span className="font-semibold text-zinc-300">
                          {msg.role === "user" ? "You" : "Croft AI"}
                        </span>
                        <span>{msg.timestamp}</span>
                      </MessageHeader>

                      {/* Completed Agent Trace disclosure (BeUI AgentActivity) */}
                      {msg.role === "assistant" && msg.trace && msg.trace.length > 0 && (
                        <AgentActivity
                          items={msg.trace}
                          contentType="trace"
                          status="complete"
                          duration={msg.durationSec ?? 0.8}
                          collapseOnComplete
                          defaultOpen={false}
                          maxHeight={180}
                          contentClassName="space-y-0.5 py-1"
                          className="max-w-full text-xs"
                        />
                      )}

                      <MessageBubble
                        variant={msg.role === "user" ? "solid" : "soft"}
                        className={
                          msg.role === "user"
                            ? "max-w-[90%]"
                            : "max-w-[95%]"
                        }
                      >
                        <MessageBubbleContent className="whitespace-pre-wrap text-xs leading-relaxed">
                          {msg.content}
                        </MessageBubbleContent>
                      </MessageBubble>

                      {msg.warnings && msg.warnings.length > 0 && (
                        <div className="max-w-[95%] rounded-lg border border-amber-500/30 bg-amber-950/30 px-2.5 py-1.5 text-[11px] text-amber-200">
                          Validation notes: {msg.warnings.join(" ")}
                        </div>
                      )}

                      {/* Human-in-the-loop BeUI ApprovalCard (Questions or Review) */}
                      {msg.role === "assistant" && msg.approval && (
                        <div className="w-full max-w-full pt-1">
                          {msg.approval.kind === "questions" && msg.approval.questions ? (
                            <ApprovalCard
                              title={msg.approval.title}
                              description={msg.approval.description}
                              questions={msg.approval.questions}
                              status={msg.approvalStatus ?? "pending"}
                              result={msg.approvalResult}
                              onSubmit={(answers) =>
                                handleSubmitQuestions(msg.id, msg.approval!, answers)
                              }
                            />
                          ) : (
                            <ApprovalCard
                              title={msg.approval.title}
                              description={msg.approval.description}
                              approveLabel={msg.approval.approveLabel || "Approve & Apply"}
                              status={msg.approvalStatus ?? "pending"}
                              result={msg.approvalResult}
                              onApprove={() => handleApproveReview(msg.id, msg.approval!)}
                              onRequestChanges={() => handleRequestChanges(msg.id)}
                              onReject={() => handleRejectReview(msg.id)}
                            >
                              {msg.approval.details && msg.approval.details.length > 0 && (
                                <dl className="grid gap-1 text-xs">
                                  {msg.approval.details.map((row, idx) => (
                                    <div
                                      key={idx}
                                      className="flex items-center justify-between gap-4 py-1"
                                    >
                                      <dt className="text-muted-foreground">{row.label}</dt>
                                      <dd className="font-mono text-foreground/90">{row.value}</dd>
                                    </div>
                                  ))}
                                </dl>
                              )}
                            </ApprovalCard>
                          )}
                        </div>
                      )}


                    </MessageContent>
                  </Message>
                ))}

                {/* Live working BeUI AgentProgress loader + tight AgentActivity trace */}
                {session.loading && (
                  <Message from="assistant" animateIn>
                    <MessageAvatar className="bg-zinc-800 text-emerald-400 ring-1 ring-zinc-700">
                      <Sparkles className="size-3.5" />
                    </MessageAvatar>
                    <MessageContent className="gap-0.5">
                      <MessageHeader>
                        <span className="font-semibold text-zinc-300">Croft AI</span>
                      </MessageHeader>
                      <AgentActivity
                        items={LIVE_STEPS.slice(0, liveVisibleSteps)}
                        contentType="trace"
                        status="working"
                        renderWorkingStatus={() => (
                          <AgentProgress
                            label={
                              liveVisibleSteps === 1
                                ? "Thinking"
                                : liveVisibleSteps === 2
                                ? "Drafting Croftfile"
                                : "Validating"
                            }
                            className="gap-2 text-xs text-emerald-300"
                          />
                        )}
                        collapseOnComplete={false}
                        maxHeight={108}
                        contentClassName="space-y-0.5 py-0.5"
                        className="max-w-full text-xs"
                      />
                    </MessageContent>
                  </Message>
                )}
              </MessageGroup>
            </MessageScroller>
          </div>
        )}

        {/* Clickable Follow-up Suggestions */}
        {session.followups.length > 0 && !session.loading && !hasPendingApproval && (
          <div className="space-y-1.5">
            <div className="text-[11px] font-normal text-zinc-500">Follow-up ideas:</div>
            <div className="flex flex-wrap gap-1.5">
              {session.followups.map((q, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => runAgentTurn(q)}
                  className="rounded-full border border-emerald-500/30 bg-emerald-950/25 px-3 py-1 text-left text-[11px] font-medium text-emerald-200 transition hover:border-emerald-400 hover:bg-emerald-950/50"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        <div ref={inputContainerRef} className="pt-1">
          <FloatingLabelTextarea
            rows={hasConversation ? 3 : 4}
            label={
              hasPendingApproval
                ? "Waiting for confirmation above (or type a different instruction)"
                : hasAssistantReply
                ? "Ask a follow-up or request edits"
                : "Describe your page"
            }
            hint={
              hasAssistantReply
                ? "e.g. Change capacity to 120 seats, add a Poll widget, and switch to Moss theme..."
                : "e.g. Create a Berlin Meetup page for Gno builders with RSVP, schedule, FAQ, and links..."
            }
            value={session.input}
            error={undefined}
            disabled={session.loading}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                runAgentTurn(session.input);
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
            className="flex items-center justify-between gap-2 rounded-lg border border-red-500/40 bg-red-950/30 px-3 py-2 text-xs text-red-200"
          >
            <div className="flex items-start gap-2 min-w-0">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
              <span>{session.error}</span>
            </div>
            {session.messages.length > 0 &&
              session.messages[session.messages.length - 1]?.role === "user" && (
                <button
                  type="button"
                  disabled={session.loading}
                  onClick={() => {
                    const lastUser = session.messages[session.messages.length - 1];
                    if (lastUser) runAgentTurn(lastUser.content, session.messages, true);
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-red-400/40 bg-red-500/20 px-2.5 py-1 text-[11px] font-semibold text-red-100 transition hover:bg-red-500/35 disabled:opacity-40"
                >
                  <RotateCcw className="h-3 w-3" />
                  Retry
                </button>
              )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={session.loading}
            onClick={() => runAgentTurn(session.input)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
          >
            {session.loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : hasAssistantReply ? (
              <Send className="h-3.5 w-3.5" />
            ) : (
              <Wand2 className="h-3.5 w-3.5" />
            )}
            {session.loading
              ? "Running agent…"
              : hasAssistantReply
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
