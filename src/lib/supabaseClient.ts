import { Capacitor } from "@capacitor/core";
import { StudyState } from "@/types/tracker";

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "";

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

function supabaseHeaders(extra?: Record<string, string>): HeadersInit {
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    "Content-Type": "application/json",
    ...(extra || {}),
  };
}

export async function saveFcmTokenToSupabase(
  token: string,
  passcode = "TRACKER-2026"
): Promise<boolean> {
  if (!isSupabaseConfigured() || !token) return false;
  try {
    const platform =
      typeof window !== "undefined" ? Capacitor.getPlatform() : "web";
    const res = await fetch(`${SUPABASE_URL}/rest/v1/fcm_tokens`, {
      method: "POST",
      headers: supabaseHeaders({
        Prefer: "resolution=merge-duplicates,return=minimal",
      }),
      body: JSON.stringify({
        token,
        platform,
        passcode,
        updated_at: new Date().toISOString(),
      }),
    });
    return res.ok;
  } catch (err) {
    console.warn("[Check me] Failed to save FCM token to Supabase:", err);
    return false;
  }
}

export async function fetchStateFromSupabase(
  rowId = "primary"
): Promise<{ state: StudyState; updatedAt: string } | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/tracker_state?id=eq.${encodeURIComponent(rowId)}&select=state,updated_at&limit=1`,
      {
        headers: supabaseHeaders(),
        cache: "no-store",
      }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{
      state: StudyState;
      updated_at: string;
    }>;
    if (!rows?.length || !rows[0]?.state) return null;
    return {
      state: rows[0].state,
      updatedAt: rows[0].updated_at || new Date().toISOString(),
    };
  } catch (err) {
    console.warn("[Check me] Failed to fetch state from Supabase:", err);
    return null;
  }
}

export async function saveStateToSupabase(
  state: StudyState,
  passcode = "TRACKER-2026",
  rowId = "primary"
): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/tracker_state`, {
      method: "POST",
      headers: supabaseHeaders({
        Prefer: "resolution=merge-duplicates,return=minimal",
      }),
      body: JSON.stringify({
        id: rowId,
        passcode,
        state,
        updated_at: new Date().toISOString(),
      }),
    });
    return res.ok;
  } catch (err) {
    console.warn("[Check me] Failed to save state to Supabase:", err);
    return false;
  }
}
