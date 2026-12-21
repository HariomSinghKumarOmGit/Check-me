/**
 * Quick Cloud Health Check (zero secrets printed).
 * Verifies that notifications & daily logs are healthy in Supabase
 * independently of your local PC.
 *
 * Usage: node scripts/check-cloud-health.mjs
 */

import fs from "node:fs";
import path from "node:path";

function loadEnvLocal() {
  const envFile = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envFile)) return;
  for (const line of fs.readFileSync(envFile, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const i = trimmed.indexOf("=");
    const k = trimmed.slice(0, i).trim();
    const v = trimmed.slice(i + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[k]) process.env[k] = v;
  }
}

loadEnvLocal();

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  "";

async function supabaseGet(endpoint) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${endpoint}`, {
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
    },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} on ${endpoint}`);
  }
  return res.json();
}

async function main() {
  console.log("Checking Check-me Cloud Notification & Daily Log status...\n");

  const hasFirebase = Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
  const hasBsky = Boolean(process.env.BSKY_HANDLE && process.env.BSKY_APP_PASSWORD);
  const hasDevto = Boolean(process.env.DEVTO_API_KEY);
  const hasX = Boolean(process.env.X_USER_ACCESS_TOKEN);
  const hasLinkedIn = Boolean(process.env.LINKEDIN_ACCESS_TOKEN && process.env.LINKEDIN_AUTHOR_URN);

  console.log(`Supabase URL configured: ${Boolean(SUPABASE_URL)}`);
  console.log(`Supabase Key configured: ${Boolean(SUPABASE_KEY)}`);
  console.log(`Firebase SA (local env): ${hasFirebase}`);
  console.log(
    `Cloud Posting APIs (local env): Bluesky=${hasBsky}, Dev.to=${hasDevto}, X=${hasX}, LinkedIn=${hasLinkedIn}`
  );

  if (!SUPABASE_URL || !SUPABASE_KEY) {
    console.log("\n[WARN] Missing SUPABASE_URL or key in .env.local.");
    return;
  }

  try {
    const [stateRows, tokenRows] = await Promise.all([
      supabaseGet("tracker_state?id=eq.primary&select=updated_at,state&limit=1"),
      supabaseGet("fcm_tokens?select=platform,updated_at"),
    ]);

    const row = stateRows?.[0];
    const updatedAt = row?.updated_at || "never";
    const dailyCount = Object.keys(row?.state?.dailyRecords || {}).length;
    const alertsUnread = (row?.state?.automation?.alerts || []).filter((a) => !a?.read).length;

    console.log(`\n[OK] Supabase tracker_state last synced: ${updatedAt}`);
    console.log(`[OK] Daily log days stored in cloud: ${dailyCount}`);
    console.log(`[OK] Unread automation alerts in cloud: ${alertsUnread}`);
    console.log(`[OK] Registered FCM device tokens: ${tokenRows?.length || 0}`);
    for (const t of tokenRows || []) {
      console.log(`     - ${t.platform || "unknown"} (updated ${t.updated_at || "unknown"})`);
    }
  } catch (err) {
    console.error(`\n[ERROR] Cloud check failed: ${err.message}`);
    process.exitCode = 1;
  }
}

main();
