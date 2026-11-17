import { NextRequest, NextResponse } from "next/server";
import { getPublicVapidKey } from "@/lib/pushServer";
import { getStoredDocument, saveStoredDocument } from "@/lib/serverStore";
import { PushSubscriptionItem, StudyState } from "@/types/tracker";
import { createInitialState } from "@/lib/storage";

export async function GET() {
  return NextResponse.json({ publicKey: getPublicVapidKey() });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const sub = body.subscription;

    if (!sub || !sub.endpoint || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) {
      return NextResponse.json(
        { error: "Invalid subscription payload: missing endpoint or encryption keys" },
        { status: 400 }
      );
    }

    const doc = await getStoredDocument();
    let state: StudyState;
    if (doc?.state) {
      state = doc.state;
    } else {
      // Safe fallback: initialize basic state if server document has not been created yet
      state = createInitialState();
    }

    const subs = state.pushSubscriptions || [];
    const existingIndex = subs.findIndex((s) => s.endpoint === sub.endpoint);
    const newItem: PushSubscriptionItem = {
      endpoint: sub.endpoint,
      keys: {
        p256dh: sub.keys.p256dh,
        auth: sub.keys.auth
      },
      createdAt: new Date().toISOString()
    };

    if (existingIndex >= 0) {
      subs[existingIndex] = newItem;
    } else {
      subs.push(newItem);
    }
    state.pushSubscriptions = subs;

    await saveStoredDocument(state, new Date().toISOString());

    return NextResponse.json({ success: true, count: subs.length });
  } catch (err) {
    return NextResponse.json({ error: "Failed to save subscription", details: String(err) }, { status: 500 });
  }
}
