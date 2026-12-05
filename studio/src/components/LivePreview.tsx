"use client";

import React, { useState } from "react";
import {
  PAGE_TYPES,
  resolveAvatarPreviewURL,
  StudioPage,
  WidgetSlot,
} from "@/lib/types";
import { Moon, Sun } from "lucide-react";

interface Props {
  page: StudioPage;
  walletAddress?: string;
}

export default function LivePreview({ page, walletAddress }: Props) {
  const [dark, setDark] = useState(true);
  const avatarURL = resolveAvatarPreviewURL(page.avatar, page.type);
  const typeMeta = PAGE_TYPES.find((p) => p.id === page.type) || PAGE_TYPES[0];
  const handlePrefix = walletAddress && walletAddress.length >= 10 ? walletAddress.slice(0, 10) : "g1youraddr";
  const displayHandle = page.slug ? `${handlePrefix}/${page.slug}` : handlePrefix;

  const surface = dark
    ? "bg-[#0e0e0e] text-[#e2e2e2] border-[#292929]"
    : "bg-white text-[#141414] border-[#e2e2e2]";
  const frameCls = dark
    ? "border border-[#292929] bg-[#141414] rounded-md p-4"
    : "border border-[#e2e2e2] bg-[#fafafa] rounded-md p-4";
  const btnPrimary =
    page.buttons === "outline"
      ? dark
        ? "border border-[#585858] text-[#e2e2e2] bg-transparent"
        : "border border-[#bdbdbd] text-[#141414] bg-transparent"
      : "bg-[#6c3ec9] border border-[#7f49eb] text-white";
  const btnOutline = dark
    ? "border border-[#585858] text-[#e2e2e2] bg-transparent"
    : "border border-[#bdbdbd] text-[#141414] bg-transparent";
  const muted = dark ? "text-[#999]" : "text-[#696969]";

  const renderSlot = (slot: WidgetSlot) => {
    const cfg = slot.cfg.trim();
    switch (slot.kind) {
      case "hero": {
        const parts = cfg.split("::").map((p) => p.trim());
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
        return (
          <div className="space-y-3">
            {img && <img src={img} alt={headline} className="max-h-56 w-full rounded object-cover" />}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <h2 className="text-xl font-bold">{headline}</h2>
                {status && (
                  <span className={`mt-2 inline-block rounded px-2 py-0.5 font-mono text-xs ${dark ? "bg-[#1f1f1f]" : "bg-[#f0f0f0]"}`}>
                    {status}
                  </span>
                )}
              </div>
              <div className="space-y-2 text-sm">
                {subtitle && <p className="leading-relaxed">{subtitle}</p>}
                {ctaLabel && ctaURL && (
                  <div className="font-semibold text-emerald-500">
                    👉 {ctaLabel}{" "}
                    <span className={`font-normal italic ${muted}`}>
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
        return <p className="text-sm leading-relaxed">{cfg || "Bio text..."}</p>;

      case "links": {
        const items = cfg.split(";").map((x) => {
          const eq = x.indexOf("=");
          return eq >= 0 ? { l: x.slice(0, eq).trim(), u: x.slice(eq + 1).trim() } : null;
        }).filter(Boolean) as { l: string; u: string }[];
        return (
          <div>
            <h3 className="mb-2 text-base font-semibold">Links</h3>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {items.map((it, i) => (
                <li key={i}>
                  <span className="font-medium text-emerald-500">{it.l}</span>{" "}
                  <span className={`italic ${muted}`}>({it.u.replace(/^https?:\/\//, "").split("/")[0]})</span>
                </li>
              ))}
            </ul>
          </div>
        );
      }

      case "feed": {
        const isComm = page.type === "community";
        return (
          <div className="space-y-2.5">
            <h3 className="text-base font-semibold">{isComm ? "Member updates" : "Timeline"}</h3>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className={`inline-flex items-center rounded px-2.5 py-1 font-mono text-xs ${btnPrimary}`}>
                ✍️ {isComm ? "Post member update" : "Post to timeline"} ⚡
              </span>
              <span className={`italic ${muted}`}>
                {isComm
                  ? "Member updates · non-members can ❤️ like & 💬 reply below."
                  : "Owner updates · visitors can ❤️ like & 💬 reply below."}
              </span>
            </div>
            <div className={frameCls}>
              <div className="text-xs font-semibold">@{page.slug || "owner"}</div>
              <p className="mt-1.5 text-sm">Your on-chain posts will appear here with UTC timestamps, ❤️ likes, and 💬 replies.</p>
              <div className={`mt-2 flex items-center gap-2 text-xs ${muted}`}>
                <span className="italic">Live UTC timestamp</span>
                <span className={`rounded px-2 py-0.5 font-mono ${btnOutline}`}>❤️ 0 ⚡</span>
                <span className={`rounded px-2 py-0.5 font-mono ${btnOutline}`}>💬 0 ⚡</span>
              </div>
            </div>
          </div>
        );
      }

      case "poll":
        return (
          <div className="space-y-2">
            <h3 className="text-base font-semibold">Poll</h3>
            <div className={`rounded-md border-l-4 border-purple-500 px-3 py-2 text-xs ${dark ? "bg-purple-950/30 text-purple-200" : "bg-purple-50 text-purple-900"}`}>
              <strong>Owner tip:</strong> After publishing, click <strong>Create poll</strong> on-chain to set your question and 2–5 options.
            </div>
            <span className={`inline-flex items-center rounded px-2.5 py-1 font-mono text-xs ${btnOutline}`}>
              📊 Create poll ⚡
            </span>
          </div>
        );

      case "rsvp":
        return (
          <div className="space-y-2">
            <h3 className="text-base font-semibold">Event RSVP</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className={frameCls}>
                <div className="text-sm font-semibold">{page.title || "Event RSVP"}</div>
                <div className="mt-2 font-mono text-xs">░░░░░░░░░░ 0 / 50 seats</div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className={`rounded px-2.5 py-1 font-mono text-xs ${btnPrimary}`}>🎟️ RSVP ⚡</span>
                  <span className={`rounded px-2.5 py-1 font-mono text-xs ${btnOutline}`}>🕵️ Private RSVP ⚡</span>
                </div>
              </div>
              <div className={frameCls}>
                <div className="text-xs font-semibold">Attendees (0)</div>
                <p className={`mt-1.5 text-xs italic ${muted}`}>No attendees yet — claim the first seat!</p>
              </div>
            </div>
          </div>
        );

      case "tipjar":
      case "donate": {
        let amounts = ["1", "5"];
        let goal = "";
        let label = page.title || "Funding Goal";
        for (const p of cfg.split(";")) {
          const s = p.trim();
          if (s.startsWith("amounts=")) amounts = s.slice(8).split(",").map((x) => x.trim()).filter(Boolean);
          else if (s.startsWith("goal=")) goal = s.slice(5).trim();
          else if (s.startsWith("label=")) label = s.slice(6).trim();
        }
        if (slot.kind === "tipjar" && goal) {
          return (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className={frameCls}>
                <div className="text-base font-bold">🎯 {label}</div>
                <div className="mt-2 text-xs">👥 <strong>0 backers</strong> supported this campaign</div>
                <div className="mt-1 text-xs"><strong>0% funded</strong> · <strong>0 / {goal} GNOT</strong></div>
                <div className="mt-2 font-mono text-xs">░░░░░░░░░░</div>
              </div>
              <div className={frameCls}>
                <div className="mb-2 text-sm font-semibold">Fuel the Change</div>
                <div className="flex flex-col gap-1.5">
                  {amounts.map((a, i) => (
                    <span key={i} className={`w-44 rounded px-2.5 py-1 font-mono text-xs ${btnPrimary}`}>
                      ⚡ Fund {a} GNOT ⚡
                    </span>
                  ))}
                  <span className={`w-44 rounded px-2.5 py-1 font-mono text-xs ${btnOutline}`}>⚡ Custom Amount ⚡</span>
                  <span className={`w-44 rounded px-2.5 py-1 font-mono text-xs ${btnOutline}`}>🕵️ Fund Privately ⚡</span>
                </div>
              </div>
            </div>
          );
        }
        const isDonate = slot.kind === "donate" || page.type === "project";
        return (
          <div className="space-y-2">
            <h3 className="text-base font-semibold">{isDonate ? "Donate" : "Tip Jar"}</h3>
            <div className="flex flex-wrap gap-1.5">
              {amounts.map((a, i) => (
                <span key={i} className={`rounded px-2.5 py-1 font-mono text-xs ${btnPrimary}`}>
                  {isDonate ? `${a} GNOT ⚡` : `⚡ Tip ${a} GNOT ⚡`}
                </span>
              ))}
              <span className={`rounded px-2.5 py-1 font-mono text-xs ${btnOutline}`}>
                {isDonate ? "🕵️ Donate privately ⚡" : "🕵️ Tip Privately ⚡"}
              </span>
            </div>
          </div>
        );
      }

      case "guestbook":
        return (
          <div className="space-y-2">
            <h3 className="text-base font-semibold">Guestbook</h3>
            <span className={`inline-flex rounded px-2.5 py-1 font-mono text-xs ${btnOutline}`}>
              ✍️ Sign the guestbook ⚡
            </span>
            <p className={`text-xs italic ${muted}`}>Visitor notes appear with display names, avatars &amp; UTC timestamps.</p>
          </div>
        );

      case "roadmap": {
        const items = cfg.split(";").map((x) => x.trim()).filter(Boolean);
        return (
          <div>
            <h3 className="mb-2 text-base font-semibold">Roadmap</h3>
            <ul className="space-y-1 text-sm">
              {items.map((it, i) => {
                const icon = it.startsWith("[done]") ? "✅" : it.startsWith("[active]") ? "🚧" : it.startsWith("[goal]") ? "🎯" : "🗓️";
                return (
                  <li key={i}>
                    {icon} {it.replace(/^\[(done|active|goal|planned)\]\s*/i, "")}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      }

      case "faq": {
        const items = cfg.split(";").map((x) => {
          const [q, ...a] = x.split("::");
          return { q: (q || "").trim(), a: a.join("::").trim() };
        }).filter((x) => x.q);
        return (
          <div className="space-y-2">
            <h3 className="text-base font-semibold">FAQ</h3>
            {items.map((it, i) => (
              <div key={i} className="text-sm">
                <div className="font-semibold">Q: {it.q}</div>
                <div className={muted}>{it.a}</div>
              </div>
            ))}
          </div>
        );
      }

      case "callout": {
        const [tone, ...rest] = cfg.split("::");
        const msg = rest.length ? rest.join("::").trim() : cfg;
        return (
          <div className={`rounded-md border-l-4 border-emerald-500 px-3 py-2 text-sm ${dark ? "bg-emerald-950/30" : "bg-emerald-50"}`}>
            <span className="mr-1.5 font-mono text-xs uppercase text-emerald-400">[{tone.trim() || "tip"}]</span>
            {msg}
          </div>
        );
      }

      case "code": {
        const [, ...rest] = cfg.split("::");
        const body = rest.length ? rest.join("::").trim() : cfg;
        return (
          <pre className={`overflow-x-auto rounded-md p-3 font-mono text-xs ${dark ? "bg-[#141414]" : "bg-[#f0f0f0]"}`}>
            {body}
          </pre>
        );
      }

      default:
        return (
          <div className={frameCls}>
            <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-emerald-400">
              {slot.kind}
            </div>
            <p className="text-xs leading-relaxed opacity-90">{cfg || "(empty)"}</p>
          </div>
        );
    }
  };

  return (
    <div className="flex h-full flex-col">
      {/* gnoweb Chrome Header */}
      <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-950 px-4 py-2">
        <div className="flex items-center gap-2 overflow-hidden font-mono text-xs text-zinc-400">
          <span className="rounded bg-zinc-900 px-1.5 py-0.5 text-zinc-300">r</span>
          <span>/</span>
          <span>nym-croft001</span>
          <span>/</span>
          <span>croft</span>
          <span>/</span>
          <span>v0</span>
          <span>:</span>
          <span className="truncate rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-100">
            {displayHandle}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setDark((d) => !d)}
          className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-900 px-2 py-1 text-xs text-zinc-300 hover:border-zinc-700"
        >
          {dark ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
          {dark ? "gnoweb Dark" : "gnoweb Light"}
        </button>
      </div>

      {/* Rendered gnoweb Body */}
      <div className={`flex-1 overflow-y-auto p-6 transition-colors ${surface}`}>
        <div className="mx-auto max-w-2xl space-y-5">
          {page.cover && page.cover.startsWith("https://") && (
            <img
              src={page.cover}
              alt="Page cover"
              className="max-h-52 w-full rounded-md border border-zinc-800 object-cover"
            />
          )}

          {/* Inline Page Icon/Avatar + H1 Heading (exact gnoweb parity!) */}
          <div className="flex items-center gap-3">
            {avatarURL && (
              <img
                src={avatarURL}
                alt="Page icon"
                className="h-11 w-11 shrink-0 rounded-lg object-cover"
              />
            )}
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              {page.title || page.slug || "Untitled Page"}
            </h1>
          </div>

          {/* Type & Tags Meta Row */}
          <div className={`flex flex-wrap items-center gap-2 text-xs ${muted}`}>
            <span>
              {typeMeta.emoji} {typeMeta.label}
            </span>
            {page.tags.map((t) => (
              <span
                key={t}
                className={`rounded px-1.5 py-0.5 font-mono ${dark ? "bg-[#1f1f1f] text-zinc-300" : "bg-[#f0f0f0] text-zinc-700"}`}
              >
                #{t}
              </span>
            ))}
          </div>

          {/* Slots */}
          {page.slots.length === 0 ? (
            <div className={`rounded-md border-l-4 border-emerald-500 px-4 py-3 text-xs ${dark ? "bg-emerald-950/25 text-emerald-200" : "bg-emerald-50 text-emerald-900"}`}>
              <strong>Blank page preview:</strong> Add widgets on the left (or switch to AI Prompt mode) and watch your on-chain gnoweb page render live here.
            </div>
          ) : (
            <div className="space-y-5">
              {page.slots.map((slot, i) => (
                <div key={slot.id}>
                  {i > 0 && <hr className={`mb-5 ${dark ? "border-[#292929]" : "border-[#e2e2e2]"}`} />}
                  {renderSlot(slot)}
                </div>
              ))}
            </div>
          )}

          {/* Croft In-Page Footer */}
          <hr className={dark ? "border-[#292929]" : "border-[#e2e2e2]"} />
          <div className={`text-xs ${muted}`}>
            Built with Croft · <span className="text-emerald-500">view source</span> ·{" "}
            <span className="text-emerald-500">Croftfile</span> ·{" "}
            <span className="text-emerald-500">Edit page</span> ·{" "}
            <span className="text-emerald-500">Make yours</span>
          </div>
        </div>
      </div>
    </div>
  );
}
