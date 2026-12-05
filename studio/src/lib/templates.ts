import { PageType, StudioPage, WidgetKind } from "./types";
import { nextSlotId } from "./croftfile";

export interface WidgetMeta {
  kind: WidgetKind;
  label: string;
  category: "Interactive" | "Content" | "Layout";
  desc: string;
  defaultCfg: string;
  stateful?: boolean;
}

export const WIDGET_CATALOG: WidgetMeta[] = [
  // Interactive on-chain stateful widgets
  { kind: "feed", label: "Timeline / Member Updates", category: "Interactive", desc: "On-chain posts with ❤️ likes & 💬 replies", defaultCfg: "", stateful: true },
  { kind: "poll", label: "On-Chain Poll", category: "Interactive", desc: "1-address-1-vote signaling with live bar chart", defaultCfg: "", stateful: true },
  { kind: "rsvp", label: "Event RSVP", category: "Interactive", desc: "Capacity-capped seats, private RSVP & check-ins", defaultCfg: "", stateful: true },
  { kind: "guestbook", label: "Guestbook", category: "Interactive", desc: "Public visitor notes with fair deposit retraction", defaultCfg: "max=200", stateful: true },
  { kind: "donate", label: "Donate (Projects)", category: "Interactive", desc: "Non-custodial 1/5 GNOT + private project donations", defaultCfg: "amounts=1,5", stateful: true },
  { kind: "tipjar", label: "Tip Jar / Funding Goal", category: "Interactive", desc: "Non-custodial tips or capped crowdfunding goal", defaultCfg: "amounts=1,5", stateful: true },
  // Content & layout pure widgets
  { kind: "hero", label: "Hero Banner", category: "Layout", desc: "Two-column headline, subtitle, status badge & CTA", defaultCfg: "Welcome :: Building verifiable on-chain spaces on Gno.land. :: Explore=https://gno.land :: Active" },
  { kind: "bio", label: "Bio / Intro", category: "Content", desc: "Clean markdown introduction paragraph", defaultCfg: "Tell visitors what this page is about." },
  { kind: "links", label: "Links", category: "Content", desc: "Up to 8 verified https:// links with domain badges", defaultCfg: "GitHub=https://github.com/gnolang/gno ; Docs=https://docs.gno.land" },
  { kind: "showcase", label: "Selected Works / Showcase", category: "Layout", desc: "2-column cards for projects, repos, or Gno realms", defaultCfg: "Croft Platform=/r/nym-croft001/croft/v0 | live | Composable on-chain page platform" },
  { kind: "schedule", label: "Event Schedule & Passes", category: "Layout", desc: "Event agenda alongside pass/track highlights", defaultCfg: "18:00 Doors Open (Main Hall) ; 19:00 Live Demos (Stage A) || General Pass (Free RSVP)" },
  { kind: "experience", label: "Experience & Awards", category: "Layout", desc: "Work history & awards split for portfolios", defaultCfg: "Lead Builder @ Croft (2025 - Present) || Gnome Tavern Finalist (2026)" },
  { kind: "services", label: "Services / Pillars", category: "Content", desc: "Structured capability or problem/solution blocks", defaultCfg: "Gno Architecture :: End-to-end Interrealm v2 realms with zero hosting." },
  { kind: "roadmap", label: "Roadmap / Milestones", category: "Content", desc: "Status checklist ([done], [active], [goal], [planned])", defaultCfg: "[done] MVP ; [active] Testnet launch ; [planned] Mainnet" },
  { kind: "faq", label: "FAQ", category: "Content", desc: "Question & answer list for visitors", defaultCfg: "Do I need GNOT? :: Grab free testnet GNOT from the Onyx faucet." },
  { kind: "callout", label: "Callout Box", category: "Content", desc: "Highlighted announcement or warning card", defaultCfg: "tip :: Submissions close 18 Dec 2026!" },
  { kind: "code", label: "Code Snippet", category: "Content", desc: "Fenced CLI or Gno code block", defaultCfg: "sh :: gno test ./..." },
];

export function getWidgetMeta(kind: WidgetKind): WidgetMeta {
  return WIDGET_CATALOG.find((w) => w.kind === kind) || WIDGET_CATALOG[0];
}

export function createStarterPage(templateId: PageType | "project:creative" | "project:research", blank = false): StudioPage {
  if (blank) {
    const pt: PageType = templateId.startsWith("project") ? "project" : (templateId as PageType);
    const labelMap: Record<PageType, string> = {
      community: "My Community",
      event: "My Event",
      project: "My Project",
      campaign: "My Campaign",
      portfolio: "My Portfolio",
    };
    return {
      slug: `my-${pt}`,
      title: labelMap[pt],
      type: pt,
      tags: ["gno"],
      theme: pt === "community" ? "moss" : "ember",
      avatar: pt === "portfolio" ? "mike" : "",
      cover: "",
      buttons: "filled",
      cards: "cards",
      slots: [],
    };
  }

  switch (templateId) {
    case "community":
      return {
        slug: "builders-guild",
        title: "Builders Guild Hub",
        type: "community",
        tags: ["dao", "guild", "builders"],
        theme: "moss",
        avatar: "",
        cover: "",
        buttons: "filled",
        cards: "cards",
        slots: [
          { id: nextSlotId(), kind: "hero", cfg: "Builders Guild :: Open community coordinating packages, reviews, and discussions on Gno.land. :: Docs=https://docs.gno.land :: 🏛️ Member Feed Active" },
          { id: nextSlotId(), kind: "feed", cfg: "" },
          { id: nextSlotId(), kind: "poll", cfg: "" },
          { id: nextSlotId(), kind: "links", cfg: "Docs=https://docs.gno.land ; GitHub=https://github.com/gnolang/gno" },
        ],
      };

    case "event":
      return {
        slug: "luna-lights",
        title: "Luna Lights Fest — On-Chain Event",
        type: "event",
        tags: ["event", "meetup", "gno"],
        theme: "ember",
        avatar: "",
        cover: "",
        buttons: "filled",
        cards: "cards",
        slots: [
          { id: nextSlotId(), kind: "hero", cfg: "Luna Lights Fest :: A compact night of live demos, music, and on-chain community — RSVP & check in with Adena. :: Venue & Map=https://gno.land :: 🎟️ Tickets Open" },
          { id: nextSlotId(), kind: "rsvp", cfg: "" },
          { id: nextSlotId(), kind: "schedule", cfg: "18:00 Doors & Check-In (Main Stage) ; 19:00 Opening Demos & Keynotes (Hall A) ; 21:00 Lightning Talks (Main Stage) || General Admission (Free RSVP) ; Builder Demo Slot (5 min live realm)" },
          { id: nextSlotId(), kind: "faq", cfg: "Do I need GNOT to RSVP? :: Grab free testnet GNOT from the Onyx faucet. ; Can I stay anonymous? :: Yes — use Private RSVP to reserve a seat without displaying your address." },
        ],
      };

    case "campaign":
      return {
        slug: "small-acts",
        title: "Small Acts, Immense Change",
        type: "campaign",
        tags: ["fundraising", "grant", "impact"],
        theme: "ember",
        avatar: "",
        cover: "",
        buttons: "filled",
        cards: "cards",
        slots: [
          { id: nextSlotId(), kind: "tipjar", cfg: "amounts=10,25,50 ; goal=50 ; label=Small Acts, Immense Change." },
          { id: nextSlotId(), kind: "roadmap", cfg: "[done] Community syllabus & outreach ; [goal] 50 GNOT funding sprint ; [planned] Open-source release & impact report" },
          { id: nextSlotId(), kind: "feed", cfg: "" },
        ],
      };

    case "project:creative":
      return {
        slug: "solstice-conservatory",
        title: "Solstice Conservatory — Creative Project",
        type: "project",
        tags: ["design", "creative", "exhibition"],
        theme: "oak",
        avatar: "",
        cover: "",
        buttons: "filled",
        cards: "cards",
        slots: [
          { id: nextSlotId(), kind: "hero", cfg: "Solstice Conservatory :: Identity, wayfinding, and seasonal field monograph for an urban conservatory. :: Exhibition Guide=https://gno.land :: 🎨 Creative Project" },
          { id: nextSlotId(), kind: "services", cfg: "The Problem :: Visitors struggled to navigate six glasshouse biomes without digital clutter. ; The Approach :: Patinated brass wayfinding markers paired with tactile monographs." },
          { id: nextSlotId(), kind: "showcase", cfg: "Brass Biome Markers=https://gno.land | fabrication | Hand-etched directional markers ; Seasonal Monograph=https://docs.gno.land | print | Illustrated botanical pocket guide" },
          { id: nextSlotId(), kind: "roadmap", cfg: "[done] Spatial audit ; [active] Brass fabrication ; [planned] Autumn opening" },
          { id: nextSlotId(), kind: "donate", cfg: "amounts=1,5" },
          { id: nextSlotId(), kind: "feed", cfg: "" },
        ],
      };

    case "project:research":
      return {
        slug: "watershed-atlas",
        title: "Watershed Atlas — Research Project",
        type: "project",
        tags: ["research", "open-data", "ecology"],
        theme: "moss",
        avatar: "",
        cover: "",
        buttons: "filled",
        cards: "cards",
        slots: [
          { id: nextSlotId(), kind: "hero", cfg: "Watershed Atlas :: Community water clarity tracking and open datasets across six urban creeks. :: Open Dataset=https://gno.land :: 🔬 Research Project" },
          { id: nextSlotId(), kind: "services", cfg: "The Method :: Volunteer field sampling paired with quarterly lab verification. ; What Changed :: 18 months of calibrated open data used in 3 local policy briefs." },
          { id: nextSlotId(), kind: "poll", cfg: "" },
          { id: nextSlotId(), kind: "donate", cfg: "amounts=1,5" },
          { id: nextSlotId(), kind: "feed", cfg: "" },
        ],
      };

    case "project":
      return {
        slug: "atlas-sync",
        title: "Atlas Sync — Technical Project",
        type: "project",
        tags: ["systems", "local-first", "gno"],
        theme: "ember",
        avatar: "",
        cover: "",
        buttons: "filled",
        cards: "cards",
        slots: [
          { id: nextSlotId(), kind: "hero", cfg: "Atlas Sync :: Local-first state sync engine for offline-ready web and on-chain apps. :: GitHub Repo=https://github.com/gnolang/gno :: ⚙️ Technical Project" },
          { id: nextSlotId(), kind: "services", cfg: "The Problem :: Client apps break or drop edits when networks flake. ; The Architecture :: Deterministic CRDT merge layer with schema-safe adapters." },
          { id: nextSlotId(), kind: "showcase", cfg: "Deterministic Merge=/r/nym-croft001/croft/v0 | core | Pure state reducer ; Schema Adapters=https://docs.gno.land | v0.4 | Typed storage bindings" },
          { id: nextSlotId(), kind: "code", cfg: "go :: engine := sync.New(schema)" },
          { id: nextSlotId(), kind: "roadmap", cfg: "[done] CRDT core & fuzz tests ; [active] Onyx demo ; [planned] v1.0 release" },
          { id: nextSlotId(), kind: "poll", cfg: "" },
          { id: nextSlotId(), kind: "donate", cfg: "amounts=1,5" },
          { id: nextSlotId(), kind: "feed", cfg: "" },
        ],
      };

    case "portfolio":
    default:
      return {
        slug: "my-portfolio",
        title: "Ada — Product Designer & Gno Builder",
        type: "portfolio",
        tags: ["gno", "design", "builder"],
        theme: "ember",
        avatar: "jenny",
        cover: "",
        buttons: "filled",
        cards: "cards",
        slots: [
          { id: nextSlotId(), kind: "hero", cfg: "Hello! I'm Ada :: Product designer & Gno smart-contract builder crafting zero-hosting on-chain web experiences. :: Talk with me=https://github.com/deyoungjohn/croft :: 🟢 Available for work" },
          { id: nextSlotId(), kind: "experience", cfg: "Lead Gno Builder @ Croft (2025 - Present) ; Product Designer @ Studio (2022 - 2025) || Gnome Tavern Finalist (2026) ; 10+ Live Gno Realms" },
          { id: nextSlotId(), kind: "services", cfg: "Gno Realm Architecture :: End-to-end Interrealm v2 realms with zero hosting. ; Product Design :: Clean, scannable on-chain UIs." },
          { id: nextSlotId(), kind: "showcase", cfg: "Croft Platform=/r/nym-croft001/croft/v0 | live | Composable on-chain page platform ; Croft Poll=/r/nym-croft001/poll/v0 | live | 1-address-1-vote signaling" },
          { id: nextSlotId(), kind: "links", cfg: "GitHub=https://github.com/deyoungjohn/croft ; Gno.land=https://gno.land" },
          { id: nextSlotId(), kind: "feed", cfg: "" },
          { id: nextSlotId(), kind: "guestbook", cfg: "max=200" },
          { id: nextSlotId(), kind: "tipjar", cfg: "amounts=1,5" },
        ],
      };
  }
}
