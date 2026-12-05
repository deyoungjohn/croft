"use client";

import React from "react";
import { WidgetSlot } from "@/lib/types";
import { Plus, Trash2 } from "lucide-react";

interface Props {
  slot: WidgetSlot;
  onChange: (cfg: string) => void;
}

const inputCls =
  "w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500/70 focus:outline-none";
const labelCls = "block text-xs font-medium text-zinc-400 mb-1";

export default function WidgetForm({ slot, onChange }: Props) {
  const { kind, cfg } = slot;

  // Stateful widgets with no Croftfile config
  if (kind === "feed" || kind === "poll" || kind === "rsvp") {
    const hints: Record<string, string> = {
      feed: "On-chain Timeline / Member Updates. Community pages auto-enable Member Updates on publish!",
      poll: "On-chain 1-address-1-vote Poll. After publishing, open the page and click 'Create poll' to set your question & options.",
      rsvp: "Capacity-capped Event RSVP with private seats & deposit-fair cancellation. Configure seats on-chain after publishing.",
    };
    return (
      <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/60 px-3 py-2.5 text-xs text-zinc-400">
        {hints[kind]}
      </div>
    );
  }

  // Bio
  if (kind === "bio") {
    return (
      <div>
        <label className={labelCls}>Bio / Intro text</label>
        <textarea
          rows={3}
          className={inputCls}
          value={cfg}
          onChange={(e) => onChange(e.target.value.replace(/\n/g, " "))}
          placeholder="Tell visitors who you are or what this page is about..."
        />
      </div>
    );
  }

  // Hero: Headline :: Subtitle :: CTA Label=https://url :: Status :: img=https://url
  if (kind === "hero") {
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
      else if (p.includes("=https://")) {
        const eq = p.indexOf("=");
        ctaLabel = p.slice(0, eq).trim();
        ctaURL = p.slice(eq + 1).trim();
      } else if (p) {
        status = p;
      }
    }
    const emit = (h: string, sub: string, cl: string, cu: string, st: string, im: string) => {
      const out = [h || "Headline"];
      if (sub || cl || st || im) out.push(sub);
      if (cl && cu) out.push(`${cl}=${cu}`);
      if (st) out.push(st);
      if (im) out.push(`img=${im}`);
      onChange(out.join(" :: "));
    };
    return (
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div>
          <label className={labelCls}>Headline</label>
          <input className={inputCls} value={headline} onChange={(e) => emit(e.target.value, subtitle, ctaLabel, ctaURL, status, imgURL)} placeholder="Hello! I'm Ada" />
        </div>
        <div>
          <label className={labelCls}>Status badge (optional)</label>
          <input className={inputCls} value={status} onChange={(e) => emit(headline, subtitle, ctaLabel, ctaURL, e.target.value, imgURL)} placeholder="🟢 Available for work" />
        </div>
        <div className="sm:col-span-2">
          <label className={labelCls}>Subtitle / Pitch</label>
          <input className={inputCls} value={subtitle} onChange={(e) => emit(headline, e.target.value, ctaLabel, ctaURL, status, imgURL)} placeholder="Short description..." />
        </div>
        <div>
          <label className={labelCls}>CTA Button label (optional)</label>
          <input className={inputCls} value={ctaLabel} onChange={(e) => emit(headline, subtitle, e.target.value, ctaURL, status, imgURL)} placeholder="GitHub Repo" />
        </div>
        <div>
          <label className={labelCls}>CTA URL (https://)</label>
          <input className={inputCls} value={ctaURL} onChange={(e) => emit(headline, subtitle, ctaLabel, e.target.value, status, imgURL)} placeholder="https://github.com/..." />
        </div>
        <div className="sm:col-span-2">
          <label className={labelCls}>Hero cover image URL (optional https://)</label>
          <input className={inputCls} value={imgURL} onChange={(e) => emit(headline, subtitle, ctaLabel, ctaURL, status, e.target.value)} placeholder="https://..." />
        </div>
      </div>
    );
  }

  // Links: Label=https://url ; Label2=https://url2
  if (kind === "links") {
    const rows = cfg
      ? cfg.split(";").map((pair) => {
          const eq = pair.indexOf("=");
          return eq >= 0
            ? { label: pair.slice(0, eq).trim(), url: pair.slice(eq + 1).trim() }
            : { label: pair.trim(), url: "https://" };
        })
      : [{ label: "Gno.land", url: "https://gno.land" }];
    const emit = (next: { label: string; url: string }[]) => {
      onChange(next.filter((r) => r.label || r.url).map((r) => `${r.label}=${r.url}`).join(" ; "));
    };
    return (
      <div className="space-y-2">
        {rows.map((r, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              className={`${inputCls} w-1/3`}
              value={r.label}
              onChange={(e) => emit(rows.map((x, idx) => (idx === i ? { ...x, label: e.target.value } : x)))}
              placeholder="Label"
            />
            <input
              className={`${inputCls} flex-1`}
              value={r.url}
              onChange={(e) => emit(rows.map((x, idx) => (idx === i ? { ...x, url: e.target.value } : x)))}
              placeholder="https://..."
            />
            <button
              type="button"
              onClick={() => emit(rows.filter((_, idx) => idx !== i))}
              className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-red-400"
              title="Remove link"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
        {rows.length < 8 && (
          <button
            type="button"
            onClick={() => emit([...rows, { label: "Website", url: "https://gno.land" }])}
            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300"
          >
            <Plus className="h-3.5 w-3.5" /> Add link
          </button>
        )}
      </div>
    );
  }

  // Donate / Tipjar: amounts=1,5 [; goal=50 ; label=Title]
  if (kind === "donate" || kind === "tipjar") {
    let amounts = "1,5";
    let goal = "";
    let label = "";
    for (const part of cfg.split(";")) {
      const p = part.trim();
      if (p.startsWith("amounts=")) amounts = p.slice(8).trim();
      else if (p.startsWith("goal=")) goal = p.slice(5).trim();
      else if (p.startsWith("label=")) label = p.slice(6).trim();
    }
    const emit = (a: string, g: string, l: string) => {
      const segs = [`amounts=${a || "1,5"}`];
      if (kind === "tipjar" && g.trim()) segs.push(`goal=${g.trim()}`);
      if (kind === "tipjar" && l.trim()) segs.push(`label=${l.trim()}`);
      onChange(segs.join(" ; "));
    };
    return (
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div>
          <label className={labelCls}>Preset amounts in GNOT (1–3 comma-separated)</label>
          <input className={inputCls} value={amounts} onChange={(e) => emit(e.target.value, goal, label)} placeholder="1,5" />
        </div>
        {kind === "tipjar" && (
          <>
            <div>
              <label className={labelCls}>Funding goal in GNOT (optional, caps contributions)</label>
              <input className={inputCls} value={goal} onChange={(e) => emit(amounts, e.target.value, label)} placeholder="50" />
            </div>
            <div className="sm:col-span-2">
              <label className={labelCls}>Campaign headline (optional)</label>
              <input className={inputCls} value={label} onChange={(e) => emit(amounts, goal, e.target.value)} placeholder="Small Acts, Immense Change." />
            </div>
          </>
        )}
      </div>
    );
  }

  // Guestbook: max=200
  if (kind === "guestbook") {
    const maxMatch = cfg.match(/max=(\d+)/);
    const maxVal = maxMatch ? maxMatch[1] : "200";
    return (
      <div>
        <label className={labelCls}>Max message length (bytes, 1–280)</label>
        <input
          type="number"
          min={20}
          max={280}
          className={inputCls}
          value={maxVal}
          onChange={(e) => onChange(`max=${e.target.value || "200"}`)}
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
      : [{ status: "done", text: "MVP" }];
    const emit = (next: { status: string; text: string }[]) => {
      onChange(next.map((r) => `[${r.status}] ${r.text}`).join(" ; "));
    };
    return (
      <div className="space-y-2">
        {rows.map((r, i) => (
          <div key={i} className="flex items-center gap-2">
            <select
              className="rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-200 focus:border-emerald-500/70 focus:outline-none"
              value={r.status}
              onChange={(e) => emit(rows.map((x, idx) => (idx === i ? { ...x, status: e.target.value } : x)))}
            >
              <option value="done">done</option>
              <option value="active">active</option>
              <option value="goal">goal</option>
              <option value="planned">planned</option>
            </select>
            <input
              className={`${inputCls} flex-1`}
              value={r.text}
              onChange={(e) => emit(rows.map((x, idx) => (idx === i ? { ...x, text: e.target.value } : x)))}
              placeholder="Milestone description"
            />
            <button
              type="button"
              onClick={() => emit(rows.filter((_, idx) => idx !== i))}
              className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
        {rows.length < 10 && (
          <button
            type="button"
            onClick={() => emit([...rows, { status: "planned", text: "Next milestone" }])}
            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300"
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
      onChange(next.map((r) => `${r.q} :: ${r.a}`).join(" ; "));
    };
    return (
      <div className="space-y-2">
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-1 gap-1.5 rounded-lg border border-zinc-800/70 bg-zinc-950/50 p-2 sm:grid-cols-[1fr_1.4fr_auto]">
            <input
              className={inputCls}
              value={r.q}
              onChange={(e) => emit(rows.map((x, idx) => (idx === i ? { ...x, q: e.target.value } : x)))}
              placeholder={kind === "faq" ? "Question?" : "Title"}
            />
            <input
              className={inputCls}
              value={r.a}
              onChange={(e) => emit(rows.map((x, idx) => (idx === i ? { ...x, a: e.target.value } : x)))}
              placeholder={kind === "faq" ? "Answer" : "Description"}
            />
            <button
              type="button"
              onClick={() => emit(rows.filter((_, idx) => idx !== i))}
              className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() => emit([...rows, { q: kind === "faq" ? "New question?" : "New item", a: "Details here." }])}
          className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300"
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
    const msg = rest.length > 0 ? rest.join("::").trim() : cfg;
    return (
      <div className="flex gap-2">
        <select
          className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-200 focus:border-emerald-500/70 focus:outline-none"
          value={tone}
          onChange={(e) => onChange(`${e.target.value} :: ${msg}`)}
        >
          <option value="tip">tip</option>
          <option value="note">note</option>
          <option value="info">info</option>
          <option value="warning">warning</option>
          <option value="caution">caution</option>
        </select>
        <input
          className={`${inputCls} flex-1`}
          value={msg}
          onChange={(e) => onChange(`${tone} :: ${e.target.value}`)}
          placeholder="Callout announcement text..."
        />
      </div>
    );
  }

  // Code: lang :: snippet
  if (kind === "code") {
    const [langRaw, ...rest] = cfg.split("::");
    const lang = rest.length > 0 ? langRaw.trim() : "sh";
    const body = rest.length > 0 ? rest.join("::").trim() : cfg;
    return (
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <label className="text-xs text-zinc-400">Language:</label>
          <input
            className={`${inputCls} w-28`}
            value={lang}
            onChange={(e) => onChange(`${e.target.value || "text"} :: ${body}`)}
            placeholder="go / sh"
          />
        </div>
        <input
          className={`${inputCls} font-mono text-xs`}
          value={body}
          onChange={(e) => onChange(`${lang} :: ${e.target.value}`)}
          placeholder="gno test ./..."
        />
      </div>
    );
  }

  // Generic clean editor for showcase / schedule / experience
  const placeholders: Record<string, string> = {
    showcase: "Title=https://url | status | Short description ; Second=/r/ns/pkg | live | Desc",
    schedule: "18:00 Doors (Hall A) ; 19:00 Demos (Stage) || General Pass (Free RSVP)",
    experience: "Role @ Org (2024 - Present) || Award or Highlight (2026)",
  };
  return (
    <div>
      <label className={labelCls}>Widget content</label>
      <textarea
        rows={2}
        className={inputCls}
        value={cfg}
        onChange={(e) => onChange(e.target.value.replace(/\n/g, " "))}
        placeholder={placeholders[kind] || "Widget configuration"}
      />
    </div>
  );
}
