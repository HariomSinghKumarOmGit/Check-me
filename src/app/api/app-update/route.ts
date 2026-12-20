import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const sbUrl = (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ""
  ).replace(/\/+$/, "");
  const sbKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    "";

  if (!sbUrl || !sbKey) {
    return NextResponse.json(
      { release: null, error: "Supabase not configured" },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const res = await fetch(
      `${sbUrl}/rest/v1/tracker_state?id=eq.app_release&select=state,updated_at&limit=1`,
      {
        headers: {
          apikey: sbKey,
          Authorization: `Bearer ${sbKey}`,
        },
        cache: "no-store",
      }
    );
    if (!res.ok) {
      return NextResponse.json(
        { release: null, error: `Supabase returned ${res.status}` },
        { status: 200, headers: { "Cache-Control": "no-store" } }
      );
    }
    const rows = (await res.json()) as Array<{ state?: unknown; updated_at?: string }>;
    return NextResponse.json(
      {
        release: rows?.[0]?.state || null,
        updatedAt: rows?.[0]?.updated_at || null,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      { release: null, error: err instanceof Error ? err.message : "Lookup failed" },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }
}
