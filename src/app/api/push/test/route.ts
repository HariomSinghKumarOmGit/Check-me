import { NextResponse } from "next/server";
import { getStoredDocument } from "@/lib/serverStore";
import { sendWebPushToSubscriptions } from "@/lib/pushServer";

export async function POST() {
  try {
    const doc = await getStoredDocument();
    if (!doc || !doc.state.pushSubscriptions || doc.state.pushSubscriptions.length === 0) {
      return NextResponse.json({
        success: false,
        error: "No active push subscriptions found. Please enable push notifications on this device first."
      }, { status: 400 });
    }

    const { sent, failed } = await sendWebPushToSubscriptions(
      doc.state.pushSubscriptions,
      "⚡ Test Study Reminder",
      "Apple-like push notifications are live and working across your devices!"
    );

    return NextResponse.json({ success: true, sent, failed });
  } catch (err) {
    return NextResponse.json({ error: "Failed to send test push", details: String(err) }, { status: 500 });
  }
}
