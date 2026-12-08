import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const RPC_URLS: Record<string, string> = {
  local: "http://127.0.0.1:26657",
  onyx:
    process.env.NEXT_PUBLIC_ONYX_RPC ||
    "https://rpc.onyx.testnets.gno.land:443",
};

const REALM_PATH =
  process.env.NEXT_PUBLIC_CROFT_REALM_PATH ||
  "gno.land/r/nym-croft001/croft/v0";

function escapeGnoString(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

async function qeval(rpcUrl: string, expr: string): Promise<string | null> {
  const payload = `${REALM_PATH}.${expr}`;
  const b64Data = Buffer.from(payload, "utf8").toString("base64");
  const res = await fetch(rpcUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: "croft-slug-check",
      method: "abci_query",
      params: {
        path: "vm/qeval",
        data: b64Data,
      },
    }),
    cache: "no-store",
  });
  if (!res.ok) return null;
  const json = await res.json();
  const valB64 = json?.result?.response?.ResponseBase?.Data;
  if (!valB64) return null;
  return Buffer.from(valB64, "base64").toString("utf8");
}

function parseGnoStringResult(raw: string | null): string {
  if (!raw) return "";
  // Format: ("g1..." string) or ("" string)
  const m = raw.match(/^\("([^"]*)"\s+string\)/);
  return m ? m[1] : "";
}

function parseGnoBoolResult(raw: string | null): boolean {
  if (!raw) return false;
  return raw.startsWith("(true bool)");
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const network = searchParams.get("network") === "onyx" ? "onyx" : "local";
  const slug = (searchParams.get("slug") || "").trim().toLowerCase();
  const caller = (searchParams.get("caller") || "").trim();
  const pageType = (searchParams.get("type") || "").trim().toLowerCase();

  if (!slug || !/^[a-z0-9_-]{3,40}$/.test(slug)) {
    return NextResponse.json({ available: true, checked: false });
  }

  const rpcUrl = RPC_URLS[network];
  try {
    const ownerRaw = await qeval(rpcUrl, `OwnerOf("${escapeGnoString(slug)}")`);
    if (ownerRaw === null) {
      return NextResponse.json({ available: true, checked: false });
    }
    const owner = parseGnoStringResult(ownerRaw);
    if (!owner) {
      if (pageType === "portfolio" && caller) {
        const existingPortRaw = await qeval(
          rpcUrl,
          `PortfolioOf("${escapeGnoString(caller)}")`
        );
        const existingPort = parseGnoStringResult(existingPortRaw);
        if (existingPort && existingPort !== slug) {
          return NextResponse.json({
            available: false,
            checked: true,
            existing: false,
            owner: "",
            reason: `You already have a portfolio page ("${existingPort}") — max 1 portfolio per wallet.`,
          });
        }
      }
      return NextResponse.json({
        available: true,
        checked: true,
        existing: false,
        owner: "",
      });
    }

    if (caller && owner === caller) {
      return NextResponse.json({
        available: true,
        checked: true,
        existing: true,
        owner,
        editable: true,
      });
    }

    if (caller) {
      const edRaw = await qeval(
        rpcUrl,
        `IsEditor("${escapeGnoString(slug)}", "${escapeGnoString(caller)}")`
      );
      if (parseGnoBoolResult(edRaw)) {
        return NextResponse.json({
          available: true,
          checked: true,
          existing: true,
          owner,
          editable: true,
        });
      }
    }

    return NextResponse.json({
      available: false,
      checked: true,
      existing: true,
      owner,
      editable: false,
      reason: `Slug "${slug}" is already owned by another creator.`,
    });
  } catch {
    return NextResponse.json({ available: true, checked: false });
  }
}
