import { NextRequest, NextResponse } from "next/server";
import { getPublicVapidKey } from "@/lib/pushServer";
import { getStoredDocument, saveStoredDocument } from "@/lib/serverStore";
import { PushSubscriptionItem, StudyState } from "@/types/tracker";

export async function GET() {
  return NextResponse.json({ publicKey: getPublicVapidKey() });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const sub = body.subscription;

    if (!sub || !sub.endpoint || !sub.keys) {
      return NextResponse.json({ error: "Invalid subscription payload" }, { status: 400 });
    }

    const doc = await getStoredDocument();
    let state: StudyState;
    if (doc) {
      state = doc.state;
    } else {
      return NextResponse.json({ error: "State not initialized yet. Open the app first." }, { status: 400 });
    }

    const subs = state.pushSubscriptions || [];
    const exists = subs.some(s => s.endpoint === sub.endpoint);

    if (!exists) {
      const newItem: PushSubscriptionItem = {
        endpoint: sub.endpoint,
        keys: {
          p256dh: sub.keys.p256dh,
          auth: sub.keys.auth
        },
        createdAt: new Date().toISOString()
      };
      subs.push(newItem);
      state.pushSubscriptions = subs;

      await saveStoredDocument(state, new Date().toISOString());
    }

    return NextResponse.json({ success: true, count: state.pushSubscriptions?.length || 1 });
  } catch (err) {
    return NextResponse.json({ error: "Failed to save subscription", details: String(err) }, { status: 500 });
  }
}
