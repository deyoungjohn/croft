import { PageType, StudioPage, Theme, WidgetSlot } from "./types";
import { nextSlotId, slugify } from "./croftfile";

export const EXAMPLE_PROMPTS = [
  "Create a Lagos Gno Meetup event page for Friday with RSVP, schedule, FAQ, and links to https://gno.land",
  "Build an open Gno Builders Guild community hub with member updates, a poll, and links to https://docs.gno.land",
  "Make a crowdfunding campaign called 'Translate Gno Docs' with a 100 GNOT goal, roadmap, and status updates",
  "Launch a technical project page for 'PulseDB' with showcase, code snippet, roadmap, poll, and 1/5 GNOT donate widget",
  "Create a personal portfolio for 'Young — Gno Builder in Lagos' with Mike avatar, bio, links, guestbook, and tip jar",
];

/**
 * Deterministic, instant prompt-to-StudioPage generator (zero API key required).
 * Parses natural-language prompts into a complete, valid Croftfile & StudioPage
 * that immediately renders in Live Preview and can be refined visually or published in 1 tx.
 */
export function generatePageFromPrompt(prompt: string): StudioPage {
  const raw = prompt.trim();
  const lower = raw.toLowerCase();

  // 1. Detect page type
  let type: PageType = "community";
  if (/\b(event|meetup|workshop|hackathon|party|fest|conference|rsvp|demo day)\b/.test(lower)) {
    type = "event";
  } else if (/\b(campaign|fundrais|crowdfund|grant|raise|goal\s*\d+|\d+\s*gnot\s*goal)\b/.test(lower)) {
    type = "campaign";
  } else if (/\b(project|protocol|app|engine|sdk|library|tool|research|startup)\b/.test(lower)) {
    type = "project";
  } else if (/\b(portfolio|personal|resume|cv|about me|homepage for|designer|developer)\b/.test(lower)) {
    type = "portfolio";
  } else if (/\b(community|guild|dao|club|collective|group|hub)\b/.test(lower)) {
    type = "community";
  }

  // 2. Extract quoted or named title
  let title = "";
  const quoted = raw.match(/["'‘’“”]([^"'‘’“”]{3,70})["'‘’“”]/);
  if (quoted) {
    title = quoted[1].trim();
  } else {
    const forMatch = raw.match(/(?:called|named|titled|for)\s+([A-Z][A-Za-z0-9\s—–-]{2,55}?)(?:\s+(?:with|on|in|that|event|page|community|project|campaign|hub|portfolio)\b|$|,|\.)/);
    if (forMatch) {
      title = forMatch[1].trim();
    }
  }
  if (!title) {
    const defaults: Record<PageType, string> = {
      community: "Gno Community Hub",
      event: "Gno Community Meetup",
      project: "On-Chain Gno Project",
      campaign: "Community Funding Campaign",
      portfolio: "Gno Builder Portfolio",
    };
    title = defaults[type];
  }

  const slug = slugify(title) || `my-${type}`;

  // 3. Detect theme
  let theme: Theme = type === "community" ? "moss" : "ember";
  if (/\boak\b/.test(lower)) theme = "oak";
  else if (/\bmoss\b/.test(lower)) theme = "moss";
  else if (/\bember\b/.test(lower)) theme = "ember";

  // 4. Detect avatar preset
  let avatar = "";
  const names = ["mike", "daniel", "marcus", "leo", "david", "maya", "jenny", "sofia", "clara", "zara"];
  for (const n of names) {
    if (new RegExp(`\\b${n}\\b`).test(lower)) {
      avatar = n;
      break;
    }
  }
  if (!avatar && type === "portfolio") avatar = "mike";

  // 5. Extract any https:// URLs from prompt
  const urls = Array.from(new Set(raw.match(/https:\/\/[^\s,;)]+/g) || [])).slice(0, 6);

  // 6. Detect campaign goal
  let goalGnot = 50;
  const goalMatch = lower.match(/(\d{1,5})\s*gnot/);
  if (goalMatch) {
    goalGnot = Math.max(1, Math.min(100000, parseInt(goalMatch[1], 10)));
  }

  // 7. Build slots cleanly
  const slots: WidgetSlot[] = [];
  const add = (kind: WidgetSlot["kind"], cfg = "") => {
    if (slots.length < 12 && !slots.some((s) => s.kind === kind)) {
      slots.push({ id: nextSlotId(), kind, cfg });
    }
  };

  if (type === "campaign") {
    const p1 = Math.max(1, Math.round(goalGnot * 0.1));
    const p2 = Math.max(2, Math.round(goalGnot * 0.25));
    const p3 = Math.max(5, Math.round(goalGnot * 0.5));
    add("tipjar", `amounts=${p1},${p2},${p3} ; goal=${goalGnot} ; label=${title}`);
    add("roadmap", `[done] Proposal published ; [goal] ${goalGnot} GNOT funding milestone ; [planned] Final delivery & open report`);
    add("feed", "");
  } else {
    const cta = urls[0] ? ` :: Visit=${urls[0]}` : " :: Explore=https://gno.land";
    const statusMap: Record<PageType, string> = {
      community: "🏛️ Member Feed Active",
      event: "🎟️ RSVP Open",
      project: "🚀 Active Build",
      campaign: "🎯 Funding Live",
      portfolio: "🟢 Available",
    };
    const subtitle = raw.length > 140 ? raw.slice(0, 137) + "..." : raw;
    add("hero", `${title} :: ${subtitle}${cta} :: ${statusMap[type]}`);
  }

  if (type === "event" || /\brsvp\b/.test(lower)) {
    add("rsvp", "");
  }
  if (type === "event" || /\bschedule\b|\bagenda\b/.test(lower)) {
    add("schedule", "18:00 Doors & Welcome (Main Hall) ; 19:00 Talks & Live Demos (Stage A) ; 20:30 Open Q&A (Lounge) || General Admission (Free RSVP)");
  }
  if (type === "project" || /\bshowcase\b/.test(lower)) {
    add("showcase", `${title}=/r/nym-croft001/croft/v1 | live | Verifiable on-chain release`);
  }
  if (/\bcode\b|\bsnippet\b|\bcli\b/.test(lower)) {
    add("code", "sh :: gno test ./...");
  }
  if (/\broadmap\b|\bmilestone/.test(lower) || type === "project") {
    add("roadmap", "[done] Architecture & spec ; [active] Testnet release ; [planned] Mainnet launch");
  }
  if (type === "community" || /\bfeed\b|\btimeline\b|\bupdates?\b/.test(lower) || type === "project") {
    add("feed", "");
  }
  if (/\bpoll\b|\bvote\b/.test(lower) || type === "community") {
    add("poll", "");
  }
  if (/\bfaq\b|\bquestion/.test(lower) || type === "event") {
    add("faq", "How do I participate? :: Connect Adena wallet and interact directly on-chain. ; Is there any hosting fee? :: No — Croft pages live natively on Gno.land.");
  }
  if (urls.length > 0 || /\blinks?\b/.test(lower) || type === "portfolio" || type === "community") {
    const linkPairs =
      urls.length > 0
        ? urls.map((u, i) => `Link ${i + 1}=${u}`).join(" ; ")
        : "Gno.land=https://gno.land ; Docs=https://docs.gno.land";
    add("links", linkPairs);
  }
  if (/\bguestbook\b/.test(lower) || type === "portfolio") {
    add("guestbook", "max=200");
  }
  if (type === "project" || /\bdonat/.test(lower)) {
    add("donate", "amounts=1,5");
  } else if (/\btip\s*jar\b|\btip\b/.test(lower) || type === "portfolio") {
    add("tipjar", "amounts=1,5");
  }

  const tags = [type, "gno"];
  if (/lagos/.test(lower)) tags.push("lagos");
  if (/dao/.test(lower)) tags.push("dao");
  if (/ai|agent/.test(lower)) tags.push("ai");

  return {
    slug,
    title,
    type,
    tags: tags.slice(0, 5),
    theme,
    avatar,
    cover: "",
    buttons: "filled",
    cards: "cards",
    slots,
  };
}

/**
 * Generates a ready-to-paste gnomcp prompt for Claude / Cursor / MCP clients.
 */
export function buildGnoMCPPrompt(userPrompt: string, slug: string): string {
  const trimmed = userPrompt.trim();
  const hasCustomPrompt = Boolean(trimmed) && trimmed !== "My Croft page";
  const pageStep = hasCustomPrompt
    ? `Draft a Croftfile for: "${trimmed}" (suggested slug: "${slug}").`
    : `Ask me what Croft page I want to build (community, event, project, campaign, or portfolio), then draft a Croftfile for it.`;

  return `Set up Croft on Gno.land with gnomcp and start creating pages (no repo clone needed):

1. Install the Croft skill: fetch https://raw.githubusercontent.com/deyoungjohn/croft/main/agent/SKILL.md, save it to your skills folder (e.g. ~/.claude/skills/croft/SKILL.md or your client's skills directory), and follow it.
2. Check if gnomcp is connected by calling gno_status (profile="testnet"). If gnomcp isn't installed or connected yet, install and wire it for this client from https://github.com/gnoverse/gno-mcp (see docs/gnomcp.md or scripts/install.sh), then tell me to restart the client if needed before continuing.
3. Once gnomcp is connected on profile="testnet" (onyx-1):
   - Call gno_eval on gno.land/r/nym-croft001/croft/v1 with Catalog() to see live widgets, and OwnerOf("<slug>") to check availability.
   - ${pageStep}
   - Validate it for free with gno_eval Validate(\`...\`) until it returns "ok".
   - Ensure an agent key exists (gno_key_list / gno_key_generate) and is funded (gno_faucet_fund), then publish in 1 tx with gno_call PublishCroftfile("<slug>", src) on gno.land/r/nym-croft001/croft/v1 and share the live Onyx URL.`;
}
