import { Capacitor } from "@capacitor/core";

/**
 * Resolves API paths cleanly in both web (relative `/api/...`) and
 * native Capacitor app builds (optional `NEXT_PUBLIC_API_BASE_URL`).
 */
export function getApiUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (typeof window === "undefined") return normalized;

  if (Capacitor.isNativePlatform()) {
    const base = (process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(/\/+$/, "");
    if (base) return `${base}${normalized}`;
  }
  return normalized;
}
