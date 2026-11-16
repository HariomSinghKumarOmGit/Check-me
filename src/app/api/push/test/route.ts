import { NextRequest, NextResponse } from "next/server";
import { getStoredDocument, saveStoredDocument } from "@/lib/serverStore";
import { sendWebPushToSubscriptions } from "@/lib/pushServer";
import { PushSubscriptionItem } from "@/types/tracker";

export async function POST(request: NextRequest) {
  try {
    const doc = await getStoredDocument();
    let subs: PushSubscriptionItem[] = doc?.state.pushSubscriptions || [];

    // Optional: client can pass active subscription directly in test payload
    try {
      const body = await request.json();
      if (body?.subscription?.endpoint && body?.subscription?.keys) {
        if (!subs.some(s => s.endpoint === body.subscription.endpoint)) {
          subs = [
            ...subs,
            {
              endpoint: body.subscription.endpoint,
              keys: {
                p256dh: body.subscription.keys.p256dh,
                auth: body.subscription.keys.auth
              },
              createdAt: new Date().toISOString()
            }
          ];
          if (doc?.state) {
            doc.state.pushSubscriptions = subs;
            await saveStoredDocument(doc.state, new Date().toISOString());
          }
        }
      }
    } catch {
      // Body may be empty, proceed with existing subs
    }

    if (subs.length === 0) {
      return NextResponse.json({
        success: false,
        error: "No active push subscriptions found on server. Please grant notification permission and tap 'Enable Push' first."
      }, { status: 400 });
    }

    const { sent, failed } = await sendWebPushToSubscriptions(
      subs,
      "⚡ Check me Test Notification",
      "Apple-like push notifications are live and working across your devices!"
    );

    return NextResponse.json({ success: true, sent, failed });
  } catch (err) {
    return NextResponse.json({ error: "Failed to send test push", details: String(err) }, { status: 500 });
  }
}
