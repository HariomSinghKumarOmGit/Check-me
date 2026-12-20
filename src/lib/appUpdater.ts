import { getApiUrl } from "@/lib/apiBase";
import { isSupabaseConfigured } from "@/lib/supabaseClient";

export interface AppReleaseManifest {
  versionCode: number;
  versionName: string;
  apkName: string;
  signed: boolean;
  tag: string;
  downloadUrl: string;
  latestReleaseUrl: string;
  notes?: string;
  builtAt?: string;
}

export interface AppUpdateCheckResult {
  status: "update_available" | "up_to_date" | "unavailable";
  currentVersionCode: number;
  currentVersionName: string;
  latest?: AppReleaseManifest;
  error?: string;
}

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "";

export function getCurrentAppVersion(): { versionCode: number; versionName: string } {
  const rawCode = Number(process.env.NEXT_PUBLIC_APP_VERSION_CODE || "1");
  return {
    versionCode: Number.isFinite(rawCode) && rawCode > 0 ? Math.floor(rawCode) : 1,
    versionName: process.env.NEXT_PUBLIC_APP_VERSION_NAME || "1.0",
  };
}

function isValidManifest(val: unknown): val is AppReleaseManifest {
  if (!val || typeof val !== "object") return false;
  const m = val as Record<string, unknown>;
  return (
    typeof m.versionCode === "number" &&
    typeof m.versionName === "string" &&
    typeof m.downloadUrl === "string"
  );
}

export async function checkForAppUpdate(): Promise<AppUpdateCheckResult> {
  const current = getCurrentAppVersion();
  let latest: AppReleaseManifest | null = null;

  // 1. Direct Supabase read works inside the Android APK even for private GitHub repos
  if (isSupabaseConfigured() && SUPABASE_URL && SUPABASE_KEY) {
    try {
      const res = await fetch(
        `${SUPABASE_URL}/rest/v1/tracker_state?id=eq.app_release&select=state,updated_at&limit=1`,
        {
          headers: {
            apikey: SUPABASE_KEY,
            Authorization: `Bearer ${SUPABASE_KEY}`,
          },
          cache: "no-store",
        }
      );
      if (res.ok) {
        const rows = (await res.json()) as Array<{ state?: unknown }>;
        const candidate = rows?.[0]?.state;
        if (isValidManifest(candidate)) {
          latest = candidate;
        }
      }
    } catch {
      // fall through to API route
    }
  }

  // 2. Fallback to Next.js API route on web/PWA
  if (!latest) {
    try {
      const res = await fetch(getApiUrl("/api/app-update"), { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as { release?: unknown };
        if (isValidManifest(data?.release)) {
          latest = data.release;
        }
      }
    } catch {
      // ignore offline
    }
  }

  if (!latest) {
    return {
      status: "unavailable",
      currentVersionCode: current.versionCode,
      currentVersionName: current.versionName,
      error: "No published GitHub APK release metadata found yet.",
    };
  }

  return {
    status: latest.versionCode > current.versionCode ? "update_available" : "up_to_date",
    currentVersionCode: current.versionCode,
    currentVersionName: current.versionName,
    latest,
  };
}
