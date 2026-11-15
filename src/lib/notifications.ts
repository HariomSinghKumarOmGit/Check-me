import { DailyTrackingRecord, StudyState } from "@/types/tracker";
import { ML_20_DAY_PLAN } from "@/data/mlPlan";
import { RUST_20_DAY_PLAN } from "@/data/rustPlan";
import { isBeforeDec1 } from "./scoring";

export function getPendingItemsDescription(record: DailyTrackingRecord, state: StudyState): { title: string; body: string; items: string[] } {
  const pending: string[] = [];

  // ML check
  if (!record.mlCompleted) {
    const mlPlan = ML_20_DAY_PLAN.find(p => p.day === state.currentDayML);
    const vids = mlPlan ? `(Videos ${mlPlan.startVid}-${mlPlan.endVid})` : "";
    pending.push(`ML Day ${state.currentDayML} ${vids}`);
  }

  // Rust check
  if (!record.rustCompleted) {
    const rustPlan = RUST_20_DAY_PLAN.find(p => p.day === state.currentDayRust);
    const summary = rustPlan ? `(${rustPlan.summary.slice(0, 30)}...)` : "";
    pending.push(`Rust Day ${state.currentDayRust} ${summary}`);
  }

  // Sitting check
  const sittingMins = record.sittingMinutes || 0;
  if (sittingMins < 240) {
    const leftMins = 240 - sittingMins;
    const h = Math.floor(leftMins / 60);
    const m = leftMins % 60;
    const timeStr = h > 0 ? `${h}h ${m}m` : `${m}m`;
    pending.push(`Sitting Focus: ${timeStr} left to reach 4h baseline`);
  } else if (sittingMins < 360) {
    const leftMins = 360 - sittingMins;
    pending.push(`Sitting Focus: ${leftMins}m left for full 6h goal`);
  }

  // Water check
  const water = record.waterMl || 0;
  if (water < 2000) {
    pending.push(`Water: ${2000 - water}ml left for 2L goal`);
  }

  // College check
  const beforeDec1 = isBeforeDec1(record.date);
  if (!beforeDec1 && (record.collegeStudyMinutes || 0) < 60) {
    pending.push(`College Study: ${60 - (record.collegeStudyMinutes || 0)}m remaining`);
  } else if (beforeDec1 && !record.collegeSkipped && (record.collegeStudyMinutes || 0) < 60) {
    pending.push(`College Study: Optional 1h (skippable before Dec 1)`);
  }

  // Gym check (if Dec 1 onwards)
  if (!beforeDec1 && !record.gymCompleted) {
    pending.push("Gym Workout: not completed yet");
  }

  if (pending.length === 0) {
    return {
      title: "🎉 100% Crushed! Everything Complete Today!",
      body: "You have completed all parallel studies, sitting focus, and health goals. Outstanding discipline!",
      items: ["All goals achieved for today!"]
    };
  }

  return {
    title: `🚨 4-Hour Study Reminder: ${pending.length} Items Left!`,
    body: `Remaining today:\n• ${pending.slice(0, 3).join("\n• ")}${pending.length > 3 ? `\n...and ${pending.length - 3} more` : ""}`,
    items: pending
  };
}

export function playReminderChime() {
  if (typeof window === "undefined") return;
  try {
    const AudioContext = window.AudioContext || (window as unknown as { webkitAudioContext: typeof window.AudioContext }).webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    
    // Play a gentle two-tone chime
    const now = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = "sine";
    osc1.frequency.setValueAtTime(587.33, now); // D5
    osc1.frequency.exponentialRampToValueAtTime(880, now + 0.25); // A5

    osc2.type = "sine";
    osc2.frequency.setValueAtTime(440, now); // A4
    osc2.frequency.exponentialRampToValueAtTime(659.25, now + 0.3); // E5

    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 1.2);
    osc2.stop(now + 1.2);
  } catch (e) {
    console.warn("Audio play prevented:", e);
  }
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return false;
  }
  if (Notification.permission === "granted") return true;
  if (Notification.permission !== "denied") {
    const res = await Notification.requestPermission();
    return res === "granted";
  }
  return false;
}

export function triggerBrowserNotification(title: string, body: string, sound: boolean = true) {
  if (sound) {
    playReminderChime();
  }

  if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
    try {
      if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
        navigator.serviceWorker.ready.then(reg => {
          reg.showNotification(title, {
            body,
            icon: "/favicon.ico",
            badge: "/favicon.ico",
            tag: "study-4hr-reminder",
            data: { url: "/" }
          } as NotificationOptions);
        });
      } else {
        new Notification(title, {
          body,
          icon: "/favicon.ico",
        });
      }
    } catch (e) {
      console.warn("Notification display failed:", e);
    }
  }
}
