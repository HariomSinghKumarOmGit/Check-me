import { NextRequest, NextResponse } from "next/server";
import { isLocalRequest } from "@/lib/chromeProfileServer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!isLocalRequest(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY not configured in .env.local" },
      { status: 500 }
    );
  }

  try {
    const body = (await req.json()) as {
      text?: string;
      platform?: string;
      preset?: string;
    };
    const rawText = String(body.text || "").trim();
    if (!rawText) {
      return NextResponse.json({ error: "Missing text" }, { status: 400 });
    }
    const platform = String(body.platform || "x").toLowerCase();
    const preset = String(body.preset || "builder_log");

    const limitHint =
      platform === "x"
        ? "Keep it strictly under 270 characters."
        : platform === "reddit"
        ? "Keep it natural and non-promotional, suitable for a builder/study subreddit."
        : platform === "substack"
        ? "Make it warm, reflective, and crisp like a Substack Note."
        : "Make it clear, scannable, and authentic for LinkedIn (max ~600 characters).";

    const prompt = `Rewrite this daily build-in-public draft with a sharper hook and natural human tone. Do NOT invent metrics, links, or facts that aren't in the draft. Avoid cringe hype or hashtag spam. Voice preset: ${preset}. ${limitHint} Return ONLY the final post text.\n\nDraft:\n${rawText}`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(12000),
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    );

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json(
        { error: `Gemini API (${res.status}): ${errText.slice(0, 180)}` },
        { status: 502 }
      );
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const polished = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!polished) {
      return NextResponse.json(
        { error: "Gemini returned an empty response." },
        { status: 502 }
      );
    }

    return NextResponse.json({ polished, model: "gemini-flash-lite-latest" });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gemini polish failed" },
      { status: 500 }
    );
  }
}
