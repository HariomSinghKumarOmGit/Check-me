import { AlarmToneId, BuiltinAlarmToneId } from "@/types/tracker";

const IDB_NAME = "check_me_alarm_audio_db";
const IDB_VERSION = 1;
const IDB_STORE = "clips";
const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB

export interface CustomAlarmClipMeta {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  createdAt: string;
}

interface StoredClipRecord extends CustomAlarmClipMeta {
  blob: Blob;
}

function openAudioDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB is not available in this browser."));
      return;
    }
    const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Failed to open audio database."));
  });
}

export async function listCustomAlarmClips(): Promise<CustomAlarmClipMeta[]> {
  try {
    const db = await openAudioDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const store = tx.objectStore(IDB_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = ((req.result || []) as StoredClipRecord[]).map(
          ({ id, name, mimeType, size, createdAt }) => ({
            id,
            name,
            mimeType,
            size,
            createdAt,
          })
        );
        items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        resolve(items);
      };
      req.onerror = () => reject(req.error || new Error("Could not read saved tones."));
      tx.oncomplete = () => db.close();
    });
  } catch {
    return [];
  }
}

export async function saveCustomAlarmClip(file: File): Promise<CustomAlarmClipMeta> {
  if (!file) throw new Error("No file selected.");
  const extOk = /\.(mp3|wav|ogg|m4a|webm|aac|flac)$/i.test(file.name);
  if (!file.type.startsWith("audio/") && !extOk) {
    throw new Error("Please choose an audio file (MP3, WAV, OGG, M4A, or WebM).");
  }
  if (file.size > MAX_AUDIO_BYTES) {
    throw new Error("Audio file must be 10 MB or smaller.");
  }

  const record: StoredClipRecord = {
    id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: file.name.replace(/\.[^/.]+$/, "").slice(0, 60) || "Custom Alarm",
    mimeType: file.type || "audio/mpeg",
    size: file.size,
    createdAt: new Date().toISOString(),
    blob: file.slice(0, file.size, file.type || "audio/mpeg"),
  };

  const db = await openAudioDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error("Failed to save custom audio."));
    };
  });

  return {
    id: record.id,
    name: record.name,
    mimeType: record.mimeType,
    size: record.size,
    createdAt: record.createdAt,
  };
}

export async function deleteCustomAlarmClip(id: string): Promise<void> {
  const db = await openAudioDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error("Failed to delete custom audio."));
    };
  });
}

export async function getCustomAlarmClipBlob(id: string): Promise<Blob | null> {
  try {
    const db = await openAudioDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(id);
      req.onsuccess = () => {
        const rec = req.result as StoredClipRecord | undefined;
        resolve(rec?.blob || null);
      };
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
    });
  } catch {
    return null;
  }
}

export function formatAudioSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof window.AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  try {
    const ctx = new AudioCtx();
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  } catch {
    return null;
  }
}

function playBuiltinPulse(
  ctx: AudioContext,
  tone: BuiltinAlarmToneId,
  volume: number
): void {
  const safeVol = Math.max(0.02, Math.min(1, volume));
  const now = ctx.currentTime;
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }

  try {
    if (tone === "classic_alarm") {
      // Classic 4-beep digital alarm clock burst
      [0, 0.14, 0.28, 0.42].forEach((offset) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(1480, now + offset);
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(3200, now + offset);

        gain.gain.setValueAtTime(0.001, now + offset);
        gain.gain.linearRampToValueAtTime(safeVol * 0.16, now + offset + 0.01);
        gain.gain.setValueAtTime(safeVol * 0.16, now + offset + 0.07);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.1);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.11);
      });
      return;
    }

    if (tone === "soft_chime") {
      // Warm ascending major chord chime (C5 -> E5 -> G5 -> C6)
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const start = now + idx * 0.12;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(safeVol * 0.18, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.55);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.6);
      });
      return;
    }

    if (tone === "urgent_siren") {
      // Alternating attention sweep (error / urgent reset)
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(2200, now);

      osc.frequency.setValueAtTime(640, now);
      osc.frequency.linearRampToValueAtTime(1180, now + 0.25);
      osc.frequency.linearRampToValueAtTime(640, now + 0.5);
      osc.frequency.linearRampToValueAtTime(1180, now + 0.75);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(safeVol * 0.15, now + 0.03);
      gain.gain.setValueAtTime(safeVol * 0.15, now + 0.7);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.88);
      return;
    }

    if (tone === "calm_bell") {
      // Resonant singing bell (fundamental + gentle overtone)
      [
        { freq: 528, amp: 0.22, dur: 0.9 },
        { freq: 1056, amp: 0.08, dur: 0.65 },
        { freq: 1584, amp: 0.03, dur: 0.45 },
      ].forEach(({ freq, amp, dur }) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(safeVol * amp, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.05);
      });
      return;
    }

    // Default: double_pulse
    [0, 0.28].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(880, now + offset);
      osc.frequency.setValueAtTime(1046.5, now + offset + 0.08);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(safeVol * 0.26, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.24);
    });
  } catch {
    // Ignore Web Audio autoplay restrictions
  }
}

export function stopSpokenAlert(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

export function speakAlertText(text: string, rate = 1.0, volume = 0.9): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const clean = text.trim();
  if (!clean) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(clean);
    utter.rate = Math.max(0.7, Math.min(1.4, rate));
    utter.volume = Math.max(0.1, Math.min(1, volume));
    utter.lang = "en-US";
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore speech synthesis errors on restricted devices
  }
}

export interface AlarmPlaybackOptions {
  tone: AlarmToneId;
  fallbackTone?: BuiltinAlarmToneId;
  volume?: number;
  vibrate?: boolean;
  durationSeconds: number;
  speakText?: string;
  ttsRate?: number;
  onTick?: (remainingSeconds: number) => void;
  onAutoStop?: () => void;
  onFallbackUsed?: () => void;
}

export interface AlarmPlaybackHandle {
  stop: () => void;
  mute: () => void;
  unmute: () => void;
}

export function startAlarmPlayback(opts: AlarmPlaybackOptions): AlarmPlaybackHandle {
  if (typeof window === "undefined") {
    return { stop: () => {}, mute: () => {}, unmute: () => {} };
  }

  let stopped = false;
  let muted = false;
  let remaining = Math.max(1, Math.round(opts.durationSeconds));
  let ctx: AudioContext | null = null;
  let audioEl: HTMLAudioElement | null = null;
  let objectUrl: string | null = null;
  let pulseMode: "builtin" | "custom" = "builtin";
  let spokenCount = 0;

  const volume = typeof opts.volume === "number" ? Math.max(0, Math.min(1, opts.volume)) : 0.8;
  const fallbackTone: BuiltinAlarmToneId = opts.fallbackTone || "double_pulse";
  const resolvedBuiltin: BuiltinAlarmToneId = opts.tone.startsWith("custom:")
    ? fallbackTone
    : (opts.tone as BuiltinAlarmToneId);

  const vibePattern =
    resolvedBuiltin === "urgent_siren"
      ? [350, 80, 350, 80, 350]
      : resolvedBuiltin === "soft_chime" || resolvedBuiltin === "calm_bell"
      ? [120, 120, 120]
      : [260, 110, 260];

  const pulseIntervalMs =
    resolvedBuiltin === "calm_bell"
      ? 1600
      : resolvedBuiltin === "soft_chime"
      ? 1400
      : 1000;
  let lastPulseAt = 0;

  const triggerBuiltinOrVibe = () => {
    if (stopped || muted) return;
    if (opts.vibrate !== false) {
      try {
        if ("vibrate" in navigator) {
          navigator.vibrate(vibePattern);
        }
      } catch {
        // ignore
      }
    }
    if (pulseMode === "builtin") {
      if (!ctx) ctx = getAudioContext();
      if (ctx) {
        playBuiltinPulse(ctx, resolvedBuiltin, volume);
      }
    }
  };

  // Start custom clip asynchronously if selected
  if (opts.tone.startsWith("custom:")) {
    const clipId = opts.tone.slice("custom:".length);
    getCustomAlarmClipBlob(clipId)
      .then((blob) => {
        if (stopped) return;
        if (!blob) {
          opts.onFallbackUsed?.();
          pulseMode = "builtin";
          triggerBuiltinOrVibe();
          return;
        }
        objectUrl = URL.createObjectURL(blob);
        audioEl = new Audio(objectUrl);
        audioEl.loop = true;
        audioEl.volume = volume;
        if (muted) audioEl.muted = true;
        pulseMode = "custom";
        audioEl
          .play()
          .then(() => {
            if (stopped && audioEl) {
              audioEl.pause();
            }
          })
          .catch(() => {
            // Autoplay blocked or corrupt file -> fallback to Web Audio tone
            pulseMode = "builtin";
            opts.onFallbackUsed?.();
            triggerBuiltinOrVibe();
          });
      })
      .catch(() => {
        if (stopped) return;
        pulseMode = "builtin";
        opts.onFallbackUsed?.();
        triggerBuiltinOrVibe();
      });
  } else {
    lastPulseAt = Date.now();
    triggerBuiltinOrVibe();
  }

  // Spoken TTS alert (initial read + optional gentle repeat at 22s mark)
  if (opts.speakText && !muted) {
    spokenCount = 1;
    // Slight delay so initial tone cue lands before speech
    window.setTimeout(() => {
      if (!stopped && !muted && opts.speakText) {
        speakAlertText(opts.speakText, opts.ttsRate ?? 1.0, Math.min(1, volume + 0.15));
      }
    }, 350);
  }

  opts.onTick?.(remaining);

  let elapsedSeconds = 0;
  const intervalId = window.setInterval(() => {
    if (stopped) return;
    elapsedSeconds += 1;
    remaining -= 1;

    if (remaining <= 0) {
      stop();
      opts.onAutoStop?.();
      return;
    }
    opts.onTick?.(remaining);

    if (pulseMode === "builtin") {
      const now = Date.now();
      if (now - lastPulseAt >= pulseIntervalMs - 50) {
        lastPulseAt = now;
        triggerBuiltinOrVibe();
      }
    } else if (opts.vibrate !== false && !muted && elapsedSeconds % 2 === 0) {
      try {
        if ("vibrate" in navigator) navigator.vibrate(vibePattern);
      } catch {
        // ignore
      }
    }

    if (opts.speakText && !muted && spokenCount < 2 && elapsedSeconds === 22) {
      spokenCount += 1;
      speakAlertText(opts.speakText, opts.ttsRate ?? 1.0, Math.min(1, volume + 0.15));
    }
  }, 1000);

  const stop = () => {
    if (stopped) return;
    stopped = true;
    window.clearInterval(intervalId);
    stopSpokenAlert();
    try {
      if ("vibrate" in navigator) navigator.vibrate(0);
    } catch {
      // ignore
    }
    if (audioEl) {
      try {
        audioEl.pause();
        audioEl.src = "";
      } catch {
        // ignore
      }
      audioEl = null;
    }
    if (objectUrl) {
      try {
        URL.revokeObjectURL(objectUrl);
      } catch {
        // ignore
      }
      objectUrl = null;
    }
    if (ctx) {
      try {
        ctx.close().catch(() => {});
      } catch {
        // ignore
      }
      ctx = null;
    }
  };

  const mute = () => {
    muted = true;
    stopSpokenAlert();
    if (audioEl) audioEl.muted = true;
    try {
      if ("vibrate" in navigator) navigator.vibrate(0);
    } catch {
      // ignore
    }
  };

  const unmute = () => {
    muted = false;
    if (audioEl) {
      audioEl.muted = false;
      audioEl.play().catch(() => {});
    }
  };

  return { stop, mute, unmute };
}

export function previewAlarmTone(params: {
  tone: AlarmToneId;
  fallbackTone?: BuiltinAlarmToneId;
  volume?: number;
  vibrate?: boolean;
  speakText?: string;
  ttsRate?: number;
  durationSeconds?: number;
  onStop?: () => void;
}): () => void {
  const handle = startAlarmPlayback({
    tone: params.tone,
    fallbackTone: params.fallbackTone,
    volume: params.volume ?? 0.8,
    vibrate: params.vibrate ?? true,
    durationSeconds: params.durationSeconds ?? 4,
    speakText: params.speakText,
    ttsRate: params.ttsRate,
    onAutoStop: params.onStop,
  });
  return handle.stop;
}
