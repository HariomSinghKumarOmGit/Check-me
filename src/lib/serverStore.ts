import fs from "fs";
import path from "path";
import { StudyState } from "@/types/tracker";
import { list, put } from "@vercel/blob";

const DATA_DIR = path.join(process.cwd(), "data");
const LOCAL_STORE_FILE = path.join(DATA_DIR, "sync-store.json");
const TMP_STORE_FILE = path.join("/tmp", "sync-store.json");

// In-memory cache across serverless warm invocations
let memoryDoc: { state: StudyState; updatedAt: string } | null = null;

// Environment credentials
const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
const GITHUB_REPO = process.env.GITHUB_REPO; // e.g. "owner/study-tracker-sync"
const GITHUB_FILE_PATH = process.env.GITHUB_FILE_PATH || "study-data.json";
const BLOB_READ_WRITE_TOKEN = process.env.BLOB_READ_WRITE_TOKEN;

// 0. Supabase Storage Helper (highest priority when configured)
async function readFromSupabase(): Promise<{ state: StudyState; updatedAt: string } | null> {
  if (!SUPABASE_URL || !SUPABASE_KEY) return null;
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/tracker_state?id=eq.primary&select=state,updated_at&limit=1`,
      {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`
        },
        cache: "no-store"
      }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{ state?: StudyState; updated_at?: string }>;
    if (!rows?.length || !rows[0]?.state) return null;
    return {
      state: rows[0].state,
      updatedAt: rows[0].updated_at || new Date().toISOString()
    };
  } catch (err) {
    console.error("Error reading from Supabase:", err);
    return null;
  }
}

async function writeToSupabase(state: StudyState, updatedAt: string): Promise<boolean> {
  if (!SUPABASE_URL || !SUPABASE_KEY) return false;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/tracker_state`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal"
      },
      body: JSON.stringify({
        id: "primary",
        passcode: state.settings?.syncPasscode || process.env.SYNC_PASSCODE || "TRACKER-2026",
        state,
        updated_at: updatedAt
      })
    });
    return res.ok;
  } catch (err) {
    console.error("Error writing to Supabase:", err);
    return false;
  }
}

// 1. GitHub Repo File Storage Helper
async function readFromGitHub(): Promise<{ state: StudyState; updatedAt: string; sha?: string } | null> {
  if (!GITHUB_TOKEN || !GITHUB_REPO) return null;
  try {
    const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/contents/${GITHUB_FILE_PATH}`, {
      headers: {
        Authorization: `Bearer ${GITHUB_TOKEN}`,
        Accept: "application/vnd.github.v3+json",
        "User-Agent": "Personal-Study-Tracker"
      },
      cache: "no-store"
    });
    if (!res.ok) return null;
    const data = await res.json();
    const content = Buffer.from(data.content, "base64").toString("utf-8");
    const parsed = JSON.parse(content);
    return {
      state: parsed.state || parsed,
      updatedAt: parsed.updatedAt || new Date().toISOString(),
      sha: data.sha
    };
  } catch (err) {
    console.error("Error reading from GitHub:", err);
    return null;
  }
}

async function writeToGitHub(state: StudyState, updatedAt: string): Promise<boolean> {
  if (!GITHUB_TOKEN || !GITHUB_REPO) return false;
  try {
    const payload = JSON.stringify({ state, updatedAt }, null, 2);
    const contentBase64 = Buffer.from(payload).toString("base64");

    for (let attempt = 0; attempt < 2; attempt++) {
      const existing = await readFromGitHub();
      if (attempt === 0 && existing?.state) {
        const prevComparable = JSON.stringify({ ...existing.state, lastSyncedAt: undefined });
        const nextComparable = JSON.stringify({ ...state, lastSyncedAt: undefined });
        if (prevComparable === nextComparable) {
          return true;
        }
      }

      const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/contents/${GITHUB_FILE_PATH}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${GITHUB_TOKEN}`,
          Accept: "application/vnd.github.v3+json",
          "Content-Type": "application/json",
          "User-Agent": "Personal-Study-Tracker"
        },
        body: JSON.stringify({
          message: `Sync study tracker [${updatedAt}]`,
          content: contentBase64,
          sha: existing?.sha
        })
      });

      if (res.ok) return true;
      if (res.status !== 409) return false;
    }
    return false;
  } catch (err) {
    console.error("Error writing to GitHub:", err);
    return false;
  }
}

// 2. Vercel Blob Storage Helper
async function readFromBlob(): Promise<{ state: StudyState; updatedAt: string } | null> {
  if (!BLOB_READ_WRITE_TOKEN) return null;
  try {
    const { blobs } = await list({ prefix: "study-data.json", token: BLOB_READ_WRITE_TOKEN });
    if (blobs.length === 0) return null;
    const latestBlob = blobs[0];
    const res = await fetch(latestBlob.url, { cache: "no-store" });
    if (!res.ok) return null;
    const json = await res.json();
    return {
      state: json.state || json,
      updatedAt: json.updatedAt || new Date().toISOString()
    };
  } catch (err) {
    console.error("Error reading from Blob:", err);
    return null;
  }
}

async function writeToBlob(state: StudyState, updatedAt: string): Promise<boolean> {
  if (!BLOB_READ_WRITE_TOKEN) return false;
  try {
    const payload = JSON.stringify({ state, updatedAt });
    await put("study-data.json", payload, {
      access: "public",
      addRandomSuffix: false,
      token: BLOB_READ_WRITE_TOKEN
    });
    return true;
  } catch (err) {
    console.error("Error writing to Blob:", err);
    return false;
  }
}

// 3. Local Filesystem Helper
function readFromLocal(): { state: StudyState; updatedAt: string } | null {
  try {
    if (fs.existsSync(LOCAL_STORE_FILE)) {
      const content = fs.readFileSync(LOCAL_STORE_FILE, "utf-8");
      const parsed = JSON.parse(content || "{}");
      if (parsed.state) {
        return parsed;
      }
    }
  } catch {
    // Non-fatal, read-only filesystem or fresh file
  }

  try {
    if (fs.existsSync(TMP_STORE_FILE)) {
      const content = fs.readFileSync(TMP_STORE_FILE, "utf-8");
      const parsed = JSON.parse(content || "{}");
      if (parsed.state) {
        return parsed;
      }
    }
  } catch {
    // Non-fatal
  }

  return memoryDoc;
}

function writeToLocal(state: StudyState, updatedAt: string) {
  memoryDoc = { state, updatedAt };
  const serialized = JSON.stringify({ state, updatedAt }, null, 2);

  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(LOCAL_STORE_FILE, serialized, "utf-8");
  } catch {
    // Serverless sandbox filesystem (e.g. Vercel read-only root)
  }

  try {
    fs.writeFileSync(TMP_STORE_FILE, serialized, "utf-8");
  } catch {
    // Non-fatal
  }
}

// Master read function
export async function getStoredDocument(): Promise<{ state: StudyState; updatedAt: string } | null> {
  if (SUPABASE_URL && SUPABASE_KEY) {
    const supa = await readFromSupabase();
    if (supa) return supa;
  }

  if (GITHUB_TOKEN && GITHUB_REPO) {
    const gh = await readFromGitHub();
    if (gh) return { state: gh.state, updatedAt: gh.updatedAt };
  }

  if (BLOB_READ_WRITE_TOKEN) {
    const blob = await readFromBlob();
    if (blob) return blob;
  }

  return readFromLocal();
}

// Master write function
export async function saveStoredDocument(state: StudyState, updatedAt: string): Promise<boolean> {
  memoryDoc = { state, updatedAt };

  if (SUPABASE_URL && SUPABASE_KEY) {
    await writeToSupabase(state, updatedAt);
  }

  if (GITHUB_TOKEN && GITHUB_REPO) {
    await writeToGitHub(state, updatedAt);
  }

  if (BLOB_READ_WRITE_TOKEN) {
    await writeToBlob(state, updatedAt);
  }

  writeToLocal(state, updatedAt);
  return true;
}
