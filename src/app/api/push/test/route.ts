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
      if (body?.subscription?.endpoint && body?.subscription?.keys?.p256dh && body?.subscription?.keys?.auth) {
        const existingIndex = subs.findIndex((s) => s.endpoint === body.subscription.endpoint);
        const newItem: PushSubscriptionItem = {
          endpoint: body.subscription.endpoint,
          keys: {
            p256dh: body.subscription.keys.p256dh,
            auth: body.subscription.keys.auth
          },
          createdAt: new Date().toISOString()
        };

        if (existingIndex >= 0) {
          subs[existingIndex] = newItem;
        } else {
          subs.push(newItem);
        }

        if (doc?.state) {
          doc.state.pushSubscriptions = subs;
          await saveStoredDocument(doc.state, new Date().toISOString());
        }
      }
    } catch {
      // Body may be empty, proceed with existing subs
    }

    if (subs.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "No active push subscriptions found on server. Please grant notification permission and tap 'Enable Push' first."
        },
        { status: 400 }
      );
    }

    const { sent, failed, invalidEndpoints } = await sendWebPushToSubscriptions(
      subs,
      "⚡ Check me Test Notification",
      "Apple-like push notifications are live and working across your devices!"
    );

    if (invalidEndpoints.length > 0 && doc?.state) {
      doc.state.pushSubscriptions = subs.filter((s) => !invalidEndpoints.includes(s.endpoint));
      await saveStoredDocument(doc.state, new Date().toISOString());
    }

    if (sent === 0 && failed > 0) {
      return NextResponse.json(
        {
          success: false,
          sent: 0,
          failed,
          error: "Push service failed to deliver to registered device(s). Endpoint may have expired."
        },
        { status: 502 }
      );
    }

    return NextResponse.json({ success: true, sent, failed });
  } catch (err) {
    return NextResponse.json({ error: "Failed to send test push", details: String(err) }, { status: 500 });
  }
}
