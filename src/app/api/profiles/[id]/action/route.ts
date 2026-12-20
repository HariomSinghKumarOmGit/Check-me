import { NextRequest, NextResponse } from "next/server";
import {
  interactChromeProfile,
  isLocalRequest,
  isValidProfileId,
  launchChromeProfile,
  navigateChromeProfile,
  stopChromeProfile,
  toggleProfileBox,
  type ChromeInteractInput,
} from "@/lib/chromeProfileServer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isLocalRequest(req)) {
    return NextResponse.json(
      { error: "Chrome profiles can only be controlled locally." },
      { status: 403 }
    );
  }
  const { id } = await context.params;
  if (!isValidProfileId(id)) {
    return NextResponse.json({ error: "Invalid profile ID" }, { status: 400 });
  }

  try {
    const body = (await req.json()) as {
      action?: string;
      url?: string;
      input?: ChromeInteractInput;
    };
    const action = String(body.action || "");

    if (action === "show") {
      const profile = await launchChromeProfile(id, { visible: true, url: body.url });
      return NextResponse.json({ profile });
    }
    if (action === "hide" || action === "start_hidden") {
      const profile = await launchChromeProfile(id, { visible: false, url: body.url });
      return NextResponse.json({ profile });
    }
    if (action === "stop") {
      const profile = await stopChromeProfile(id);
      return NextResponse.json({ profile });
    }
    if (action === "toggle_box") {
      const profile = toggleProfileBox(id);
      return NextResponse.json({ profile });
    }
    if (action === "navigate") {
      if (!body.url) {
        return NextResponse.json({ error: "Missing url" }, { status: 400 });
      }
      const profile = await navigateChromeProfile(id, body.url);
      return NextResponse.json({ profile });
    }
    if (action === "interact") {
      if (!body.input || !body.input.type) {
        return NextResponse.json({ error: "Missing interact input" }, { status: 400 });
      }
      const profile = await interactChromeProfile(id, body.input);
      return NextResponse.json({ profile });
    }

    return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Action failed" },
      { status: 500 }
    );
  }
}
