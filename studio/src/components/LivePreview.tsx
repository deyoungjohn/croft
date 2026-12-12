"use client";

import React, { useState } from "react";
import {
  CommunityWidgetMeta,
  getAccentPalette,
  PAGE_TYPES,
  resolveAvatarPreviewURL,
  StudioPage,
  WidgetSlot,
} from "@/lib/types";
import { Moon, Sun, CheckSquare, Square } from "lucide-react";
import { parseWidgetElement } from "@/lib/widgetElements";

interface Props {
  page: StudioPage;
  communityWidgets?: CommunityWidgetMeta[];
  walletAddress?: string;
  onPreviewAction?: (msg: string) => void;
}

const ON_CHAIN_TOOLTIP = "On-chain action — interactive after publishing to Gno.land";

export default function LivePreview({
  page,
  communityWidgets = [],
  walletAddress,
  onPreviewAction,
}: Props) {
  const [dark, setDark] = useState(true);
  const avatarURL = resolveAvatarPreviewURL(page.avatar, page.type);
  const typeMeta = PAGE_TYPES.find((p) => p.id === page.type) || PAGE_TYPES[0];
  const handlePrefix = walletAddress && walletAddress.length >= 10 ? walletAddress.slice(0, 10) : "your-username";
  const displayHandle = page.slug ? page.slug : page.type === "portfolio" ? handlePrefix : "your-slug";

  const triggerOnChainHint = () => {
    onPreviewAction?.(`${ON_CHAIN_TOOLTIP}.`);
  };

  // Theme-aware surface & card styling so Moss, Ember, and Oak are visibly distinct
  const themeSurface =
    page.theme === "oak"
      ? dark
        ? "bg-[#12100e] text-[#ebe6df] border-[#2f2923]"
        : "bg-[#faf8f5] text-[#1c1917] border-[#e7e0d6]"
      : page.theme === "ember"
        ? dark
          ? "bg-[#110e0e] text-[#ebe4e4] border-[#2e2424]"
          : "bg-[#fffbfa] text-[#1a1414] border-[#eee0dc]"
        : dark
          ? "bg-[#0d1110] text-[#e2ebe8] border-[#222d29]"
          : "bg-[#f8fbfa] text-[#121a17] border-[#dce7e2]";

  const compact = page.cards === "compact";
  const slotCardCls =
    page.theme === "oak"
      ? dark
        ? "rounded-xl border border-[#3a322a] bg-[#1a1714] p-4 shadow-sm"
        : "rounded-xl border border-[#ddd4c6] bg-white p-4 shadow-sm"
      : page.theme === "ember"
        ? dark
          ? "rounded-xl border border-[#3a2a28] bg-[#1a1414] p-4 shadow-sm"
          : "rounded-xl border border-[#e7d5d0] bg-white p-4 shadow-sm"
        : dark
          ? "rounded-xl border border-[#273630] bg-[#131917] p-4 shadow-sm"
          : "rounded-xl border border-[#cfe0d8] bg-white p-4 shadow-sm";

  const frameCls = dark
    ? `border border-[#2d2d2d] bg-[#151515]/90 rounded-lg ${compact ? "p-2.5" : "p-3.5"}`
    : `border border-[#dcdcdc] bg-[#fafafa] rounded-lg ${compact ? "p-2.5" : "p-3.5"}`;

  const pal = getAccentPalette(page.accent);
  const linkPal = getAccentPalette(page.linkColor || page.accent);
  const linkHex = dark ? linkPal.textDark : linkPal.textLight;

  const darkFilledText =
    pal.id === "purple" || pal.id === "neutral" ? "#ffffff" : "#0b0b0b";

  const btnPrimaryStyle: React.CSSProperties =
    page.buttons === "outline"
      ? {
          backgroundColor: "transparent",
          borderColor: dark ? pal.borderDark : pal.borderLight,
          color: dark ? pal.textDark : pal.textLight,
        }
      : {
          backgroundColor: dark ? pal.hex : pal.lightHex,
          borderColor: dark ? pal.hex : pal.lightHex,
          color: dark ? darkFilledText : "#ffffff",
        };

  const btnSecondaryStyle: React.CSSProperties =
    page.buttons === "outline"
      ? {
          backgroundColor: "transparent",
          borderColor: dark ? "#585858" : "#bdbdbd",
          color: dark ? "#e2e2e2" : "#141414",
        }
      : {
          backgroundColor: dark ? "#242424" : "#ededed",
          borderColor: dark ? "#3f3f46" : "#d4d4d8",
          color: dark ? "#f4f4f5" : "#18181b",
        };

  const btnBase =
    "cursor-pointer border transition hover:opacity-90 active:scale-[0.98]";
  const muted = dark ? "text-[#9a9a9a]" : "text-[#636363]";

  const renderSlot = (slot: WidgetSlot) => {
    const cfg = slot.cfg.trim();
    switch (slot.kind) {
      case "hero": {
        const parts = cfg ? cfg.split("::").map((p) => p.trim()) : [];
        const headline = parts[0] || "Headline";
        const subtitle = parts[1] || "";
        let ctaLabel = "";
        let ctaURL = "";
        let status = "";
        let img = "";
        for (let i = 2; i < parts.length; i++) {
          if (parts[i].startsWith("img=")) img = parts[i].slice(4);
          else if (parts[i].includes("=https://")) {
            const eq = parts[i].indexOf("=");
            ctaLabel = parts[i].slice(0, eq).trim();
            ctaURL = parts[i].slice(eq + 1).trim();
          } else if (parts[i]) status = parts[i];
        }
        const matchesPageTitle =
          Boolean(page.title.trim()) &&
          headline.trim().toLowerCase() === page.title.trim().toLowerCase();
        return (
          <div className="space-y-3">
            {img && img.startsWith("https://") && <img src={img} alt={headline} className="max-h-44 w-full rounded object-cover" />}
            <div className="space-y-2">
              {(!matchesPageTitle || status) && (
                <div>
                  {!matchesPageTitle && (
                    <h2 className="break-words [overflow-wrap:anywhere] text-lg font-bold">{headline}</h2>
                  )}
                  {status && (
                    <span className={`${!matchesPageTitle ? "mt-1.5 " : ""}inline-block rounded px-2 py-0.5 text-xs font-semibold ${dark ? "bg-[#1f1f1f]" : "bg-[#f0f0f0]"}`}>
                      {status}
                    </span>
                  )}
                </div>
              )}
              <div className="space-y-2 text-sm font-[450]">
                {subtitle && <p className="break-words [overflow-wrap:anywhere] leading-relaxed">{subtitle}</p>}
                {ctaLabel && ctaURL && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <span
                      style={btnPrimaryStyle}
                      className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold"
                    >
                      👉 {ctaLabel}
                    </span>
                    <span className={`text-xs font-normal italic ${muted}`}>
                      ({ctaURL.replace(/^https?:\/\//, "").split("/")[0]})
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      }

      case "bio":
        return <p className="break-words [overflow-wrap:anywhere] text-sm font-[450] leading-relaxed">{cfg || "Bio text..."}</p>;

      case "links": {
        const items = cfg
          ? cfg
              .split(";")
              .map((x) => {
                const eq = x.indexOf("=");
                return eq >= 0 ? { l: x.slice(0, eq).trim(), u: x.slice(eq + 1).trim() } : null;
              })
              .filter((x): x is { l: string; u: string } => Boolean(x && (x.l || x.u)))
          : [];
        return (
          <div>
            <h3 className="mb-2 text-sm font-semibold">Links</h3>
            {items.length === 0 ? (
              <p className={`text-xs font-normal italic ${muted}`}>Add links to see them rendered here.</p>
            ) : (
              <ul className="list-disc space-y-1 pl-5 text-sm font-[450]">
                {items.map((it, i) => (
                  <li key={i}>
                    <span className="font-semibold" style={{ color: linkHex }}>{it.l || "Link"}</span>{" "}
                    {it.u && (
                      <span className={`text-xs font-normal italic ${muted}`}>
                        ({it.u.replace(/^https?:\/\//, "").split("/")[0]})
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      }

      case "feed": {
        const isComm = page.type === "community";
        return (
          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold">{isComm ? "Member updates" : "Updates"}</h3>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                title={ON_CHAIN_TOOLTIP}
                onClick={triggerOnChainHint}
                style={btnPrimaryStyle}
                className={`inline-flex items-center rounded px-2.5 py-1 text-xs font-semibold ${btnBase}`}
              >
                ✍️ {isComm ? "Post member update" : "Post update"} ⚡
              </button>
              <span className={`font-normal italic ${muted}`}>
                {isComm
                  ? "Member updates · non-members can ❤️ like & 💬 reply."
                  : "Owner updates · visitors can ❤️ like & 💬 reply."}
              </span>
            </div>
            {compact ? (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-[450]">
                <span className="font-semibold">@{page.slug || "owner"}</span>
                <span>— Your on-chain posts will appear here cleanly inline.</span>
                <span className={`italic ${muted}`}>(Live UTC)</span>
                <button type="button" title={ON_CHAIN_TOOLTIP} onClick={triggerOnChainHint} style={btnSecondaryStyle} className={`whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-semibold ${btnBase}`}>❤️ 0 ⚡</button>
                <button type="button" title={ON_CHAIN_TOOLTIP} onClick={triggerOnChainHint} style={btnSecondaryStyle} className={`whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-semibold ${btnBase}`}>💬 0 ⚡</button>
              </div>
            ) : (
              <div className={frameCls}>
                <div className="text-xs font-semibold">@{page.slug || "owner"}</div>
                <p className="mt-1.5 text-sm font-[450]">Your on-chain posts will appear here with UTC timestamps, ❤️ likes, and 💬 replies.</p>
                <div className={`mt-2 flex items-center gap-2 text-xs ${muted}`}>
                  <span className="font-normal italic">Live UTC timestamp</span>
                  <button type="button" title={ON_CHAIN_TOOLTIP} onClick={triggerOnChainHint} style={btnSecondaryStyle} className={`rounded px-2 py-0.5 font-semibold ${btnBase}`}>❤️ 0 ⚡</button>
                  <button type="button" title={ON_CHAIN_TOOLTIP} onClick={triggerOnChainHint} style={btnSecondaryStyle} className={`rounded px-2 py-0.5 font-semibold ${btnBase}`}>💬 0 ⚡</button>
                </div>
              </div>
            )}
          </div>
        );
      }

      case "poll": {
        const sep = cfg.indexOf("::");
        const q = sep >= 0 ? cfg.slice(0, sep).trim() : "";
        const opts =
          sep >= 0
            ? cfg
                .slice(sep + 2)
                .split(";")
                .map((o) => o.trim())
                .filter(Boolean)
            : [];
        if (q || opts.length > 0) {
          return (
            <div className="space-y-2.5">
              <h3 className="text-sm font-semibold">Poll</h3>
              <div className="text-sm font-bold">{q || "Poll question..."}</div>
              <ul className="space-y-1.5 text-xs font-[450]">
                {opts.map((opt, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <span className="font-semibold">{opt}</span>
                    <span className={`text-[11px] font-normal ${muted}`}>░░░░░░░░░░ 0% (0)</span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {opts.map((opt, i) => (
                  <button
                    key={i}
                    type="button"
                    title={ON_CHAIN_TOOLTIP}
                    onClick={triggerOnChainHint}
                    style={btnPrimaryStyle}
                    className={`rounded px-2.5 py-1 text-xs font-semibold ${btnBase}`}
                  >
                    Vote: {opt} ⚡
                  </button>
                ))}
              </div>
            </div>
          );
        }
        return (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold">Poll</h3>
            <div style={{ borderLeftColor: dark ? pal.borderDark : pal.borderLight }}
              className={`rounded-md border-l-4 px-3 py-2 text-xs font-normal ${dark ? "bg-zinc-900/80 text-zinc-200" : "bg-zinc-100 text-zinc-800"}`}>
              Enter your poll question and 2–5 options on the left — they will be published live on-chain in the same transaction.
            </div>
          </div>
        );
      }

      case "rsvp": {
        let cap = "50";
        let rsvpTitle = "";
        for (const part of cfg.split(";")) {
          const t = part.trim();
          if (t.startsWith("cap=") && t.slice(4).trim()) cap = t.slice(4).trim();
          else if (t.startsWith("title=") && t.slice(6).trim()) rsvpTitle = t.slice(6).trim();
        }
        return (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold">Event RSVP</h3>
            <div className="space-y-2.5">
              <div className={frameCls}>
                <div className="text-sm font-semibold">{rsvpTitle || page.title || "Event RSVP"}</div>
                <div className="mt-1.5 text-xs font-normal">░░░░░░░░░░ 0 / {cap} seats</div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <button type="button" title={ON_CHAIN_TOOLTIP} onClick={triggerOnChainHint} style={btnPrimaryStyle} className={`rounded px-2.5 py-1 text-xs font-semibold ${btnBase}`}>🎟️ RSVP ⚡</button>
                  <button type="button" title={ON_CHAIN_TOOLTIP} onClick={triggerOnChainHint} style={btnSecondaryStyle} className={`rounded px-2.5 py-1 text-xs font-semibold ${btnBase}`}>🕵️ Private RSVP ⚡</button>
                </div>
              </div>
              <div className={frameCls}>
                <div className="text-xs font-semibold">Attendees (0)</div>
                <p className={`mt-1 text-xs font-normal italic ${muted}`}>No attendees yet — claim the first seat!</p>
              </div>
            </div>
          </div>
        );
      }

      case "tipjar":
      case "donate": {
        let amounts = ["1", "5"];
        let goal = "";
        let label = "Funding Goal";
        let beneficiary = "";
        for (const p of cfg.split(";")) {
          const s = p.trim();
          if (s.startsWith("amounts=")) {
            const parsed = s
              .slice(8)
              .split(",")
              .map((x) => x.trim())
              .filter((x) => /^\d+$/.test(x) && Number(x) > 0);
            if (parsed.length > 0) amounts = parsed.slice(0, 3);
          } else if (s.startsWith("goal=")) goal = s.slice(5).trim();
          else if (s.startsWith("label=")) label = s.slice(6).trim();
          else if (s.startsWith("beneficiary=")) beneficiary = s.slice(12).trim();
        }
        if ((slot.kind === "tipjar" || slot.kind === "donate") && goal) {
          return (
            <div className="space-y-2.5">
              <div className={frameCls}>
                <div className="text-sm font-bold">🎯 {label}</div>
                <div className="mt-1.5 text-xs font-[450]">👥 <strong className="font-semibold">0 backers</strong> supported this campaign</div>
                <div className="mt-1 text-xs font-[450]"><strong className="font-semibold">0% funded</strong> · <strong className="font-semibold">0 / {goal} GNOT</strong></div>
                <div className="mt-2 text-xs font-normal">░░░░░░░░░░</div>
              </div>
              <div className={frameCls}>
                <div className="grid grid-cols-2 gap-2">
                  {amounts.map((a, i) => (
                    <button key={i} type="button" title={ON_CHAIN_TOOLTIP} onClick={triggerOnChainHint} style={btnPrimaryStyle} className={`rounded px-2.5 py-1.5 text-center text-xs font-semibold ${btnBase}`}>
                      Fund {a} GNOT ⚡
                    </button>
                  ))}
                  <button type="button" title={ON_CHAIN_TOOLTIP} onClick={triggerOnChainHint} style={btnSecondaryStyle} className={`rounded px-2.5 py-1.5 text-center text-xs font-semibold ${btnBase}`}>Custom Amount ⚡</button>
                  <button type="button" title={ON_CHAIN_TOOLTIP} onClick={triggerOnChainHint} style={btnSecondaryStyle} className={`rounded px-2.5 py-1.5 text-center text-xs font-semibold ${btnBase}`}>🕵️ Fund Privately ⚡</button>
                </div>
                <p className={`mt-2 text-[11px] font-normal italic ${muted}`}>
                  🔒 Escrowed on-chain · Auto-pays out to{" "}
                  {beneficiary ? `${beneficiary.slice(0, 8)}…${beneficiary.slice(-4)}` : "page owner"} once goal is met.
                </p>
              </div>
            </div>
          );
        }
        const isDonate = slot.kind === "donate" || page.type === "project";
        return (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold">{label !== "Support this campaign" ? label : isDonate ? "Donate" : "Tip Jar"}</h3>
            <div className="grid grid-cols-2 gap-2">
              {amounts.map((a, i) => (
                <button key={i} type="button" title={ON_CHAIN_TOOLTIP} onClick={triggerOnChainHint} style={btnPrimaryStyle} className={`rounded px-2.5 py-1.5 text-center text-xs font-semibold ${btnBase}`}>
                  {isDonate ? `${a} GNOT ⚡` : `Tip ${a} GNOT ⚡`}
                </button>
              ))}
              <button type="button" title={ON_CHAIN_TOOLTIP} onClick={triggerOnChainHint} style={btnSecondaryStyle} className={`rounded px-2.5 py-1.5 text-center text-xs font-semibold ${btnBase}`}>
                {isDonate ? "🕵️ Donate privately ⚡" : "🕵️ Tip Privately ⚡"}
              </button>
            </div>
          </div>
        );
      }

      case "guestbook":
        return (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold">Guestbook</h3>
            <button
              type="button"
              title={ON_CHAIN_TOOLTIP}
              onClick={triggerOnChainHint}
              style={btnPrimaryStyle}
              className={`inline-flex rounded px-2.5 py-1 text-xs font-semibold ${btnBase}`}
            >
              ✍️ Sign the guestbook ⚡
            </button>
            <p className={`text-xs font-normal italic ${muted}`}>Visitor notes appear with display names, avatars &amp; UTC timestamps.</p>
          </div>
        );

      case "roadmap": {
        const items = cfg.split(";").map((x) => x.trim()).filter(Boolean);
        return (
          <div>
            <h3 className="mb-2 text-sm font-semibold">{page.type === "campaign" ? "Milestones" : "Roadmap"}</h3>
            {items.length === 0 ? (
              <p className={`text-xs font-normal italic ${muted}`}>Add milestones to display your roadmap.</p>
            ) : (
              <ul className="space-y-1 text-sm font-[450]">
                {items.map((it, i) => {
                  const icon = it.startsWith("[done]") ? "✅" : it.startsWith("[active]") ? "🚧" : it.startsWith("[goal]") ? "🎯" : "🗓️";
                  return (
                    <li key={i}>
                      {icon} {it.replace(/^\[(done|active|goal|planned)\]\s*/i, "")}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      }

      case "faq": {
        const items = cfg
          .split(";")
          .map((x) => {
            const [q, ...a] = x.split("::");
            return { q: (q || "").trim(), a: a.join("::").trim() };
          })
          .filter((x) => x.q);
        return (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold">FAQ</h3>
            {items.length === 0 ? (
              <p className={`text-xs font-normal italic ${muted}`}>Add Q&amp;A rows to populate your FAQ.</p>
            ) : (
              items.map((it, i) => (
                <div key={i} className="text-sm font-[450]">
                  <div className="font-semibold">Q: {it.q}</div>
                  <div className={`font-normal ${muted}`}>{it.a}</div>
                </div>
              ))
            )}
          </div>
        );
      }

      case "callout": {
        const [toneRaw, ...rest] = cfg.split("::");
        const tone = (toneRaw || "tip").trim().toLowerCase();
        const msg = rest.length ? rest.join("::").trim() : cfg;
        const styleMap: Record<string, { box: string; tag: string }> = {
          tip: page.theme === "oak"
            ? {
                box: dark ? "border-amber-500 bg-amber-950/25 text-amber-100" : "border-amber-700 bg-amber-50 text-amber-950",
                tag: dark ? "text-amber-300" : "text-amber-800",
              }
            : {
                box: dark ? "border-emerald-500 bg-emerald-950/25 text-emerald-100" : "border-emerald-600 bg-emerald-50 text-emerald-950",
                tag: dark ? "text-emerald-300" : "text-emerald-700",
              },
          info: {
            box: dark ? "border-sky-500 bg-sky-950/30 text-sky-100" : "border-sky-600 bg-sky-50 text-sky-950",
            tag: dark ? "text-sky-300" : "text-sky-700",
          },
          warning: {
            box: dark ? "border-amber-500 bg-amber-950/30 text-amber-100" : "border-amber-600 bg-amber-50 text-amber-950",
            tag: dark ? "text-amber-300" : "text-amber-700",
          },
        };
        const st = styleMap[tone] || styleMap.tip;
        return (
          <div className={`rounded-md border-l-4 px-3 py-2 text-sm font-[450] ${st.box}`}>
            <span className={`mr-1.5 text-xs font-semibold uppercase ${st.tag}`}>[{tone || "tip"}]</span>
            {msg || "Announcement text..."}
          </div>
        );
      }

      case "code": {
        const hasSep = cfg.includes("::");
        const [langRaw, ...rest] = cfg.split("::");
        const lang = hasSep ? langRaw.trim() : "";
        const rawBody = hasSep ? rest.join("::").trim() : cfg;
        const body = rawBody.replace(/\\n/g, "\n").replace(/\\t/g, "  ");
        return (
          <div className="space-y-1">
            {lang && (
              <span className={`inline-block rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${dark ? "bg-[#1f1f1f] text-zinc-400" : "bg-[#eaeaea] text-zinc-600"}`}>
                {lang}
              </span>
            )}
            <pre className={`overflow-x-auto rounded-md p-3 font-mono text-xs leading-relaxed ${dark ? "bg-[#141414]" : "bg-[#f0f0f0]"}`}>
              {body || "// code snippet"}
            </pre>
          </div>
        );
      }

      case "schedule": {
        const [leftRaw = "", rightRaw = ""] = cfg.split("||");
        const sessions = leftRaw.split(";").map((s) => s.trim()).filter(Boolean);
        const passes = rightRaw.split(";").map((s) => s.trim()).filter(Boolean);
        return (
          <div className={passes.length > 0 ? "grid grid-cols-1 gap-3 sm:grid-cols-2" : "grid grid-cols-1"}>
            <div className={frameCls}>
              <h3 className="mb-2 text-sm font-semibold">Schedule</h3>
              {sessions.length === 0 ? (
                <p className={`text-xs font-normal italic ${muted}`}>Add timed sessions on the left.</p>
              ) : (
                <ul className="space-y-1.5 text-xs font-[450]">
                  {sessions.map((s, i) => (
                    <li key={i}>• {s}</li>
                  ))}
                </ul>
              )}
            </div>
            {passes.length > 0 && (
              <div className={frameCls}>
                <h3 className="mb-2 text-sm font-semibold">Passes &amp; Tracks</h3>
                <ul className="space-y-1.5 text-xs font-[450]">
                  {passes.map((p, i) => (
                    <li key={i}>• {p}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        );
      }

      case "services": {
        const items = cfg
          .split(";")
          .map((x) => {
            const [t, ...rest] = x.split("::");
            return { title: (t || "").trim(), desc: rest.join("::").trim() };
          })
          .filter((x) => x.title || x.desc);
        return (
          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold">
              {page.type === "project" ? "Project Pillars" : "Services"}
            </h3>
            {items.length === 0 ? (
              <p className={`text-xs font-normal italic ${muted}`}>Add items to display here.</p>
            ) : compact ? (
              <ul className="list-disc space-y-1 pl-5 text-xs font-[450] leading-relaxed">
                {items.map((it, i) => (
                  <li key={i}>
                    <span className="font-semibold">{it.title}</span>
                    {it.desc && <span className={muted}> — {it.desc}</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="space-y-2">
                {items.map((it, i) => (
                  <div key={i} className={frameCls}>
                    <div className="text-sm font-semibold">{it.title}</div>
                    {it.desc && <p className={`mt-1 text-xs font-normal leading-relaxed ${muted}`}>{it.desc}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      }

      case "showcase": {
        const items = cfg
          .split(";")
          .map((x) => x.trim())
          .filter(Boolean)
          .map((entry) => {
            const [head = "", status = "", desc = ""] = entry.split("|").map((p) => p.trim());
            const eq = head.indexOf("=");
            const title = eq >= 0 ? head.slice(0, eq).trim() : head;
            const url = eq >= 0 ? head.slice(eq + 1).trim() : "";
            return { title, url, status, desc };
          })
          .filter((x) => x.title);
        return (
          <div className="space-y-2.5">
            <h3 className="text-sm font-semibold">
              {page.type === "portfolio" ? "Selected Works" : "Showcase"}
            </h3>
            {items.length === 0 ? (
              <p className={`text-xs font-normal italic ${muted}`}>Add showcase cards to display here.</p>
            ) : compact ? (
              <ul className="list-disc space-y-1 pl-5 text-xs font-[450] leading-relaxed">
                {items.map((it, i) => (
                  <li key={i}>
                    <span className="font-semibold" style={{ color: linkHex }}>
                      {it.title}
                    </span>
                    {it.status && (
                      <span className={`ml-1.5 rounded px-1 py-0.5 text-[10px] font-semibold uppercase ${dark ? "bg-[#1f1f1f] text-zinc-300" : "bg-[#ececec] text-zinc-700"}`}>
                        {it.status}
                      </span>
                    )}
                    {it.desc && <span className={muted}> — {it.desc}</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {items.map((it, i) => (
                  <div key={i} className={frameCls}>
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="text-sm font-semibold" style={{ color: linkHex }}>
                        {it.title}
                      </span>
                      {it.status && (
                        <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${dark ? "bg-[#1f1f1f] text-zinc-300" : "bg-[#ececec] text-zinc-700"}`}>
                          {it.status}
                        </span>
                      )}
                    </div>
                    {it.desc && <p className={`mt-1.5 text-xs font-normal leading-relaxed ${muted}`}>{it.desc}</p>}
                    {it.url && (
                      <div className={`mt-1.5 truncate text-[11px] font-normal italic ${muted}`}>
                        {it.url.replace(/^https?:\/\//, "")}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      }

      case "experience": {
        const [workRaw = "", awardsRaw = ""] = cfg.split("||");
        const work = workRaw.split(";").map((x) => x.trim()).filter(Boolean);
        const awards = awardsRaw.split(";").map((x) => x.trim()).filter(Boolean);
        return (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-semibold">Working Experience</h3>
              {work.length === 0 ? (
                <p className={`text-xs font-normal italic ${muted}`}>Add work history entries.</p>
              ) : (
                <ul className="list-disc space-y-1.5 pl-4 text-xs font-[450] leading-relaxed">
                  {work.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold">Awards &amp; Highlights</h3>
              {awards.length === 0 ? (
                <p className={`text-xs font-normal italic ${muted}`}>Optional awards or highlights.</p>
              ) : (
                <ul className="list-disc space-y-1.5 pl-4 text-xs font-[450] leading-relaxed">
                  {awards.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        );
      }

      default: {
        const meta = communityWidgets.find((w) => w.kind === slot.kind);
        const raw = (cfg || meta?.defaultCfg || "").trim();
        const parts = raw ? raw.split("::").map((p) => p.trim()) : [];
        const headline = parts[0] || meta?.title || slot.kind;
        const subtitle = parts[1] || "";
        const items = (parts[2] || "").split(";").map((x) => x.trim()).filter(Boolean);
        const ctaRaw = parts[3] || "";
        const ctaEq = ctaRaw.indexOf("=");
        const ctaLabel = ctaEq > 0 ? ctaRaw.slice(0, ctaEq).trim() : "";
        const ctaUrl = ctaEq > 0 ? ctaRaw.slice(ctaEq + 1).trim() : "";
        return (
          <div className={frameCls}>
            <div className="mb-2 flex items-center justify-between border-b border-dashed border-zinc-700/60 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
              <span>Community widget · {slot.kind}</span>
              <span className="opacity-60">&lt;gno-foreign&gt;</span>
            </div>
            <div className="space-y-1.5">
              <div className="text-sm font-bold">{headline}</div>
              {subtitle && <p className="text-xs opacity-80">{subtitle}</p>}
              {items.length > 0 && (
                <div className="space-y-1.5 pt-1 text-xs">
                  {items.map((it, i) => {
                    const el = parseWidgetElement(it);
                    if (el.kind === "divider") {
                      return <hr key={i} className={`my-1 border-t ${dark ? "border-zinc-800" : "border-zinc-200"}`} />;
                    }
                    if (el.kind === "heading") {
                      return <div key={i} className="pt-0.5 text-xs font-bold">{el.text}</div>;
                    }
                    if (el.kind === "paragraph") {
                      return <p key={i} className="opacity-85 leading-relaxed">{el.text}</p>;
                    }
                    if (el.kind === "quote") {
                      return <blockquote key={i} className="border-l-2 border-emerald-500/60 pl-2 italic opacity-85">{el.text}</blockquote>;
                    }
                    if (el.kind === "code") {
                      return <code key={i} className={`inline-block rounded px-1.5 py-0.5 font-mono text-[11px] ${dark ? "bg-zinc-900 text-emerald-300" : "bg-zinc-100 text-emerald-800"}`}>{el.text}</code>;
                    }
                    if (el.kind === "check") {
                      return (
                        <div key={i} className="flex items-start gap-1.5">
                          {el.checked ? <CheckSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" /> : <Square className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-500" />}
                          <span>{el.text}</span>
                        </div>
                      );
                    }
                    if (el.kind === "kv" && el.label?.trim()) {
                      return (
                        <div key={i} className="flex items-start gap-1.5">
                          <span className="text-emerald-400">•</span>
                          <span><span className="font-semibold">{el.label.trim()}:</span> {(el.value ?? "").trim()}</span>
                        </div>
                      );
                    }
                    return (
                      <div key={i} className="flex items-start gap-1.5">
                        <span className="text-emerald-400">•</span>
                        <span>{el.text}</span>
                      </div>
                    );
                  })}
                </div>
              )}
              {ctaLabel && ctaUrl.startsWith("https://") && (
                <div className="pt-1 text-xs font-semibold text-emerald-400">👉 {ctaLabel}</div>
              )}
            </div>
          </div>
        );
      }
    }
  };

  return (
    <div className="flex min-h-full flex-col">
      {/* gnoweb Chrome Header */}
      <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-950/95 px-3.5 py-2 backdrop-blur-sm">
        <div className="flex items-center gap-1 overflow-hidden text-xs font-normal text-zinc-400">
          <span className="rounded bg-zinc-900 px-1.5 py-0.5 font-semibold text-zinc-300">r</span>
          <span>/</span>
          <span className="truncate">croft/v0:</span>
          <span className="truncate rounded bg-zinc-800 px-1.5 py-0.5 font-semibold text-zinc-100">
            {displayHandle}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setDark((d) => !d)}
          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 text-xs font-semibold text-zinc-300 hover:border-zinc-700"
        >
          {dark ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
          {dark ? "Dark" : "Light"}
        </button>
      </div>

      {/* Rendered gnoweb Body */}
      <div className={`flex-1 overflow-x-hidden p-5 pb-16 transition-colors ${themeSurface}`}>
        <div className="mx-auto max-w-xl min-w-0 space-y-4">
          {page.cover && page.cover.startsWith("https://") && (
            <img
              src={page.cover}
              alt="Page cover"
              className="max-h-44 w-full rounded-md border border-zinc-800 object-cover"
            />
          )}

          {/* Inline Bare Emoji (or Portfolio Human Avatar) + H1 Heading — never enclosed in a box */}
          <div className="flex items-center gap-2.5">
            {page.icon ? (
              <span className="shrink-0 text-3xl leading-none" aria-hidden="true">
                {page.icon}
              </span>
            ) : page.type === "portfolio" && avatarURL ? (
              <img
                src={avatarURL}
                alt="Avatar"
                className="h-10 w-10 shrink-0 rounded-full object-cover"
              />
            ) : (
              <span className="shrink-0 text-3xl leading-none" aria-hidden="true">
                {typeMeta.emoji}
              </span>
            )}
            <h1 className="min-w-0 break-words [overflow-wrap:anywhere] text-xl font-bold tracking-tight sm:text-2xl">
              {page.title || page.slug || "Untitled Page"}
            </h1>
          </div>

          {/* Type & Tags Meta Row */}
          <div className={`flex flex-wrap items-center gap-1.5 text-xs font-normal ${muted}`}>
            <span className="font-semibold">
              {typeMeta.emoji} {typeMeta.label}
            </span>
            {page.tags.map((t) => (
              <span
                key={t}
                className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${dark ? "bg-[#1f1f1f] text-zinc-300" : "bg-[#f0f0f0] text-zinc-700"}`}
              >
                #{t}
              </span>
            ))}
          </div>

          {/* Slots */}
          {page.slots.length === 0 ? (
            <div className={`rounded-md border-l-4 border-emerald-500 px-3.5 py-3 text-xs font-normal ${dark ? "bg-emerald-950/25 text-emerald-200" : "bg-emerald-50 text-emerald-900"}`}>
              <strong className="font-semibold">Blank page preview:</strong> Fill in your title and slug, add widgets on the left (or switch to AI Prompt mode), and watch your on-chain gnoweb page render live here.
            </div>
          ) : (
            <div className={compact ? "space-y-2.5" : "space-y-3.5"}>
              {page.slots.map((slot, i) => {
                const slotBytes = new TextEncoder().encode(slot.cfg).length;
                const overLimit = slotBytes > 512;
                return (
                  <div
                    key={slot.id}
                    className={`min-w-0 break-words [overflow-wrap:anywhere] ${compact ? "" : slotCardCls}`}
                  >
                    {compact && i > 0 && <hr className={`mb-2.5 ${dark ? "border-[#292929]" : "border-[#e2e2e2]"}`} />}
                    {overLimit && (
                      <div className={`mb-2 rounded-md border px-2.5 py-1.5 text-[11px] font-semibold ${dark ? "border-red-500/40 bg-red-950/50 text-red-200" : "border-red-300 bg-red-50 text-red-900"}`}>
                        ⚠️ Widget config exceeds 512 B on-chain limit ({slotBytes} / 512 B) — shorten before publishing.
                      </div>
                    )}
                    {renderSlot(slot)}
                  </div>
                );
              })}
            </div>
          )}

          {/* Croft In-Page Footer */}
          <hr className={dark ? "border-[#292929]" : "border-[#e2e2e2]"} />
          <div className={`text-xs font-normal ${muted}`}>
            Built with Croft · <span className="font-semibold" style={{ color: linkHex }}>view source</span> ·{" "}
            <span className="font-semibold" style={{ color: linkHex }}>Croftfile</span> ·{" "}
            <span className="font-semibold" style={{ color: linkHex }}>Edit page</span> ·{" "}
            <span className="font-semibold" style={{ color: linkHex }}>Make yours</span>
          </div>
        </div>
      </div>
    </div>
  );
}
