import { NextRequest, NextResponse } from "next/server";
import { getStoredDocument, saveStoredDocument } from "@/lib/serverStore";
import { sendWebPushToSubscriptions } from "@/lib/pushServer";
import { PushSubscriptionItem } from "@/types/tracker";
import {
  getMandatorySlotNotification,
  getCalculatorWakeNotification,
  MandatoryPushSlot
} from "@/data/pushNotificationsPlan";
import { createDefaultRecord } from "@/lib/storage";
import { getISTNow } from "@/lib/dateUtils";
import { getWake4HourStatus } from "@/lib/sleepSchedule";

export async function POST(request: NextRequest) {
  try {
    const doc = await getStoredDocument();
    let subs: PushSubscriptionItem[] = doc?.state.pushSubscriptions || [];

    let customTitle = "";
    let customBody = "";
    let slotParam: string | null = null;

    // Optional: client can pass active subscription directly in test payload
    try {
      const body = await request.json();
      if (body?.slot) {
        slotParam = body.slot;
      }
      if (body?.title) {
        customTitle = body.title;
      }
      if (body?.body) {
        customBody = body.body;
      }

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

    const todayStr = getISTNow().dateStr;
    const todayRecord = doc?.state?.dailyRecords?.[todayStr] || createDefaultRecord(todayStr, doc?.state?.settings?.startDate);

    let title = "⚡ Check me Test Notification";
    let bodyText = "Apple-like push notifications are live and working across your devices!";
    let extraPayload: {
      isAlarm?: boolean;
      alarmSlot?: string;
      alarmKind?: string;
      uploadKind?: string;
      requireInteraction?: boolean;
      tag?: string;
      actions?: Array<{ action: string; title: string }>;
    } | undefined;

    if (slotParam === "7am" || slotParam === "1230pm" || slotParam === "530pm" || slotParam === "9pm") {
      const notif = getMandatorySlotNotification(todayStr, slotParam, todayRecord);
      title = notif.title;
      bodyText = notif.body;
    } else if (slotParam === "calculator") {
      const wakeStatus = getWake4HourStatus(todayRecord, new Date());
      const notif = getCalculatorWakeNotification(todayRecord, wakeStatus);
      title = notif.title;
      bodyText = notif.body;
    } else if (slotParam === "upload_log" || slotParam === "first_log" || slotParam === "second_log" || slotParam === "whats_in_mind") {
      title =
        slotParam === "first_log"
          ? "1st Log Check-in"
          : slotParam === "second_log"
          ? "2nd Log & Pick Platforms"
          : slotParam === "whats_in_mind"
          ? "What's in your mind?"
          : "I need to upload today";
      bodyText = customBody || "Tap to write your 1st log, 2nd log, what's in mind, and choose what to post on.";
      extraPayload = {
        isAlarm: true,
        alarmKind: "upload_log",
        uploadKind: slotParam === "upload_log" ? "upload_today" : slotParam,
        requireInteraction: true,
        tag: `upload-log-test-${Date.now()}`,
        actions: [
          { action: "write_logs", title: "Write Logs" },
          { action: "dismiss", title: "Later" }
        ]
      };
    } else if (slotParam === "automation_error") {
      title = customTitle || "Something Went Wrong";
      bodyText = customBody || "An automation post failed or Chrome needs attention. Tap to open Control Panel.";
      extraPayload = {
        isAlarm: true,
        alarmKind: "automation_error",
        requireInteraction: true,
        tag: `auto-err-test-${Date.now()}`,
        actions: [
          { action: "open_panel", title: "Open Panel" },
          { action: "dismiss", title: "Dismiss" }
        ]
      };
    } else if (slotParam === "start_automation") {
      title = customTitle || "Need to Start Automation";
      bodyText = customBody || "Your Chrome boxes or runner need to be started for today's posts.";
      extraPayload = {
        isAlarm: true,
        alarmKind: "start_automation",
        requireInteraction: true,
        tag: `auto-start-test-${Date.now()}`,
        actions: [
          { action: "open_panel", title: "Open Panel" },
          { action: "dismiss", title: "Dismiss" }
        ]
      };
    } else if (customTitle) {
      title = customTitle;
      bodyText = customBody || bodyText;
    }

    const { sent, failed, invalidEndpoints } = await sendWebPushToSubscriptions(
      subs,
      title,
      bodyText,
      extraPayload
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

    return NextResponse.json({
      success: true,
      sent,
      failed,
      title,
      body: bodyText,
      slot: slotParam
    });
  } catch (err) {
    return NextResponse.json({ error: "Failed to send test push", details: String(err) }, { status: 500 });
  }
}
