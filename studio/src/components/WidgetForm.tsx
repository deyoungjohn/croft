"use client";

import React, { useEffect, useRef, useState } from "react";
import { formatCommunityWidgetName, isCommunityWidgetKind, PageType, WidgetSlot } from "@/lib/types";
import { validateRealHttpsURL, validateStrictTime } from "@/lib/croftfile";
import {
  FloatingLabelInput,
  FloatingLabelTextarea,
} from "@/components/spectrumui/floating-label-input";
import {
  MorphSelect,
  MorphSelectContent,
  MorphSelectItem,
  MorphSelectTrigger,
  MorphSelectValue,
} from "@/components/motion/select-morph";
import { Plus, Trash2 } from "lucide-react";

interface Props {
  slot: WidgetSlot;
  pageType: PageType;
  onChange: (cfg: string) => void;
  slotError?: string;
}

const stripSpaces = (v: string) => v.replace(/\s+/g, "");

/* -------------------------------------------------------------------------- */
/* PollForm: Question + 2–5 Options, compiled to "Question :: Opt1 ; Opt2"    */
/* -------------------------------------------------------------------------- */
interface PollState {
  question: string;
  options: string[];
}

function parsePollCfg(cfg: string): PollState {
  if (!cfg.trim()) return { question: "", options: ["", ""] };
  const sep = cfg.indexOf("::");
  if (sep < 0) return { question: cfg.trim(), options: ["", ""] };
  const question = cfg.slice(0, sep).trim();
  const parsedOpts = cfg
    .slice(sep + 2)
    .split(";")
    .map((o) => o.trim());
  while (parsedOpts.length < 2) parsedOpts.push("");
  return { question, options: parsedOpts.slice(0, 5) };
}

function serializePollCfg(st: PollState): string {
  const q = st.question.trim();
  const nonEmptyOpts = st.options.map((o) => o.trim()).filter(Boolean);
  if (!q && nonEmptyOpts.length === 0) return "";
  return `${q} :: ${nonEmptyOpts.join(" ; ")}`;
}

function PollForm({ cfg, onChange }: { cfg: string; onChange: (c: string) => void }) {
  const [st, setSt] = useState<PollState>(() => parsePollCfg(cfg));
  const lastEmitted = useRef(cfg);

  useEffect(() => {
    if (cfg !== lastEmitted.current) {
      lastEmitted.current = cfg;
      setSt(parsePollCfg(cfg));
    }
  }, [cfg]);

  const update = (next: PollState) => {
    setSt(next);
    const serialized = serializePollCfg(next);
    lastEmitted.current = serialized;
    onChange(serialized);
  };

  const nonEmptyCount = st.options.filter((o) => o.trim().length > 0).length;
  const qErr =
    st.question.trim().length > 140
      ? "Question must be 140 characters or fewer."
      : !st.question.trim() && nonEmptyCount > 0
        ? "Enter a poll question."
        : undefined;

  return (
    <div className="space-y-1 pt-1">
      <FloatingLabelInput
        label="Poll Question"
        hint="e.g. Which feature should we ship next?"
        tooltip="Up to 140 characters. Published on-chain in the same transaction."
        value={st.question}
        error={qErr}
        onChange={(e) => update({ ...st, question: e.target.value })}
      />

      <div className="space-y-1">
        {st.options.map((opt, i) => {
          const optErr =
            opt.trim().length > 60
              ? "Option must be 60 characters or fewer."
              : undefined;
          return (
            <div key={i} className="grid grid-cols-[1fr_auto] items-start gap-2">
              <FloatingLabelInput
                label={`Option ${i + 1}`}
                hint={i === 0 ? "e.g. Yes" : i === 1 ? "e.g. No" : "e.g. Maybe"}
                value={opt}
                error={optErr}
                onChange={(e) =>
                  update({
                    ...st,
                    options: st.options.map((x, idx) => (idx === i ? e.target.value : x)),
                  })
                }
              />
              <button
                type="button"
                disabled={st.options.length <= 2}
                onClick={() =>
                  update({
                    ...st,
                    options: st.options.filter((_, idx) => idx !== i),
                  })
                }
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-500 transition hover:border-red-500/40 hover:bg-zinc-900 hover:text-red-400 disabled:opacity-30"
                title="Remove option"
                aria-label={`Remove option ${i + 1}`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>

      {st.options.length < 5 && (
        <button
          type="button"
          onClick={() => update({ ...st, options: [...st.options, ""] })}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 transition hover:text-emerald-300"
        >
          <Plus className="h-3.5 w-3.5" /> Add option ({st.options.length}/5)
        </button>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* ScheduleForm: Strict 24h HH:MM times + sessions & passes                   */
/* -------------------------------------------------------------------------- */
interface SessionRow {
  time: string;
  title: string;
  location: string;
}

interface PassRow {
  name: string;
  detail: string;
}

function parseScheduleCfg(cfg: string): { sessions: SessionRow[]; passes: PassRow[] } {
  if (!cfg.trim()) {
    return {
      sessions: [{ time: "", title: "", location: "" }],
      passes: [{ name: "", detail: "" }],
    };
  }
  const [leftRaw, rightRaw = ""] = cfg.split("||");
  const sessions: SessionRow[] = leftRaw
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((item) => {
      const timeMatch = item.match(/^([0-2]\d:[0-5]\d)\s+(.*)$/);
      const time = timeMatch ? timeMatch[1] : "";
      const rest = timeMatch ? timeMatch[2].trim() : item;
      const locMatch = rest.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
      if (locMatch) {
        return { time, title: locMatch[1].trim(), location: locMatch[2].trim() };
      }
      return { time, title: rest, location: "" };
    });

  const passes: PassRow[] = rightRaw
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((item) => {
      const m = item.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
      if (m) return { name: m[1].trim(), detail: m[2].trim() };
      return { name: item, detail: "" };
    });

  return {
    sessions: sessions.length > 0 ? sessions : [{ time: "", title: "", location: "" }],
    passes: passes.length > 0 ? passes : [{ name: "", detail: "" }],
  };
}

function serializeScheduleCfg(sessions: SessionRow[], passes: PassRow[]): string {
  const left = sessions
    .filter((s) => s.time.trim() || s.title.trim())
    .map((s) => {
      const head = [s.time.trim(), s.title.trim()].filter(Boolean).join(" ");
      return s.location.trim() ? `${head} (${s.location.trim()})` : head;
    })
    .join(" ; ");
  const right = passes
    .filter((p) => p.name.trim())
    .map((p) => (p.detail.trim() ? `${p.name.trim()} (${p.detail.trim()})` : p.name.trim()))
    .join(" ; ");
  if (!left && !right) return "";
  return right ? `${left} || ${right}` : left;
}

function ScheduleForm({ cfg, onChange }: { cfg: string; onChange: (c: string) => void }) {
  const [st, setSt] = useState(() => parseScheduleCfg(cfg));
  const lastEmitted = useRef(cfg);

  useEffect(() => {
    if (cfg !== lastEmitted.current) {
      lastEmitted.current = cfg;
      setSt(parseScheduleCfg(cfg));
    }
  }, [cfg]);

  const update = (sessions: SessionRow[], passes: PassRow[]) => {
    const safeSessions =
      sessions.length > 0 ? sessions : [{ time: "", title: "", location: "" }];
    const safePasses = passes.length > 0 ? passes : [{ name: "", detail: "" }];
    setSt({ sessions: safeSessions, passes: safePasses });
    const serialized = serializeScheduleCfg(safeSessions, safePasses);
    lastEmitted.current = serialized;
    onChange(serialized);
  };

  return (
    <div className="space-y-3 pt-1">
      <div className="space-y-1">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          Agenda Sessions (24h HH:MM)
        </div>
        {st.sessions.map((s, i) => (
          <div
            key={i}
            className="grid grid-cols-1 items-start gap-2 sm:grid-cols-[105px_1.2fr_1fr_auto]"
          >
            <FloatingLabelInput
              label="Time *"
              hint="18:00"
              tooltip="Strict 24-hour format (00:00 to 23:59)."
              maxLength={5}
              value={s.time}
              error={validateStrictTime(s.time)}
              onChange={(e) => {
                const cleaned = e.target.value.replace(/[^0-9:]/g, "").slice(0, 5);
                update(
                  st.sessions.map((x, idx) => (idx === i ? { ...x, time: cleaned } : x)),
                  st.passes
                );
              }}
            />
            <FloatingLabelInput
              label="Session title"
              hint="e.g. Opening Demos"
              value={s.title}
              onChange={(e) =>
                update(
                  st.sessions.map((x, idx) => (idx === i ? { ...x, title: e.target.value } : x)),
                  st.passes
                )
              }
            />
            <FloatingLabelInput
              label="Location"
              hint="e.g. Main Stage"
              tooltip="Optional stage, room, or hall name."
              value={s.location}
              onChange={(e) =>
                update(
                  st.sessions.map((x, idx) =>
                    idx === i ? { ...x, location: e.target.value } : x
                  ),
                  st.passes
                )
              }
            />
            <button
              type="button"
              onClick={() =>
                update(
                  st.sessions.filter((_, idx) => idx !== i),
                  st.passes
                )
              }
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-500 transition hover:border-red-500/40 hover:bg-zinc-900 hover:text-red-400"
              aria-label="Remove session"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        {st.sessions.length < 8 && (
          <button
            type="button"
            onClick={() =>
              update([...st.sessions, { time: "", title: "", location: "" }], st.passes)
            }
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 transition hover:text-emerald-300"
          >
            <Plus className="h-3.5 w-3.5" /> Add session
          </button>
        )}
      </div>

      <div className="space-y-1 border-t border-zinc-800/80 pt-3">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          Passes &amp; Tracks
        </div>
        {st.passes.map((p, i) => (
          <div
            key={i}
            className="grid grid-cols-1 items-start gap-2 sm:grid-cols-[1fr_1.2fr_auto]"
          >
            <FloatingLabelInput
              label="Pass name"
              hint="e.g. General Admission"
              value={p.name}
              onChange={(e) =>
                update(
                  st.sessions,
                  st.passes.map((x, idx) => (idx === i ? { ...x, name: e.target.value } : x))
                )
              }
            />
            <FloatingLabelInput
              label="Details"
              hint="e.g. Free RSVP"
              tooltip="Optional short note shown in parentheses next to the pass."
              value={p.detail}
              onChange={(e) =>
                update(
                  st.sessions,
                  st.passes.map((x, idx) => (idx === i ? { ...x, detail: e.target.value } : x))
                )
              }
            />
            <button
              type="button"
              onClick={() =>
                update(
                  st.sessions,
                  st.passes.filter((_, idx) => idx !== i)
                )
              }
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-500 transition hover:border-red-500/40 hover:bg-zinc-900 hover:text-red-400"
              aria-label="Remove pass"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        {st.passes.length < 6 && (
          <button
            type="button"
            onClick={() => update(st.sessions, [...st.passes, { name: "", detail: "" }])}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 transition hover:text-emerald-300"
          >
            <Plus className="h-3.5 w-3.5" /> Add pass
          </button>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* HeroForm: local structured state + concise labels & tooltips               */
/* -------------------------------------------------------------------------- */
interface HeroState {
  headline: string;
  subtitle: string;
  ctaLabel: string;
  ctaURL: string;
  status: string;
  imgURL: string;
}

function parseHeroCfg(cfg: string): HeroState {
  if (!cfg) {
    return { headline: "", subtitle: "", ctaLabel: "", ctaURL: "", status: "", imgURL: "" };
  }
  const parts = cfg.split("::").map((p) => p.trim());
  const headline = parts[0] || "";
  const subtitle = parts[1] || "";
  let ctaLabel = "";
  let ctaURL = "";
  let status = "";
  let imgURL = "";
  for (let i = 2; i < parts.length; i++) {
    const p = parts[i];
    if (p.startsWith("img=")) imgURL = p.slice(4);
    else if (p.includes("=https://") || p.includes("=http://")) {
      const eq = p.indexOf("=");
      ctaLabel = p.slice(0, eq).trim();
      ctaURL = p.slice(eq + 1).trim();
    } else if (p) {
      status = p;
    }
  }
  return { headline, subtitle, ctaLabel, ctaURL, status, imgURL };
}

function serializeHeroCfg(st: HeroState): string {
  const h = st.headline.trim();
  const sub = st.subtitle.trim();
  const cl = st.ctaLabel.trim();
  const cu = st.ctaURL.trim();
  const badge = st.status.trim();
  const img = st.imgURL.trim();
  if (!h && !sub && !cl && !cu && !badge && !img) return "";
  const out = [h];
  if (sub || (cl && cu) || badge || img) out.push(sub);
  if (cl && cu) out.push(`${cl}=${cu}`);
  if (badge) out.push(badge);
  if (img) out.push(`img=${img}`);
  return out.join(" :: ");
}

function HeroForm({ cfg, onChange }: { cfg: string; onChange: (c: string) => void }) {
  const [st, setSt] = useState<HeroState>(() => parseHeroCfg(cfg));
  const lastEmitted = useRef(cfg);

  useEffect(() => {
    if (cfg !== lastEmitted.current) {
      lastEmitted.current = cfg;
      setSt(parseHeroCfg(cfg));
    }
  }, [cfg]);

  const update = (patch: Partial<HeroState>) => {
    const next = { ...st, ...patch };
    setSt(next);
    const serialized = serializeHeroCfg(next);
    lastEmitted.current = serialized;
    onChange(serialized);
  };

  return (
    <div className="grid grid-cols-1 gap-x-3 gap-y-1 pt-1 sm:grid-cols-2">
      <FloatingLabelInput
        label="Headline"
        hint="e.g. Hello! I'm Ada"
        value={st.headline}
        onChange={(e) => update({ headline: e.target.value })}
      />
      <FloatingLabelInput
        label="Status badge"
        hint="e.g. 🟢 Available for work"
        tooltip="Optional short status pill shown below your headline."
        value={st.status}
        onChange={(e) => update({ status: e.target.value })}
      />
      <FloatingLabelInput
        containerClassName="sm:col-span-2"
        label="Subtitle"
        hint="Short pitch or overview..."
        value={st.subtitle}
        onChange={(e) => update({ subtitle: e.target.value })}
      />
      <FloatingLabelInput
        label="CTA Label"
        hint="e.g. GitHub Repo"
        tooltip="Optional button text paired with a CTA URL."
        value={st.ctaLabel}
        onChange={(e) => update({ ctaLabel: e.target.value })}
      />
      <FloatingLabelInput
        label="CTA URL"
        hint="https://github.com/..."
        tooltip="Must be a valid https:// link."
        value={st.ctaURL}
        error={validateRealHttpsURL(st.ctaURL)}
        onChange={(e) => update({ ctaURL: stripSpaces(e.target.value) })}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* LinksForm: 2-column same-line inputs with strict URL validation            */
/* -------------------------------------------------------------------------- */
interface LinkRow {
  label: string;
  url: string;
}

function parseLinksCfg(cfg: string): LinkRow[] {
  if (!cfg.trim()) return [{ label: "", url: "" }];
  return cfg.split(";").map((pair) => {
    const eq = pair.indexOf("=");
    return eq >= 0
      ? { label: pair.slice(0, eq).trim(), url: pair.slice(eq + 1).trim() }
      : { label: pair.trim(), url: "" };
  });
}

function serializeLinksCfg(rows: LinkRow[]): string {
  const nonEmpty = rows.filter((r) => r.label.trim() || r.url.trim());
  if (nonEmpty.length === 0) return "";
  return nonEmpty.map((r) => `${r.label.trim()}=${r.url.trim()}`).join(" ; ");
}

function LinksForm({ cfg, onChange }: { cfg: string; onChange: (c: string) => void }) {
  const [rows, setRows] = useState<LinkRow[]>(() => parseLinksCfg(cfg));
  const lastEmitted = useRef(cfg);

  useEffect(() => {
    if (cfg !== lastEmitted.current) {
      lastEmitted.current = cfg;
      setRows(parseLinksCfg(cfg));
    }
  }, [cfg]);

  const update = (next: LinkRow[]) => {
    const safeNext = next.length > 0 ? next : [{ label: "", url: "" }];
    setRows(safeNext);
    const serialized = serializeLinksCfg(safeNext);
    lastEmitted.current = serialized;
    onChange(serialized);
  };

  return (
    <div className="space-y-1 pt-1">
      {rows.map((r, i) => (
        <div
          key={i}
          className="grid grid-cols-1 items-start gap-2.5 sm:grid-cols-[1fr_1.4fr_auto]"
        >
          <FloatingLabelInput
            label="Link text"
            hint="e.g. GitHub"
            value={r.label}
            onChange={(e) =>
              update(rows.map((x, idx) => (idx === i ? { ...x, label: e.target.value } : x)))
            }
          />
          <FloatingLabelInput
            label="Link URL"
            hint="https://github.com/..."
            value={r.url}
            error={validateRealHttpsURL(r.url, true)}
            onChange={(e) =>
              update(
                rows.map((x, idx) => (idx === i ? { ...x, url: stripSpaces(e.target.value) } : x))
              )
            }
          />
          <button
            type="button"
            onClick={() => update(rows.filter((_, idx) => idx !== i))}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-500 transition hover:border-red-500/40 hover:bg-zinc-900 hover:text-red-400"
            title="Remove link"
            aria-label="Remove link"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ))}
      {rows.length < 8 && (
        <button
          type="button"
          onClick={() => update([...rows, { label: "", url: "" }])}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 transition hover:text-emerald-300"
        >
          <Plus className="h-3.5 w-3.5" /> Add link
        </button>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* DonateForm: short crisp labels + tooltips (never covers input values!)     */
/* -------------------------------------------------------------------------- */
function parseDonateCfg(cfg: string) {
  let amounts = "";
  let goal = "";
  let label = "";
  let beneficiary = "";
  for (const part of cfg.split(";")) {
    const p = part.trim();
    if (p.startsWith("amounts=")) amounts = p.slice(8).trim();
    else if (p.startsWith("goal=")) goal = p.slice(5).trim();
    else if (p.startsWith("label=")) label = p.slice(6).trim();
    else if (p.startsWith("beneficiary=")) beneficiary = p.slice(12).trim();
  }
  return { amounts, goal, label, beneficiary };
}

function DonateForm({
  kind,
  cfg,
  onChange,
}: {
  kind: "donate" | "tipjar";
  cfg: string;
  onChange: (c: string) => void;
}) {
  const [st, setSt] = useState(() => parseDonateCfg(cfg));
  const lastEmitted = useRef(cfg);

  useEffect(() => {
    if (cfg !== lastEmitted.current) {
      lastEmitted.current = cfg;
      setSt(parseDonateCfg(cfg));
    }
  }, [cfg]);

  const update = (patch: Partial<typeof st>) => {
    const next = { ...st, ...patch };
    setSt(next);
    const segs: string[] = [];
    if (next.amounts.trim()) segs.push(`amounts=${next.amounts.replace(/\s+/g, "")}`);
    if (next.goal.trim()) segs.push(`goal=${next.goal.trim()}`);
    if (next.label.trim()) segs.push(`label=${next.label.trim()}`);
    if (next.beneficiary.trim()) segs.push(`beneficiary=${next.beneficiary.trim()}`);
    const serialized = segs.join(" ; ");
    lastEmitted.current = serialized;
    onChange(serialized);
  };

  const amountsErr =
    st.amounts.trim() && !/^\s*\d+(\s*,\s*\d+){0,2}\s*$/.test(st.amounts)
      ? "Enter 1–3 positive whole numbers (e.g. 1, 5)."
      : undefined;

  const goalErr =
    st.goal.trim() && !/^\d+$/.test(st.goal.trim())
      ? "Goal must be a positive whole number."
      : undefined;

  const beneficiaryErr =
    st.beneficiary.trim() && !/^g1[a-z0-9]{38}$/.test(st.beneficiary.trim())
      ? "Enter a valid Gno address (starts with g1, 40 chars)."
      : undefined;

  return (
    <div className="grid grid-cols-1 gap-x-3 gap-y-1 pt-1 sm:grid-cols-2">
      <FloatingLabelInput
        label="Amounts (GNOT)"
        hint="e.g. 1, 5, 10"
        tooltip="1–3 comma-separated preset GNOT amounts shown as quick buttons."
        value={st.amounts}
        error={amountsErr}
        onChange={(e) => update({ amounts: e.target.value })}
      />
      {(kind === "tipjar" || kind === "donate") && (
        <>
          <FloatingLabelInput
            label="Funding goal"
            hint="e.g. 50"
            tooltip="Optional GNOT target. Once reached, the contract automatically caps further contributions."
            value={st.goal}
            error={goalErr}
            onChange={(e) => update({ goal: stripSpaces(e.target.value) })}
          />
          <FloatingLabelInput
            label="Headline"
            hint="e.g. Community Treasury Sprint"
            tooltip="Optional headline displayed above the funding progress bar (defaults to Funding Goal)."
            value={st.label}
            onChange={(e) => update({ label: e.target.value })}
          />
          <FloatingLabelInput
            label="Payout wallet"
            hint="g1..."
            tooltip="Optional Gno address that receives escrowed funds automatically once the goal is met (defaults to your wallet)."
            value={st.beneficiary}
            error={beneficiaryErr}
            onChange={(e) => update({ beneficiary: stripSpaces(e.target.value) })}
          />
        </>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* RoadmapForm: MorphSelect status + local state milestone descriptions       */
/* -------------------------------------------------------------------------- */
interface RoadmapRow {
  status: string;
  text: string;
}

function parseRoadmapCfg(cfg: string): RoadmapRow[] {
  if (!cfg.trim()) return [{ status: "planned", text: "" }];
  return cfg.split(";").map((item) => {
    const m = item.trim().match(/^\[(done|active|goal|planned)\]\s*(.*)$/i);
    return m ? { status: m[1].toLowerCase(), text: m[2] } : { status: "planned", text: item.trim() };
  });
}

function RoadmapForm({ cfg, onChange }: { cfg: string; onChange: (c: string) => void }) {
  const [rows, setRows] = useState<RoadmapRow[]>(() => parseRoadmapCfg(cfg));
  const lastEmitted = useRef(cfg);

  useEffect(() => {
    if (cfg !== lastEmitted.current) {
      lastEmitted.current = cfg;
      setRows(parseRoadmapCfg(cfg));
    }
  }, [cfg]);

  const update = (next: RoadmapRow[]) => {
    const safeNext = next.length > 0 ? next : [{ status: "planned", text: "" }];
    setRows(safeNext);
    const nonEmpty = safeNext.filter((r) => r.text.trim());
    const serialized = nonEmpty.map((r) => `[${r.status}] ${r.text.trim()}`).join(" ; ");
    lastEmitted.current = serialized;
    onChange(serialized);
  };

  return (
    <div className="space-y-1 pt-1">
      {rows.map((r, i) => (
        <div key={i} className="grid grid-cols-1 items-start gap-2.5 sm:grid-cols-[120px_1fr_auto]">
          <MorphSelect
            value={r.status}
            onValueChange={(val) =>
              update(rows.map((x, idx) => (idx === i ? { ...x, status: val } : x)))
            }
          >
            <MorphSelectTrigger>
              <MorphSelectValue placeholder="Status" />
            </MorphSelectTrigger>
            <MorphSelectContent>
              <MorphSelectItem value="done">Done</MorphSelectItem>
              <MorphSelectItem value="active">Active</MorphSelectItem>
              <MorphSelectItem value="goal">Goal</MorphSelectItem>
              <MorphSelectItem value="planned">Planned</MorphSelectItem>
            </MorphSelectContent>
          </MorphSelect>
          <FloatingLabelInput
            label="Milestone"
            hint="e.g. Launch on Onyx testnet"
            value={r.text}
            onChange={(e) =>
              update(rows.map((x, idx) => (idx === i ? { ...x, text: e.target.value } : x)))
            }
          />
          <button
            type="button"
            onClick={() => update(rows.filter((_, idx) => idx !== i))}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-500 transition hover:border-red-500/40 hover:bg-zinc-900 hover:text-red-400"
            aria-label="Remove milestone"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ))}
      {rows.length < 10 && (
        <button
          type="button"
          onClick={() => update([...rows, { status: "planned", text: "" }])}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 transition hover:text-emerald-300"
        >
          <Plus className="h-3.5 w-3.5" /> Add milestone
        </button>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* PairListForm (FAQ / Services): local state so spaces work freely           */
/* -------------------------------------------------------------------------- */
interface PairRow {
  q: string;
  a: string;
}

function parsePairsCfg(cfg: string): PairRow[] {
  if (!cfg.trim()) return [{ q: "", a: "" }];
  return cfg.split(";").map((item) => {
    const [q, ...rest] = item.split("::");
    return { q: (q || "").trim(), a: rest.join("::").trim() };
  });
}

function PairListForm({
  kind,
  cfg,
  onChange,
}: {
  kind: "faq" | "services";
  cfg: string;
  onChange: (c: string) => void;
}) {
  const [rows, setRows] = useState<PairRow[]>(() => parsePairsCfg(cfg));
  const lastEmitted = useRef(cfg);

  useEffect(() => {
    if (cfg !== lastEmitted.current) {
      lastEmitted.current = cfg;
      setRows(parsePairsCfg(cfg));
    }
  }, [cfg]);

  const sanitizePairField = (val: string) =>
    val.replace(/::/g, ":").replace(/;/g, ",").replace(/\r?\n/g, " ").trim();

  const hasReservedDelim = rows.some(
    (r) => r.q.includes(";") || r.q.includes("::") || r.a.includes(";") || r.a.includes("::")
  );

  const update = (next: PairRow[]) => {
    const safeNext = next.length > 0 ? next : [{ q: "", a: "" }];
    setRows(safeNext);
    const nonEmpty = safeNext.filter((r) => r.q.trim() || r.a.trim());
    const serialized = nonEmpty
      .map((r) => `${sanitizePairField(r.q)} :: ${sanitizePairField(r.a)}`)
      .join(" ; ");
    lastEmitted.current = serialized;
    onChange(serialized);
  };

  return (
    <div className="space-y-2.5 pt-1">
      {rows.map((r, i) => (
        <div
          key={i}
          className="space-y-1.5 rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-3"
        >
          <div className="grid grid-cols-[1fr_auto] items-start gap-2">
            <FloatingLabelInput
              label={kind === "faq" ? "Question" : "Title"}
              hint={kind === "faq" ? "e.g. Do I need GNOT?" : "e.g. Smart Contract Architecture"}
              value={r.q}
              onChange={(e) =>
                update(rows.map((x, idx) => (idx === i ? { ...x, q: e.target.value } : x)))
              }
            />
            <button
              type="button"
              onClick={() => update(rows.filter((_, idx) => idx !== i))}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-500 transition hover:border-red-500/40 hover:bg-zinc-900 hover:text-red-400"
              aria-label="Remove item"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
          <FloatingLabelTextarea
            rows={2}
            label={kind === "faq" ? "Answer" : "Description"}
            hint={
              kind === "faq"
                ? "e.g. Grab free testnet GNOT from the faucet."
                : "Short summary..."
            }
            value={r.a}
            onChange={(e) =>
              update(
                rows.map((x, idx) =>
                  idx === i ? { ...x, a: e.target.value.replace(/\r?\n/g, " ") } : x
                )
              )
            }
          />
        </div>
      ))}
      {hasReservedDelim && (
        <p className="px-1 text-[11px] text-amber-300/90">
          Note: semicolons (;) and double colons (::) are automatically converted to commas/colons so your Croftfile stays valid.
        </p>
      )}
      <button
        type="button"
        onClick={() => update([...rows, { q: "", a: "" }])}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 transition hover:text-emerald-300"
      >
        <Plus className="h-3.5 w-3.5" /> Add {kind === "faq" ? "Q&A" : "item"}
      </button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* CalloutForm: MorphSelect strictly (tip | info | warning) matching on-chain */
/* -------------------------------------------------------------------------- */
function parseCalloutCfg(cfg: string) {
  const [toneRaw, ...rest] = cfg.split("::");
  const norm = toneRaw.trim().toLowerCase();
  const tone = norm === "info" || norm === "tip" || norm === "warning" ? norm : "tip";
  const msg = rest.length > 0 ? rest.join("::").trim() : cfg.trim() === "tip ::" ? "" : cfg.trim();
  return { tone, msg };
}

function CalloutForm({ cfg, onChange }: { cfg: string; onChange: (c: string) => void }) {
  const [st, setSt] = useState(() => parseCalloutCfg(cfg));
  const lastEmitted = useRef(cfg);

  useEffect(() => {
    if (cfg !== lastEmitted.current) {
      lastEmitted.current = cfg;
      setSt(parseCalloutCfg(cfg));
    }
  }, [cfg]);

  const update = (patch: Partial<typeof st>) => {
    const next = { ...st, ...patch };
    setSt(next);
    const serialized = next.msg.trim() ? `${next.tone} :: ${next.msg.trim()}` : `${next.tone} :: `;
    lastEmitted.current = serialized;
    onChange(serialized);
  };

  return (
    <div className="grid grid-cols-1 items-start gap-2.5 pt-1 sm:grid-cols-[120px_1fr]">
      <MorphSelect value={st.tone} onValueChange={(val) => update({ tone: val })}>
        <MorphSelectTrigger>
          <MorphSelectValue placeholder="Style" />
        </MorphSelectTrigger>
        <MorphSelectContent>
          <MorphSelectItem value="tip">Tip</MorphSelectItem>
          <MorphSelectItem value="info">Info</MorphSelectItem>
          <MorphSelectItem value="warning">Warning</MorphSelectItem>
        </MorphSelectContent>
      </MorphSelect>
      <FloatingLabelInput
        label="Announcement"
        hint="e.g. Submissions close 18 Dec 2026!"
        value={st.msg}
        onChange={(e) => update({ msg: e.target.value })}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* CodeForm: local state so spaces work freely                                */
/* -------------------------------------------------------------------------- */
const CODE_LANGUAGES: { id: string; label: string }[] = [
  { id: "go", label: "Go / Gno" },
  { id: "sh", label: "Shell (sh)" },
  { id: "ts", label: "TypeScript" },
  { id: "js", label: "JavaScript" },
  { id: "py", label: "Python" },
  { id: "rust", label: "Rust" },
  { id: "sol", label: "Solidity" },
  { id: "json", label: "JSON" },
  { id: "toml", label: "TOML" },
  { id: "md", label: "Markdown" },
  { id: "text", label: "Plain text" },
];

function decodeCodeBody(raw: string): string {
  return raw.replace(/\\n/g, "\n").replace(/\\t/g, "\t");
}

function encodeCodeBody(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\n/g, "\\n")
    .replace(/\t/g, "\\t");
}

function parseCodeCfg(cfg: string): { lang: string; body: string } {
  const hasSep = cfg.includes("::");
  const [langRaw, ...rest] = cfg.split("::");
  const rawLang = hasSep ? langRaw.trim().toLowerCase() : "go";
  const rawBody = hasSep ? rest.join("::").trim() : cfg.trim();
  return {
    lang: rawLang || "go",
    body: decodeCodeBody(rawBody),
  };
}

function CodeForm({ cfg, onChange }: { cfg: string; onChange: (c: string) => void }) {
  const [st, setSt] = useState(() => parseCodeCfg(cfg));
  const lastEmitted = useRef(cfg);

  useEffect(() => {
    if (cfg !== lastEmitted.current) {
      lastEmitted.current = cfg;
      setSt(parseCodeCfg(cfg));
    }
  }, [cfg]);

  const update = (patch: Partial<typeof st>) => {
    const next = { ...st, ...patch };
    setSt(next);
    const encoded = encodeCodeBody(next.body.trim());
    const serialized = encoded
      ? `${next.lang.trim() || "go"} :: ${encoded}`
      : "";
    lastEmitted.current = serialized;
    onChange(serialized);
  };

  const hasCustomLang =
    st.lang && !CODE_LANGUAGES.some((l) => l.id === st.lang);

  return (
    <div className="space-y-2.5 pt-1">
      <div className="w-full sm:w-48">
        <MorphSelect
          value={st.lang || "go"}
          onValueChange={(lang) => update({ lang })}
        >
          <MorphSelectTrigger>
            <MorphSelectValue placeholder="Language" />
          </MorphSelectTrigger>
          <MorphSelectContent>
            {CODE_LANGUAGES.map((l) => (
              <MorphSelectItem key={l.id} value={l.id}>
                {l.label}
              </MorphSelectItem>
            ))}
            {hasCustomLang && (
              <MorphSelectItem value={st.lang}>{st.lang}</MorphSelectItem>
            )}
          </MorphSelectContent>
        </MorphSelect>
      </div>
      <FloatingLabelTextarea
        rows={4}
        label="Code snippet"
        hint="func Apply(tx Tx) error { ... }"
        tooltip="Supports multi-line snippets (newlines encode cleanly for on-chain Croftfiles)."
        className="font-mono text-xs leading-relaxed"
        value={st.body}
        onChange={(e) => update({ body: e.target.value })}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* ShowcaseForm (Selected Works / Showcase): structured rows with add/remove  */
/* -------------------------------------------------------------------------- */
const SHOWCASE_STATUSES = [
  { id: "", label: "No status" },
  { id: "live", label: "Live" },
  { id: "active", label: "Active" },
  { id: "beta", label: "Beta" },
  { id: "wip", label: "In progress" },
  { id: "core", label: "Core" },
  { id: "v1.0", label: "v1.0" },
  { id: "archived", label: "Archived" },
] as const;

interface ShowcaseRow {
  title: string;
  url: string;
  status: string;
  desc: string;
}

function parseShowcaseCfg(cfg: string): ShowcaseRow[] {
  if (!cfg.trim()) return [{ title: "", url: "", status: "", desc: "" }];
  const rows = cfg
    .split(";")
    .map((raw) => raw.trim())
    .filter(Boolean)
    .map((item) => {
      const parts = item.split("|").map((x) => x.trim());
      const head = parts[0] || "";
      const eq = head.indexOf("=");
      const title = eq >= 0 ? head.slice(0, eq).trim() : head;
      const url = eq >= 0 ? head.slice(eq + 1).trim() : "";
      const status = parts[1] || "";
      const desc = parts.slice(2).filter((f) => !f.startsWith("img=")).join(" | ");
      return { title, url, status, desc };
    });
  return rows.length > 0 ? rows : [{ title: "", url: "", status: "", desc: "" }];
}

function serializeShowcaseRows(rows: ShowcaseRow[]): string {
  const clean = (s: string) => s.replace(/[;|]/g, "").trim();
  const filled = rows.filter(
    (r) => r.title.trim() || r.url.trim() || r.status.trim() || r.desc.trim()
  );
  if (filled.length === 0) return "";
  return filled
    .map((r) => {
      const title = clean(r.title).replace(/=/g, "");
      const url = clean(r.url);
      const status = clean(r.status);
      const desc = clean(r.desc);
      const base = `${title}=${url}`;
      if (desc) return `${base} | ${status} | ${desc}`;
      if (status) return `${base} | ${status}`;
      return base;
    })
    .join(" ; ");
}

function ShowcaseForm({
  pageType,
  cfg,
  onChange,
}: {
  pageType: PageType;
  cfg: string;
  onChange: (c: string) => void;
}) {
  const [rows, setRows] = useState<ShowcaseRow[]>(() => parseShowcaseCfg(cfg));
  const lastEmitted = useRef(cfg);

  useEffect(() => {
    if (cfg !== lastEmitted.current) {
      lastEmitted.current = cfg;
      setRows(parseShowcaseCfg(cfg));
    }
  }, [cfg]);

  const update = (next: ShowcaseRow[]) => {
    const safe =
      next.length > 0 ? next : [{ title: "", url: "", status: "", desc: "" }];
    setRows(safe);
    const out = serializeShowcaseRows(safe);
    lastEmitted.current = out;
    onChange(out);
  };

  const itemNoun = pageType === "portfolio" ? "work" : "item";

  return (
    <div className="space-y-3 pt-1">
      {rows.map((r, i) => (
        <div
          key={i}
          className="space-y-1 rounded-lg border border-zinc-800/80 bg-zinc-950/60 p-3"
        >
          <div className="grid grid-cols-1 items-start gap-2.5 sm:grid-cols-[1.3fr_0.9fr_auto]">
            <FloatingLabelInput
              label={pageType === "portfolio" ? "Work title" : "Title"}
              hint="e.g. Croft Platform"
              value={r.title}
              onChange={(e) =>
                update(
                  rows.map((x, idx) =>
                    idx === i ? { ...x, title: e.target.value } : x
                  )
                )
              }
            />
            <MorphSelect
              value={r.status || ""}
              onValueChange={(status) =>
                update(
                  rows.map((x, idx) =>
                    idx === i ? { ...x, status } : x
                  )
                )
              }
            >
              <MorphSelectTrigger>
                <MorphSelectValue placeholder="Status" />
              </MorphSelectTrigger>
              <MorphSelectContent>
                {SHOWCASE_STATUSES.map((st) => (
                  <MorphSelectItem key={st.id || "none"} value={st.id}>
                    {st.label}
                  </MorphSelectItem>
                ))}
                {r.status &&
                  !SHOWCASE_STATUSES.some((st) => st.id === r.status) && (
                    <MorphSelectItem value={r.status}>
                      {r.status}
                    </MorphSelectItem>
                  )}
              </MorphSelectContent>
            </MorphSelect>
            <button
              type="button"
              onClick={() => update(rows.filter((_, idx) => idx !== i))}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-500 transition hover:border-red-500/40 hover:bg-zinc-900 hover:text-red-400"
              title={`Remove ${itemNoun}`}
              aria-label={`Remove ${itemNoun} ${i + 1}`}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
          <FloatingLabelInput
            label="Link URL"
            hint="https://... or /r/nym-croft001/croft/v1"
            tooltip="Required https:// URL or on-chain Gno realm path (/r/...)."
            value={r.url}
            error={validateRealHttpsURL(r.url, true)}
            onChange={(e) =>
              update(
                rows.map((x, idx) =>
                  idx === i ? { ...x, url: stripSpaces(e.target.value) } : x
                )
              )
            }
          />
          <FloatingLabelInput
            label="Description"
            hint="Short description of what you built..."
            value={r.desc}
            onChange={(e) =>
              update(
                rows.map((x, idx) =>
                  idx === i ? { ...x, desc: e.target.value } : x
                )
              )
            }
          />
        </div>
      ))}
      {rows.length < 6 && (
        <button
          type="button"
          onClick={() =>
            update([...rows, { title: "", url: "", status: "", desc: "" }])
          }
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 transition hover:text-emerald-300"
        >
          <Plus className="h-3.5 w-3.5" /> Add {itemNoun} ({rows.length}/6)
        </button>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Main WidgetForm Router                                                     */
/* -------------------------------------------------------------------------- */

/* -------------------------------------------------------------------------- */
/* ExperienceForm: Structured two-section rows (Work Experience + Awards)     */
/* -------------------------------------------------------------------------- */
function parseExperienceCfg(cfg: string): { work: string[]; awards: string[] } {
  const [leftRaw = "", rightRaw = ""] = cfg.split("||");
  const work = leftRaw
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);
  const awards = rightRaw
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    work: work.length > 0 ? work : [""],
    awards: awards.length > 0 ? awards : [""],
  };
}

function ExperienceForm({
  cfg,
  onChange,
}: {
  cfg: string;
  onChange: (c: string) => void;
}) {
  const [st, setSt] = useState(() => parseExperienceCfg(cfg));
  const lastEmitted = useRef(cfg);

  useEffect(() => {
    if (cfg !== lastEmitted.current) {
      lastEmitted.current = cfg;
      setSt(parseExperienceCfg(cfg));
    }
  }, [cfg]);

  const cleanSeg = (s: string) =>
    s.replace(/\|\|/g, "/").replace(/;/g, ",").replace(/\r?\n/g, " ").trim();

  const emit = (next: { work: string[]; awards: string[] }) => {
    const safeWork = next.work.length > 0 ? next.work : [""];
    const safeAwards = next.awards.length > 0 ? next.awards : [""];
    setSt({ work: safeWork, awards: safeAwards });
    const wList = safeWork.map(cleanSeg).filter(Boolean);
    const aList = safeAwards.map(cleanSeg).filter(Boolean);
    const serialized =
      aList.length > 0
        ? `${wList.join(" ; ")} || ${aList.join(" ; ")}`
        : wList.join(" ; ");
    lastEmitted.current = serialized;
    onChange(serialized);
  };

  return (
    <div className="space-y-4 pt-1">
      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          Working Experience
        </div>
        {st.work.map((role, i) => (
          <div key={i} className="flex items-start gap-2">
            <FloatingLabelInput
              containerClassName="flex-1"
              label={`Role ${i + 1}`}
              hint="e.g. Lead Gno Builder @ Croft (2025 – Present)"
              value={role}
              onChange={(e) =>
                emit({
                  ...st,
                  work: st.work.map((x, idx) => (idx === i ? e.target.value : x)),
                })
              }
            />
            <button
              type="button"
              onClick={() =>
                emit({ ...st, work: st.work.filter((_, idx) => idx !== i) })
              }
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-500 transition hover:border-red-500/40 hover:bg-zinc-900 hover:text-red-400"
              aria-label="Remove role"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() => emit({ ...st, work: [...st.work, ""] })}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 transition hover:text-emerald-300"
        >
          <Plus className="h-3.5 w-3.5" /> Add role
        </button>
      </div>

      <div className="space-y-1.5 border-t border-zinc-800/80 pt-3">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
          Awards &amp; Highlights (optional)
        </div>
        {st.awards.map((aw, i) => (
          <div key={i} className="flex items-start gap-2">
            <FloatingLabelInput
              containerClassName="flex-1"
              label={`Award ${i + 1}`}
              hint="e.g. Gnome Tavern Finalist (2026)"
              value={aw}
              onChange={(e) =>
                emit({
                  ...st,
                  awards: st.awards.map((x, idx) => (idx === i ? e.target.value : x)),
                })
              }
            />
            <button
              type="button"
              onClick={() =>
                emit({ ...st, awards: st.awards.filter((_, idx) => idx !== i) })
              }
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-500 transition hover:border-red-500/40 hover:bg-zinc-900 hover:text-red-400"
              aria-label="Remove award"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() => emit({ ...st, awards: [...st.awards, ""] })}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 transition hover:text-emerald-300"
        >
          <Plus className="h-3.5 w-3.5" /> Add award
        </button>
      </div>
    </div>
  );
}

export default function WidgetForm({ slot, pageType, onChange, slotError }: Props) {
  const { kind, cfg } = slot;

  const renderInner = () => {
    if (kind === "feed") {
      return (
        <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/60 px-3 py-2.5 text-xs font-normal text-zinc-400">
          {pageType === "community"
            ? "On-chain Member Updates. Community pages auto-enable member posting on publish."
            : "On-chain Updates feed. Visitors can like and reply to your posts."}
        </div>
      );
    }
    if (kind === "rsvp") {
      let capVal = "";
      let titleVal = "";
      for (const part of cfg.split(";")) {
        const t = part.trim();
        if (t.startsWith("cap=")) capVal = t.slice(4).trim();
        else if (t.startsWith("title=")) titleVal = t.slice(6).trim();
      }
      const emitRsvp = (nextCap: string, nextTitle: string) => {
        const parts: string[] = [];
        if (nextCap.trim()) parts.push(`cap=${stripSpaces(nextCap)}`);
        if (nextTitle.trim()) parts.push(`title=${nextTitle.trim()}`);
        onChange(parts.join(" ; "));
      };
      const capNum = Number(capVal);
      const capErr =
        capVal && (Number.isNaN(capNum) || !Number.isInteger(capNum) || capNum < 1 || capNum > 500)
          ? "Capacity must be a whole number between 1 and 500."
          : undefined;
      return (
        <div className="grid grid-cols-1 gap-x-3 gap-y-1 pt-1 sm:grid-cols-2">
          <FloatingLabelInput
            type="number"
            min={1}
            max={500}
            label="Seat capacity"
            hint="50"
            tooltip="Max attendees (1–500, defaults to 50). Auto-opens RSVP in the same publish transaction."
            value={capVal}
            error={capErr}
            onChange={(e) => emitRsvp(e.target.value, titleVal)}
          />
          <FloatingLabelInput
            label="RSVP heading (optional)"
            hint="Defaults to page title"
            tooltip="Optional custom label shown on the Event RSVP card."
            value={titleVal}
            onChange={(e) => emitRsvp(capVal, e.target.value)}
          />
        </div>
      );
    }

    if (kind === "poll") return <PollForm cfg={cfg} onChange={onChange} />;
    if (kind === "schedule") return <ScheduleForm cfg={cfg} onChange={onChange} />;

    if (kind === "bio") {
      return (
        <FloatingLabelTextarea
          rows={3}
          label={pageType === "portfolio" ? "Bio" : "Intro"}
          hint="Tell visitors who you are or what this page is about..."
          value={cfg}
          error={slotError}
          onChange={(e) => onChange(e.target.value.replace(/\n/g, " "))}
        />
      );
    }

    if (kind === "hero") return <HeroForm cfg={cfg} onChange={onChange} />;
    if (kind === "links") return <LinksForm cfg={cfg} onChange={onChange} />;
    if (kind === "donate" || kind === "tipjar")
      return <DonateForm kind={kind} cfg={cfg} onChange={onChange} />;

    if (kind === "guestbook") {
      const maxMatch = cfg.match(/max=(\d+)/);
      const maxVal = maxMatch ? maxMatch[1] : "";
      const num = Number(maxVal);
      const maxErr =
        maxVal && (Number.isNaN(num) || num < 20 || num > 280)
          ? "Enter a value between 20 and 280 bytes."
          : undefined;
      return (
        <div className="pt-1">
          <FloatingLabelInput
            type="number"
            min={20}
            max={280}
            label="Max length"
            hint="200"
            tooltip="Maximum guestbook note length in bytes (20–280)."
            value={maxVal}
            error={maxErr}
            onChange={(e) => onChange(e.target.value ? `max=${stripSpaces(e.target.value)}` : "")}
          />
        </div>
      );
    }

    if (kind === "roadmap") return <RoadmapForm cfg={cfg} onChange={onChange} />;
    if (kind === "faq" || kind === "services")
      return <PairListForm kind={kind} cfg={cfg} onChange={onChange} />;
    if (kind === "callout") return <CalloutForm cfg={cfg} onChange={onChange} />;
    if (kind === "code") return <CodeForm cfg={cfg} onChange={onChange} />;
    if (kind === "showcase")
      return <ShowcaseForm pageType={pageType} cfg={cfg} onChange={onChange} />;
    if (kind === "experience") return <ExperienceForm cfg={cfg} onChange={onChange} />;

    const hints: Record<string, string> = {
      showcase: "Title=https://url | status | Short description ; Second=/r/ns/pkg | live | Desc",
      experience: "Role @ Org (2024 - Present) || Award or Highlight (2026)",
    };
    const labels: Record<string, string> = {
      showcase: pageType === "portfolio" ? "Selected Works" : "Showcase",
      experience: "Experience",
    };
    const isCommunity = isCommunityWidgetKind(kind);
    return (
      <div className="pt-1">
        <FloatingLabelTextarea
          rows={2}
          label={isCommunity ? `${formatCommunityWidgetName(kind)} config (optional override)` : labels[kind] || "Widget content"}
          hint={
            isCommunity
              ? "Leave blank to use default on-chain template, or override: Headline :: Subtitle :: Item 1 ; Item 2 :: CTA=https://..."
              : hints[kind] || "Enter widget details..."
          }
          value={cfg}
          error={slotError}
          onChange={(e) => onChange(e.target.value.replace(/\n/g, " "))}
        />
      </div>
    );
  };

  return (
    <div>
      {renderInner()}
      {kind !== "bio" && (
        <p
          role={slotError ? "alert" : undefined}
          aria-live="polite"
          className="mt-1 h-4 truncate px-1 text-[11px] font-normal leading-4 text-red-400"
        >
          {slotError || "\u00A0"}
        </p>
      )}
    </div>
  );
}
