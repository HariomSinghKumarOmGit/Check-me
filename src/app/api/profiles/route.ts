import { NextRequest, NextResponse } from "next/server";
import {
  createCustomProfile,
  isLocalRequest,
  listChromeProfiles,
} from "@/lib/chromeProfileServer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!isLocalRequest(req)) {
    return NextResponse.json(
      { error: "Chrome profiles can only be controlled locally." },
      { status: 403 }
    );
  }
  const includeScreenshots =
    req.nextUrl.searchParams.get("screenshots") === "1";
  try {
    const data = await listChromeProfiles(includeScreenshots);
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to list profiles" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  if (!isLocalRequest(req)) {
    return NextResponse.json(
      { error: "Chrome profiles can only be controlled locally." },
      { status: 403 }
    );
  }
  try {
    const body = (await req.json()) as {
      id?: string;
      label?: string;
      category?: string;
      startUrl?: string;
    };
    const label = String(body.label || "").trim();
    const startUrl = String(body.startUrl || "").trim();
    const rawId =
      body.id ||
      label
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") ||
      `site-${Date.now()}`;
    const profile = createCustomProfile({
      id: rawId,
      label: label || rawId,
      category: body.category || "App",
      startUrl,
    });
    return NextResponse.json({ profile }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create profile" },
      { status: 400 }
    );
  }
}
