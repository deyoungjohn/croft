"use client";

import React, { useEffect, useRef, useState } from "react";
import { WidgetSlot } from "@/lib/types";
import {
  FloatingLabelInput,
  FloatingLabelTextarea,
} from "@/components/spectrumui/floating-label-input";
import { Plus, Trash2 } from "lucide-react";

interface Props {
  slot: WidgetSlot;
  onChange: (cfg: string) => void;
  slotError?: string;
}

const stripSpaces = (v: string) => v.replace(/\s+/g, "");

function validateHttpsURL(val: string, allowRealmPath = false): string | undefined {
  const s = val.trim();
  if (!s) return undefined;
  if (allowRealmPath && s.startsWith("/r/")) return undefined;
  if (!s.startsWith("https://")) {
    return allowRealmPath ? "Must start with https:// or /r/" : "Must start with https://";
  }
  return undefined;
}

/* -------------------------------------------------------------------------- */
/* HeroForm: local structured state so spaces & CTA fields never clobber      */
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
        label="Status badge (optional)"
        hint="e.g. 🟢 Available for work"
        value={st.status}
        onChange={(e) => update({ status: e.target.value })}
      />
      <FloatingLabelInput
        containerClassName="sm:col-span-2"
        label="Subtitle / Pitch"
        hint="Short description of your space or work..."
        value={st.subtitle}
        onChange={(e) => update({ subtitle: e.target.value })}
      />
      <FloatingLabelInput
        label="CTA Button label (optional)"
        hint="e.g. GitHub Repo"
        value={st.ctaLabel}
        onChange={(e) => update({ ctaLabel: e.target.value })}
      />
      <FloatingLabelInput
        label="CTA URL (https://)"
        hint="https://github.com/..."
        value={st.ctaURL}
        error={validateHttpsURL(st.ctaURL)}
        onChange={(e) => update({ ctaURL: stripSpaces(e.target.value) })}
      />
      <FloatingLabelInput
        containerClassName="sm:col-span-2"
        label="Hero cover image URL (optional https://)"
        hint="https://..."
        value={st.imgURL}
        error={validateHttpsURL(st.imgURL)}
        onChange={(e) => update({ imgURL: stripSpaces(e.target.value) })}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* LinksForm: 2-column same-line inputs with local state (spaces in text OK)  */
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
            error={validateHttpsURL(r.url, true)}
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
/* DonateForm: local state so spaces work in Campaign headline & amounts      */
/* -------------------------------------------------------------------------- */
function parseDonateCfg(cfg: string) {
  let amounts = "";
  let goal = "";
  let label = "";
  for (const part of cfg.split(";")) {
    const p = part.trim();
    if (p.startsWith("amounts=")) amounts = p.slice(8).trim();
    else if (p.startsWith("goal=")) goal = p.slice(5).trim();
    else if (p.startsWith("label=")) label = p.slice(6).trim();
  }
  return { amounts, goal, label };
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
    if (kind === "tipjar" && next.goal.trim()) segs.push(`goal=${next.goal.trim()}`);
    if (kind === "tipjar" && next.label.trim()) segs.push(`label=${next.label.trim()}`);
    const serialized = segs.join(" ; ");
    lastEmitted.current = serialized;
    onChange(serialized);
  };

  const amountsErr =
    st.amounts.trim() &&
    !/^\s*\d+(\s*,\s*\d+){0,2}\s*$/.test(st.amounts)
      ? "Enter 1–3 positive whole numbers (e.g. 1, 5)."
      : undefined;

  const goalErr =
    st.goal.trim() && !/^\d+$/.test(st.goal.trim())
      ? "Goal must be a positive whole number."
      : undefined;

  return (
    <div className="grid grid-cols-1 gap-x-3 gap-y-1 pt-1 sm:grid-cols-2">
      <FloatingLabelInput
        label="Preset amounts in GNOT"
        hint="e.g. 1, 5"
        value={st.amounts}
        error={amountsErr}
        onChange={(e) => update({ amounts: e.target.value })}
      />
      {kind === "tipjar" && (
        <>
          <FloatingLabelInput
            label="Funding goal in GNOT (optional)"
            hint="e.g. 50"
            value={st.goal}
            error={goalErr}
            onChange={(e) => update({ goal: stripSpaces(e.target.value) })}
          />
          <FloatingLabelInput
            containerClassName="sm:col-span-2"
            label="Campaign headline (optional)"
            hint="e.g. Small Acts, Immense Change."
            value={st.label}
            onChange={(e) => update({ label: e.target.value })}
          />
        </>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* RoadmapForm: local state so spaces work freely in milestone descriptions   */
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
        <div key={i} className="grid grid-cols-1 items-start gap-2.5 sm:grid-cols-[110px_1fr_auto]">
          <select
            className="h-10 rounded-lg border border-input bg-zinc-950 px-2.5 text-xs font-semibold text-zinc-200 focus:border-emerald-500/70 focus:outline-none"
            value={r.status}
            onChange={(e) =>
              update(rows.map((x, idx) => (idx === i ? { ...x, status: e.target.value } : x)))
            }
          >
            <option value="done">done</option>
            <option value="active">active</option>
            <option value="goal">goal</option>
            <option value="planned">planned</option>
          </select>
          <FloatingLabelInput
            label="Milestone description"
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

  const update = (next: PairRow[]) => {
    const safeNext = next.length > 0 ? next : [{ q: "", a: "" }];
    setRows(safeNext);
    const nonEmpty = safeNext.filter((r) => r.q.trim() || r.a.trim());
    const serialized = nonEmpty.map((r) => `${r.q.trim()} :: ${r.a.trim()}`).join(" ; ");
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
            label={kind === "faq" ? "Question" : "Title"}
            hint={kind === "faq" ? "e.g. Do I need GNOT?" : "e.g. Smart Contract Architecture"}
            value={r.q}
            onChange={(e) =>
              update(rows.map((x, idx) => (idx === i ? { ...x, q: e.target.value } : x)))
            }
          />
          <FloatingLabelInput
            label={kind === "faq" ? "Answer" : "Description"}
            hint={
              kind === "faq"
                ? "e.g. Grab free testnet GNOT from the faucet."
                : "Short summary..."
            }
            value={r.a}
            onChange={(e) =>
              update(rows.map((x, idx) => (idx === i ? { ...x, a: e.target.value } : x)))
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
      ))}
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
/* CalloutForm & CodeForm: local state so spaces work freely                  */
/* -------------------------------------------------------------------------- */
function parseCalloutCfg(cfg: string) {
  const [toneRaw, ...rest] = cfg.split("::");
  const tone = ["tip", "note", "info", "warning", "caution"].includes(toneRaw.trim().toLowerCase())
    ? toneRaw.trim().toLowerCase()
    : "tip";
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
    <div className="grid grid-cols-1 items-start gap-2.5 pt-1 sm:grid-cols-[110px_1fr]">
      <select
        className="h-10 rounded-lg border border-input bg-zinc-950 px-2.5 text-xs font-semibold text-zinc-200 focus:border-emerald-500/70 focus:outline-none"
        value={st.tone}
        onChange={(e) => update({ tone: e.target.value })}
      >
        <option value="tip">tip</option>
        <option value="note">note</option>
        <option value="info">info</option>
        <option value="warning">warning</option>
        <option value="caution">caution</option>
      </select>
      <FloatingLabelInput
        label="Callout announcement"
        hint="e.g. Submissions close 18 Dec 2026!"
        value={st.msg}
        onChange={(e) => update({ msg: e.target.value })}
      />
    </div>
  );
}

function parseCodeCfg(cfg: string) {
  const hasSep = cfg.includes("::");
  const [langRaw, ...rest] = cfg.split("::");
  return {
    lang: hasSep ? langRaw.trim() : "",
    body: hasSep ? rest.join("::").trim() : cfg.trim(),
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
    const serialized =
      next.lang.trim() || next.body.trim()
        ? `${next.lang.trim() || "sh"} :: ${next.body.trim()}`
        : "";
    lastEmitted.current = serialized;
    onChange(serialized);
  };

  return (
    <div className="grid grid-cols-1 items-start gap-2.5 pt-1 sm:grid-cols-[120px_1fr]">
      <FloatingLabelInput
        label="Language"
        hint="go / sh"
        value={st.lang}
        onChange={(e) => update({ lang: stripSpaces(e.target.value) })}
      />
      <FloatingLabelInput
        label="Code snippet"
        hint="gno test ./..."
        value={st.body}
        onChange={(e) => update({ body: e.target.value })}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Main WidgetForm Router                                                     */
/* -------------------------------------------------------------------------- */
export default function WidgetForm({ slot, onChange, slotError }: Props) {
  const { kind, cfg } = slot;

  const renderInner = () => {
    if (kind === "feed" || kind === "poll" || kind === "rsvp") {
      const hints: Record<string, string> = {
        feed: "On-chain Timeline / Member Updates. Community pages auto-enable Member Updates on publish.",
        poll: "On-chain 1-address-1-vote Poll. After publishing, open the page and click 'Create poll' to set your question and options.",
        rsvp: "Capacity-capped Event RSVP with private seats and deposit-fair cancellation. Configure seats on-chain after publishing.",
      };
      return (
        <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/60 px-3 py-2.5 text-xs font-normal text-zinc-400">
          {hints[kind]}
        </div>
      );
    }

    if (kind === "bio") {
      return (
        <FloatingLabelTextarea
          rows={3}
          label="Bio / Intro text"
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
            label="Max message length (bytes, 20–280)"
            hint="200"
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

    const hints: Record<string, string> = {
      showcase: "Title=https://url | status | Short description ; Second=/r/ns/pkg | live | Desc",
      schedule: "18:00 Doors (Hall A) ; 19:00 Demos (Stage) || General Pass (Free RSVP)",
      experience: "Role @ Org (2024 - Present) || Award or Highlight (2026)",
    };
    const labels: Record<string, string> = {
      showcase: "Showcase items",
      schedule: "Event schedule & passes",
      experience: "Experience & awards",
    };
    return (
      <div className="pt-1">
        <FloatingLabelTextarea
          rows={2}
          label={labels[kind] || "Widget content"}
          hint={hints[kind] || "Enter widget details..."}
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
      {kind !== "bio" &&
        kind !== "showcase" &&
        kind !== "schedule" &&
        kind !== "experience" && (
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
