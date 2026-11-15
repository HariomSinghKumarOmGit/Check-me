import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

// In-memory cache for serverless execution
const memoryStore = new Map<string, { state: unknown; updatedAt: string }>();

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "sync-store.json");

function ensureStoreFile() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DATA_FILE)) {
      fs.writeFileSync(DATA_FILE, JSON.stringify({}), "utf-8");
    }
  } catch {
    // Read-only filesystem fallback (e.g. serverless read-only mode)
  }
}

function readPersistentStore(): Record<string, { state: unknown; updatedAt: string }> {
  try {
    ensureStoreFile();
    if (fs.existsSync(DATA_FILE)) {
      const content = fs.readFileSync(DATA_FILE, "utf-8");
      return JSON.parse(content || "{}");
    }
  } catch {
    // Fall back to memory store
  }
  const obj: Record<string, { state: unknown; updatedAt: string }> = {};
  for (const [key, val] of memoryStore.entries()) {
    obj[key] = val;
  }
  return obj;
}

function writePersistentStore(code: string, data: { state: unknown; updatedAt: string }) {
  memoryStore.set(code, data);
  try {
    ensureStoreFile();
    const existing = readPersistentStore();
    existing[code] = data;
    fs.writeFileSync(DATA_FILE, JSON.stringify(existing, null, 2), "utf-8");
  } catch {
    // If filesystem is read-only (standard Vercel edge/lambda without persistent disk), memory store holds it during instance lifetime
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = (searchParams.get("code") || "").trim().toUpperCase();

  if (!code) {
    return NextResponse.json({ error: "Sync code is required" }, { status: 400 });
  }

  // Check memory store first
  if (memoryStore.has(code)) {
    const entry = memoryStore.get(code)!;
    return NextResponse.json({ success: true, data: entry.state, updatedAt: entry.updatedAt });
  }

  const store = readPersistentStore();
  if (store[code]) {
    memoryStore.set(code, store[code]);
    return NextResponse.json({ success: true, data: store[code].state, updatedAt: store[code].updatedAt });
  }

  return NextResponse.json({ success: false, notFound: true, message: "No data found for this sync code yet." });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const code = (body.code || "").trim().toUpperCase();
    const state = body.state;

    if (!code || !state) {
      return NextResponse.json({ error: "Code and state are required" }, { status: 400 });
    }

    const payload = {
      state,
      updatedAt: new Date().toISOString()
    };

    writePersistentStore(code, payload);

    return NextResponse.json({ success: true, code, updatedAt: payload.updatedAt });
  } catch (err) {
    return NextResponse.json({ error: "Failed to persist state", details: String(err) }, { status: 500 });
  }
}
