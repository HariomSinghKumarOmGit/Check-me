import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

export async function GET(req: NextRequest) {
  const rawChannelId =
    req.nextUrl.searchParams.get("channelId") ||
    process.env.YOUTUBE_CHANNEL_ID ||
    "UCHdJYclIMwOqThhvJrwD7FQ";

  const channelId = rawChannelId.trim();
  if (!/^UC[a-zA-Z0-9_-]{20,26}$/.test(channelId)) {
    return NextResponse.json(
      { error: "Invalid YouTube Channel ID (expected UC...)" },
      { status: 400 }
    );
  }

  try {
    const rssUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`;
    const res = await fetch(rssUrl, {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: `YouTube RSS returned ${res.status}` },
        { status: 502 }
      );
    }
    const xml = await res.text();
    const channelTitle =
      decodeXmlEntities(
        (xml.match(/<feed[\s\S]*?<title>([^<]+)<\/title>/) || [])[1] || "YouTube"
      );

    const videos: Array<{
      videoId: string;
      title: string;
      url: string;
      publishedAt: string;
    }> = [];

    const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
    let match: RegExpExecArray | null;
    while ((match = entryRegex.exec(xml)) !== null && videos.length < 10) {
      const block = match[1];
      const videoId = (block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/) || [])[1];
      const rawTitle = (block.match(/<title>([^<]+)<\/title>/) || [])[1];
      const published = (block.match(/<published>([^<]+)<\/published>/) || [])[1];
      if (videoId && rawTitle) {
        videos.push({
          videoId,
          title: decodeXmlEntities(rawTitle),
          url: `https://www.youtube.com/watch?v=${videoId}`,
          publishedAt: published || new Date().toISOString(),
        });
      }
    }

    return NextResponse.json({ channelId, channelTitle, videos });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load YouTube feed" },
      { status: 500 }
    );
  }
}
