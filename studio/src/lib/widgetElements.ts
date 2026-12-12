export type WidgetElementKind =
  | "heading"
  | "paragraph"
  | "kv"
  | "bullet"
  | "check"
  | "quote"
  | "code"
  | "divider";

export interface ParsedWidgetElement {
  kind: WidgetElementKind;
  /** Primary text (or heading/paragraph/bullet/check/quote/code content). */
  text: string;
  /** For "kv" (Label | Value): label part. */
  label?: string;
  /** For "kv" (Label | Value): value part. */
  value?: string;
  /** For "check" ([x] / [ ]): checked state (static on gnoweb). */
  checked?: boolean;
}

export type WidgetElementCategory = "Structure" | "Data & Lists" | "Callouts & Code";

export interface WidgetElementOption {
  kind: WidgetElementKind;
  category: WidgetElementCategory;
  label: string;
  shortLabel: string;
  desc: string;
  gnowebMarkdown: string;
  defaultSerialized: string;
  /** When true, at most one instance of this element may exist on a widget canvas. */
  singleton?: boolean;
  badge?: string;
}

/**
 * Strictly gnoweb-supported Markdown / GFM elements allowed inside
 * Croft's <gno-foreign> community widget sandbox (gnoweb v1.8.0).
 *
 * Raw HTML containers (<div>), form inputs (<textarea>, <input type="radio">),
 * and interactive checkboxes are intentionally excluded because croftkit's
 * TierCommunity sanitizer escapes raw HTML and gnoweb has no client-side JS.
 */
export const GNOWEB_WIDGET_ELEMENTS: WidgetElementOption[] = [
  {
    kind: "heading",
    category: "Structure",
    label: "Section Header",
    shortLabel: "Header",
    desc: "Subheading inside the widget to group content cleanly.",
    gnowebMarkdown: "#### Heading",
    defaultSerialized: "[h] ",
    singleton: true,
  },
  {
    kind: "paragraph",
    category: "Structure",
    label: "Text Block",
    shortLabel: "Text",
    desc: "Plain paragraph prose (edited in a multi-line box in Studio).",
    gnowebMarkdown: "Plain paragraph",
    defaultSerialized: "[p] ",
  },
  {
    kind: "kv",
    category: "Data & Lists",
    label: "Key-Value Row",
    shortLabel: "Key / Value",
    desc: "Bold label paired with a value or metric (Label | Value).",
    gnowebMarkdown: "**Label:** Value",
    defaultSerialized: " | ",
  },
  {
    kind: "bullet",
    category: "Data & Lists",
    label: "Bullet Point",
    shortLabel: "Bullet",
    desc: "Standard unordered list item for highlights or features.",
    gnowebMarkdown: "- Bullet item",
    defaultSerialized: "",
  },
  {
    kind: "check",
    category: "Data & Lists",
    label: "Checklist Item",
    shortLabel: "Checklist",
    desc: "GFM task item ([x] / [ ]) rendered as a read-only checkbox on gnoweb.",
    gnowebMarkdown: "- [x] Task item",
    defaultSerialized: "[ ] ",
    badge: "Static on gnoweb",
  },
  {
    kind: "quote",
    category: "Callouts & Code",
    label: "Quote / Note",
    shortLabel: "Quote",
    desc: "Indented Markdown blockquote for notes or announcements.",
    gnowebMarkdown: "> Quoted note",
    defaultSerialized: "[q] ",
  },
  {
    kind: "code",
    category: "Callouts & Code",
    label: "Inline Code / Command",
    shortLabel: "Code",
    desc: "Monospace snippet for addresses, realm paths, or CLI commands.",
    gnowebMarkdown: "`code snippet`",
    defaultSerialized: "[c] ",
  },
  {
    kind: "divider",
    category: "Structure",
    label: "Divider",
    shortLabel: "Divider",
    desc: "Horizontal rule to visually separate sections inside the widget.",
    gnowebMarkdown: "---",
    defaultSerialized: "[hr]",
  },
];

export function parseWidgetElement(raw: string): ParsedWidgetElement {
  const trimmed = raw.trim();
  const lower = trimmed.toLowerCase();

  if (lower === "[hr]" || lower === "---") {
    return { kind: "divider", text: "" };
  }
  if (lower === "[h]" || lower.startsWith("[h] ")) {
    return { kind: "heading", text: trimmed.slice(3).trimStart() };
  }
  if (lower === "[p]" || lower.startsWith("[p] ")) {
    return { kind: "paragraph", text: trimmed.slice(3).trimStart() };
  }
  if (lower === "[q]" || lower.startsWith("[q] ")) {
    return { kind: "quote", text: trimmed.slice(3).trimStart() };
  }
  if (lower === "[c]" || lower.startsWith("[c] ")) {
    return { kind: "code", text: trimmed.slice(3).trimStart() };
  }
  if (lower === "[x]" || lower.startsWith("[x] ")) {
    return { kind: "check", checked: true, text: trimmed.slice(3).trimStart() };
  }
  if (lower === "[ ]" || lower.startsWith("[ ] ")) {
    return { kind: "check", checked: false, text: trimmed.slice(3).trimStart() };
  }

  const pipeIdx = raw.indexOf("|");
  if (pipeIdx >= 0) {
    return {
      kind: "kv",
      text: trimmed,
      label: raw.slice(0, pipeIdx).replace(/ $/, "").trimStart(),
      value: raw.slice(pipeIdx + 1).replace(/^ /, ""),
    };
  }

  return { kind: "bullet", text: raw };
}

export function serializeWidgetElement(el: ParsedWidgetElement): string {
  const clean = (s: string) => s.replace(/\r?\n/g, " ");
  switch (el.kind) {
    case "divider":
      return "[hr]";
    case "heading":
      return `[h] ${clean(el.text)}`;
    case "paragraph":
      return `[p] ${clean(el.text)}`;
    case "quote":
      return `[q] ${clean(el.text)}`;
    case "code":
      return `[c] ${clean(el.text)}`;
    case "check":
      return `${el.checked ? "[x]" : "[ ]"} ${clean(el.text)}`;
    case "kv":
      return `${clean(el.label ?? "")} | ${clean(el.value ?? "")}`;
    case "bullet":
    default:
      return clean(el.text);
  }
}

export function isWidgetElementNonEmpty(raw: string): boolean {
  const el = parseWidgetElement(raw);
  if (el.kind === "divider") return true;
  if (el.kind === "kv") {
    return Boolean((el.label ?? "").trim() || (el.value ?? "").trim());
  }
  return el.text.trim().length > 0;
}

export function getElementMeta(kind: WidgetElementKind): WidgetElementOption {
  return (
    GNOWEB_WIDGET_ELEMENTS.find((o) => o.kind === kind) ??
    GNOWEB_WIDGET_ELEMENTS[3]
  );
}

export function isSingletonWidgetElement(kind: WidgetElementKind): boolean {
  return Boolean(getElementMeta(kind).singleton);
}
