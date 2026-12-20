import { execFile } from "node:child_process";
import { NextRequest, NextResponse } from "next/server";
import {
  isLocalRequest,
  isValidProfileId,
  launchChromeProfile,
  navigateChromeProfile,
} from "@/lib/chromeProfileServer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function copyToClipboard(text: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (process.platform !== "darwin") {
      resolve(false);
      return;
    }
    const child = execFile("pbcopy", [], (err) => {
      resolve(!err);
    });
    child.stdin?.write(text);
    child.stdin?.end();
  });
}

function buildComposerUrl(platform: string, text: string, title?: string): string {
  const safeText = text.trim();
  const safeTitle = (title || safeText.split("\n")[0] || "Daily Build Log").slice(0, 120);

  if (platform === "x") {
    return `https://x.com/compose/post?text=${encodeURIComponent(safeText.slice(0, 280))}`;
  }
  if (platform === "linkedin") {
    return "https://www.linkedin.com/feed/?shareActive=true";
  }
  if (platform === "reddit") {
    return `https://www.reddit.com/submit?type=TEXT&title=${encodeURIComponent(safeTitle)}&text=${encodeURIComponent(safeText)}`;
  }
  if (platform === "substack") {
    return "https://substack.com/home";
  }
  return "https://gemini.google.com/app";
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isLocalRequest(req)) {
    return NextResponse.json(
      { error: "Chrome staging is only available locally." },
      { status: 403 }
    );
  }
  const { id } = await context.params;
  if (!isValidProfileId(id)) {
    return NextResponse.json({ error: "Invalid profile ID" }, { status: 400 });
  }

  try {
    const body = (await req.json()) as {
      text?: string;
      title?: string;
      visible?: boolean;
    };
    const text = String(body.text || "").trim();
    if (!text) {
      return NextResponse.json({ error: "Missing post text" }, { status: 400 });
    }

    const composerUrl = buildComposerUrl(id, text, body.title);
    const copied = await copyToClipboard(text);
    const openVisible = body.visible === true;

    const launched = await launchChromeProfile(id, {
      visible: openVisible,
      url: composerUrl,
    });

    // If profile was already running in the same mode, explicitly navigate to composer
    const profile =
      launched.currentUrl === composerUrl
        ? launched
        : await navigateChromeProfile(id, composerUrl);

    return NextResponse.json({
      profile,
      composerUrl,
      copiedToClipboard: copied,
      note: openVisible
        ? copied
          ? "Draft copied to clipboard (Cmd+V ready) and composer opened in Chrome window."
          : "Composer opened in Chrome window."
        : copied
          ? "Draft copied to clipboard (Cmd+V ready) and staged in Web Box (no app window opened)."
          : "Staged in Web Box (no app window opened).",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to stage post" },
      { status: 500 }
    );
  }
}
