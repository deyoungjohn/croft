"use client";

import React from "react";
import { WidgetSlot } from "@/lib/types";
import {
  FloatingLabelInput,
  FloatingLabelTextarea,
} from "@/components/spectrumui/floating-label-input";
import { Plus, Trash2 } from "lucide-react";

interface Props {
  slot: WidgetSlot;
  onChange: (cfg: string) => void;
}

export default function WidgetForm({ slot, onChange }: Props) {
  const { kind, cfg } = slot;

  // Stateful widgets with no Croftfile config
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

  // Bio
  if (kind === "bio") {
    return (
      <FloatingLabelTextarea
        rows={3}
        label="Bio / Intro text"
        hint="Tell visitors who you are or what this page is about..."
        value={cfg}
        onChange={(e) => onChange(e.target.value.replace(/\n/g, " "))}
      />
    );
  }

  // Hero: Headline :: Subtitle :: CTA Label=https://url :: Status :: img=https://url
  if (kind === "hero") {
    const parts = cfg ? cfg.split("::").map((p) => p.trim()) : [];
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
    const emit = (h: string, sub: string, cl: string, cu: string, st: string, im: string) => {
      if (!h && !sub && !cl && !cu && !st && !im) {
        onChange("");
        return;
      }
      const out = [h];
      if (sub || cl || cu || st || im) out.push(sub);
      if (cl || cu) out.push(`${cl}=${cu}`);
      if (st) out.push(st);
      if (im) out.push(`img=${im}`);
      onChange(out.join(" :: "));
    };
    return (
      <div className="grid grid-cols-1 gap-3.5 pt-1 sm:grid-cols-2">
        <FloatingLabelInput
          label="Headline"
          hint="e.g. Hello! I'm Ada"
          value={headline}
          onChange={(e) => emit(e.target.value, subtitle, ctaLabel, ctaURL, status, imgURL)}
        />
        <FloatingLabelInput
          label="Status badge (optional)"
          hint="e.g. 🟢 Available for work"
          value={status}
          onChange={(e) => emit(headline, subtitle, ctaLabel, ctaURL, e.target.value, imgURL)}
        />
        <FloatingLabelInput
          containerClassName="sm:col-span-2"
          label="Subtitle / Pitch"
          hint="Short description of your space or work..."
          value={subtitle}
          onChange={(e) => emit(headline, e.target.value, ctaLabel, ctaURL, status, imgURL)}
        />
        <FloatingLabelInput
          label="CTA Button label (optional)"
          hint="e.g. GitHub Repo"
          value={ctaLabel}
          onChange={(e) => emit(headline, subtitle, e.target.value, ctaURL, status, imgURL)}
        />
        <FloatingLabelInput
          label="CTA URL (https://)"
          hint="https://github.com/..."
          value={ctaURL}
          onChange={(e) => emit(headline, subtitle, ctaLabel, e.target.value, status, imgURL)}
        />
        <FloatingLabelInput
          containerClassName="sm:col-span-2"
          label="Hero cover image URL (optional https://)"
          hint="https://..."
          value={imgURL}
          onChange={(e) => emit(headline, subtitle, ctaLabel, ctaURL, status, e.target.value)}
        />
      </div>
    );
  }

  // Links: two equal-line inputs (Link text | Link URL) + delete button
  if (kind === "links") {
    const rows = cfg
      ? cfg.split(";").map((pair) => {
          const eq = pair.indexOf("=");
          return eq >= 0
            ? { label: pair.slice(0, eq).trim(), url: pair.slice(eq + 1).trim() }
            : { label: pair.trim(), url: "" };
        })
      : [{ label: "", url: "" }];
    const emit = (next: { label: string; url: string }[]) => {
      if (next.length === 0) {
        onChange("");
        return;
      }
      onChange(next.map((r) => `${r.label}=${r.url}`).join(" ; "));
    };
    return (
      <div className="space-y-3 pt-1">
        {rows.map((r, i) => (
          <div
            key={i}
            className="grid grid-cols-1 items-center gap-2.5 sm:grid-cols-[1fr_1.4fr_auto]"
          >
            <FloatingLabelInput
              label="Link text"
              hint="e.g. GitHub"
              value={r.label}
              onChange={(e) =>
                emit(rows.map((x, idx) => (idx === i ? { ...x, label: e.target.value } : x)))
              }
            />
            <FloatingLabelInput
              label="Link URL"
              hint="https://github.com/..."
              value={r.url}
              onChange={(e) =>
                emit(rows.map((x, idx) => (idx === i ? { ...x, url: e.target.value } : x)))
              }
            />
            <button
              type="button"
              onClick={() => emit(rows.filter((_, idx) => idx !== i))}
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
            onClick={() => emit([...rows, { label: "", url: "" }])}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 transition hover:text-emerald-300"
          >
            <Plus className="h-3.5 w-3.5" /> Add link
          </button>
        )}
      </div>
    );
  }

  // Donate / Tipjar: amounts=1,5 [; goal=50 ; label=Title]
  if (kind === "donate" || kind === "tipjar") {
    let amounts = "";
    let goal = "";
    let label = "";
    for (const part of cfg.split(";")) {
      const p = part.trim();
      if (p.startsWith("amounts=")) amounts = p.slice(8).trim();
      else if (p.startsWith("goal=")) goal = p.slice(5).trim();
      else if (p.startsWith("label=")) label = p.slice(6).trim();
    }
    const emit = (a: string, g: string, l: string) => {
      const segs: string[] = [];
      if (a.trim()) segs.push(`amounts=${a.trim()}`);
      if (kind === "tipjar" && g.trim()) segs.push(`goal=${g.trim()}`);
      if (kind === "tipjar" && l.trim()) segs.push(`label=${l.trim()}`);
      onChange(segs.join(" ; "));
    };
    return (
      <div className="grid grid-cols-1 gap-3.5 pt-1 sm:grid-cols-2">
        <FloatingLabelInput
          label="Preset amounts in GNOT"
          hint="e.g. 1, 5"
          value={amounts}
          onChange={(e) => emit(e.target.value, goal, label)}
        />
        {kind === "tipjar" && (
          <>
            <FloatingLabelInput
              label="Funding goal in GNOT (optional)"
              hint="e.g. 50"
              value={goal}
              onChange={(e) => emit(amounts, e.target.value, label)}
            />
            <FloatingLabelInput
              containerClassName="sm:col-span-2"
              label="Campaign headline (optional)"
              hint="e.g. Small Acts, Immense Change."
              value={label}
              onChange={(e) => emit(amounts, goal, e.target.value)}
            />
          </>
        )}
      </div>
    );
  }

  // Guestbook: max=200
  if (kind === "guestbook") {
    const maxMatch = cfg.match(/max=(\d+)/);
    const maxVal = maxMatch ? maxMatch[1] : "";
    return (
      <div className="pt-1">
        <FloatingLabelInput
          type="number"
          min={20}
          max={280}
          label="Max message length (bytes, 20–280)"
          hint="200"
          value={maxVal}
          onChange={(e) => onChange(e.target.value ? `max=${e.target.value}` : "")}
        />
      </div>
    );
  }

  // Roadmap: [done] Item ; [active] Item ; [planned] Item
  if (kind === "roadmap") {
    const rows = cfg
      ? cfg.split(";").map((item) => {
          const m = item.trim().match(/^\[(done|active|goal|planned)\]\s*(.*)$/i);
          return m ? { status: m[1].toLowerCase(), text: m[2] } : { status: "planned", text: item.trim() };
        })
      : [{ status: "planned", text: "" }];
    const emit = (next: { status: string; text: string }[]) => {
      if (next.length === 0) {
        onChange("");
        return;
      }
      onChange(next.map((r) => `[${r.status}] ${r.text}`).join(" ; "));
    };
    return (
      <div className="space-y-3 pt-1">
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-1 items-center gap-2.5 sm:grid-cols-[110px_1fr_auto]">
            <select
              className="h-10 rounded-lg border border-input bg-zinc-950 px-2.5 text-xs font-semibold text-zinc-200 focus:border-emerald-500/70 focus:outline-none"
              value={r.status}
              onChange={(e) =>
                emit(rows.map((x, idx) => (idx === i ? { ...x, status: e.target.value } : x)))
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
                emit(rows.map((x, idx) => (idx === i ? { ...x, text: e.target.value } : x)))
              }
            />
            <button
              type="button"
              onClick={() => emit(rows.filter((_, idx) => idx !== i))}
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
            onClick={() => emit([...rows, { status: "planned", text: "" }])}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 transition hover:text-emerald-300"
          >
            <Plus className="h-3.5 w-3.5" /> Add milestone
          </button>
        )}
      </div>
    );
  }

  // FAQ or Services: Key :: Value ; Key2 :: Value2
  if (kind === "faq" || kind === "services") {
    const rows = cfg
      ? cfg.split(";").map((item) => {
          const [q, ...rest] = item.split("::");
          return { q: (q || "").trim(), a: rest.join("::").trim() };
        })
      : [{ q: "", a: "" }];
    const emit = (next: { q: string; a: string }[]) => {
      if (next.length === 0) {
        onChange("");
        return;
      }
      onChange(next.map((r) => `${r.q} :: ${r.a}`).join(" ; "));
    };
    return (
      <div className="space-y-3 pt-1">
        {rows.map((r, i) => (
          <div
            key={i}
            className="grid grid-cols-1 items-center gap-2.5 sm:grid-cols-[1fr_1.4fr_auto]"
          >
            <FloatingLabelInput
              label={kind === "faq" ? "Question" : "Title"}
              hint={kind === "faq" ? "e.g. Do I need GNOT?" : "e.g. Smart Contract Architecture"}
              value={r.q}
              onChange={(e) =>
                emit(rows.map((x, idx) => (idx === i ? { ...x, q: e.target.value } : x)))
              }
            />
            <FloatingLabelInput
              label={kind === "faq" ? "Answer" : "Description"}
              hint={kind === "faq" ? "e.g. Grab free testnet GNOT from the faucet." : "Short summary..."}
              value={r.a}
              onChange={(e) =>
                emit(rows.map((x, idx) => (idx === i ? { ...x, a: e.target.value } : x)))
              }
            />
            <button
              type="button"
              onClick={() => emit(rows.filter((_, idx) => idx !== i))}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-500 transition hover:border-red-500/40 hover:bg-zinc-900 hover:text-red-400"
              aria-label="Remove item"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() => emit([...rows, { q: "", a: "" }])}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 transition hover:text-emerald-300"
        >
          <Plus className="h-3.5 w-3.5" /> Add {kind === "faq" ? "Q&A" : "item"}
        </button>
      </div>
    );
  }

  // Callout: tone :: message
  if (kind === "callout") {
    const [toneRaw, ...rest] = cfg.split("::");
    const tone = ["tip", "note", "info", "warning", "caution"].includes(toneRaw.trim().toLowerCase())
      ? toneRaw.trim().toLowerCase()
      : "tip";
    const msg = rest.length > 0 ? rest.join("::").trim() : cfg === "tip ::" ? "" : cfg;
    return (
      <div className="grid grid-cols-1 items-center gap-2.5 pt-1 sm:grid-cols-[110px_1fr]">
        <select
          className="h-10 rounded-lg border border-input bg-zinc-950 px-2.5 text-xs font-semibold text-zinc-200 focus:border-emerald-500/70 focus:outline-none"
          value={tone}
          onChange={(e) => onChange(`${e.target.value} :: ${msg}`)}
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
          value={msg}
          onChange={(e) => onChange(`${tone} :: ${e.target.value}`)}
        />
      </div>
    );
  }

  // Code: lang :: snippet
  if (kind === "code") {
    const hasSep = cfg.includes("::");
    const [langRaw, ...rest] = cfg.split("::");
    const lang = hasSep ? langRaw.trim() : "";
    const body = hasSep ? rest.join("::").trim() : cfg;
    return (
      <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-[120px_1fr]">
        <FloatingLabelInput
          label="Language"
          hint="go / sh"
          value={lang}
          onChange={(e) => onChange(`${e.target.value} :: ${body}`)}
        />
        <FloatingLabelInput
          label="Code snippet"
          hint="gno test ./..."
          value={body}
          onChange={(e) => onChange(`${lang || "sh"} :: ${e.target.value}`)}
        />
      </div>
    );
  }

  // Generic clean editor for showcase / schedule / experience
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
        onChange={(e) => onChange(e.target.value.replace(/\n/g, " "))}
      />
    </div>
  );
}
