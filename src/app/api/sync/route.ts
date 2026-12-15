import { NextRequest, NextResponse } from "next/server";
import { StudyState } from "@/types/tracker";
import { getStoredDocument, saveStoredDocument } from "@/lib/serverStore";

const SERVER_SYNC_PASSCODE = process.env.SYNC_PASSCODE || process.env.AUTH_SECRET;

function verifyAuth(req: NextRequest, clientPasscode?: string): boolean {
  if (!SERVER_SYNC_PASSCODE) {
    return true;
  }
  const authHeader = req.headers.get("authorization") || "";
  const passcodeHeader = req.headers.get("x-sync-passcode") || clientPasscode || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();

  return token === SERVER_SYNC_PASSCODE || passcodeHeader === SERVER_SYNC_PASSCODE;
}

export async function GET(request: NextRequest) {
  if (!verifyAuth(request)) {
    return NextResponse.json({ error: "Unauthorized. Invalid passcode." }, { status: 401 });
  }

  const doc = await getStoredDocument();
  if (!doc) {
    return NextResponse.json({ success: false, notFound: true, message: "No data document saved yet." });
  }

  return NextResponse.json({ success: true, data: doc.state, updatedAt: doc.updatedAt });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const state: StudyState = body.state;

    if (!state) {
      return NextResponse.json({ error: "Invalid payload: missing state" }, { status: 400 });
    }

    if (!verifyAuth(request, state.settings?.syncPasscode)) {
      return NextResponse.json({ error: "Unauthorized. Invalid passcode." }, { status: 401 });
    }

    const existingDoc = await getStoredDocument();
    
    // CRITICAL: Preserve existing pushSubscriptions so debounced frontend sync doesn't erase them!
    const existingSubs = existingDoc?.state?.pushSubscriptions || [];
    const clientSubs = state.pushSubscriptions || [];
    const mergedSubs = [...clientSubs];
    for (const sub of existingSubs) {
      if (!mergedSubs.some(s => s.endpoint === sub.endpoint)) {
        mergedSubs.push(sub);
      }
    }
    state.pushSubscriptions = mergedSubs;

    // Merge dailyRecords per date using updatedAt so stale tabs don't overwrite newer records
    const existingRecords = existingDoc?.state?.dailyRecords || {};
    const incomingRecords = state.dailyRecords || {};
    const mergedRecords: Record<string, (typeof incomingRecords)[string]> = { ...existingRecords };

    for (const [dateKey, incomingRec] of Object.entries(incomingRecords)) {
      const existingRec = existingRecords[dateKey];
      if (!existingRec) {
        mergedRecords[dateKey] = incomingRec;
        continue;
      }
      const incomingTs = incomingRec.updatedAt ? Date.parse(incomingRec.updatedAt) : 0;
      const existingTs = existingRec.updatedAt ? Date.parse(existingRec.updatedAt) : 0;
      if (incomingTs >= existingTs) {
        mergedRecords[dateKey] = incomingRec;
      }
    }
    state.dailyRecords = mergedRecords;

    // Preserve activeSleep if present on server and not explicitly updated
    if (state.activeSleep === undefined && existingDoc?.state?.activeSleep) {
      state.activeSleep = existingDoc.state.activeSleep;
    }

    const updatedAt = new Date().toISOString();
    state.lastSyncedAt = updatedAt;

    await saveStoredDocument(state, updatedAt);

    return NextResponse.json({ success: true, updatedAt, pushSubscriptionsCount: mergedSubs.length });
  } catch (err) {
    return NextResponse.json({ error: "Failed to save state", details: String(err) }, { status: 500 });
  }
}
