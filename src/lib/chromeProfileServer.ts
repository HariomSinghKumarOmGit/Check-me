import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type {
  ChromeProfileInfo,
  ChromeProfileStatus,
  SocialPlatform,
} from "@/types/tracker";

interface StoredProfile {
  id: string;
  label: string;
  category: string;
  platform: SocialPlatform | "gemini" | "custom";
  startUrl: string;
  port: number;
  boxEnabled: boolean;
  isVisible: boolean;
  pid?: number;
  status: ChromeProfileStatus;
  statusMessage: string;
  currentUrl: string;
  title?: string;
  lastUpdated: string;
}

interface CdpTarget {
  id: string;
  type: string;
  title: string;
  url: string;
  webSocketDebuggerUrl?: string;
}

const PROFILES_ROOT = path.join(process.cwd(), ".chrome-profiles");
const REGISTRY_FILE = path.join(PROFILES_ROOT, "registry.json");
const BASE_DEBUG_PORT = 9321;

const DEFAULT_PROFILES: StoredProfile[] = [
  {
    id: "x",
    label: "X",
    category: "Posts",
    platform: "x",
    startUrl: "https://x.com/home",
    currentUrl: "https://x.com/home",
    port: 9321,
    boxEnabled: false,
    isVisible: false,
    status: "stopped",
    statusMessage: "Paused — X flagged a temporary bot label. Leaving X alone to cool down.",
    lastUpdated: new Date().toISOString(),
  },
  {
    id: "linkedin",
    label: "LinkedIn",
    category: "Posts",
    platform: "linkedin",
    startUrl: "https://www.linkedin.com/feed/",
    currentUrl: "https://www.linkedin.com/feed/",
    port: 9322,
    boxEnabled: true,
    isVisible: false,
    status: "stopped",
    statusMessage: "Ready — click Show Window to sign in to LinkedIn.",
    lastUpdated: new Date().toISOString(),
  },
  {
    id: "youtube",
    label: "YouTube",
    category: "@Daiylogs",
    platform: "youtube",
    startUrl: "https://www.youtube.com/@Daiylogs",
    currentUrl: "https://www.youtube.com/@Daiylogs",
    port: 9323,
    boxEnabled: true,
    isVisible: false,
    status: "stopped",
    statusMessage: "Attached channel @Daiylogs — ready to monitor lives.",
    lastUpdated: new Date().toISOString(),
  },
  {
    id: "reddit",
    label: "Reddit",
    category: "Posts",
    platform: "reddit",
    startUrl: "https://www.reddit.com/",
    currentUrl: "https://www.reddit.com/",
    port: 9324,
    boxEnabled: true,
    isVisible: false,
    status: "stopped",
    statusMessage: "Ready — click Show Window to sign in to Reddit.",
    lastUpdated: new Date().toISOString(),
  },
  {
    id: "substack",
    label: "Substack",
    category: "Notes",
    platform: "substack",
    startUrl: "https://substack.com/home",
    currentUrl: "https://substack.com/home",
    port: 9325,
    boxEnabled: true,
    isVisible: false,
    status: "stopped",
    statusMessage: "Ready — click Show Window to sign in to Substack.",
    lastUpdated: new Date().toISOString(),
  },
  {
    id: "gemini",
    label: "Gemini",
    category: "Studio",
    platform: "gemini",
    startUrl: "https://gemini.google.com/app",
    currentUrl: "https://gemini.google.com/app",
    port: 9326,
    boxEnabled: true,
    isVisible: false,
    status: "stopped",
    statusMessage: "Dedicated Chrome profile for Gemini images, screenshots & prompts.",
    lastUpdated: new Date().toISOString(),
  },
  {
    id: "bluesky",
    label: "Bluesky",
    category: "Global",
    platform: "custom",
    startUrl: "https://bsky.app/",
    currentUrl: "https://bsky.app/",
    port: 9327,
    boxEnabled: true,
    isVisible: false,
    status: "stopped",
    statusMessage: "Ready — sign in to Bluesky (US & Brazil reach) or add API app password.",
    lastUpdated: new Date().toISOString(),
  },
  {
    id: "devto",
    label: "Dev.to",
    category: "Articles",
    platform: "custom",
    startUrl: "https://dev.to/new",
    currentUrl: "https://dev.to/new",
    port: 9328,
    boxEnabled: true,
    isVisible: false,
    status: "stopped",
    statusMessage: "Ready — sign in to Dev.to or add DEVTO_API_KEY for 24/7 cloud posts.",
    lastUpdated: new Date().toISOString(),
  },
  {
    id: "threads",
    label: "Threads",
    category: "Later",
    platform: "custom",
    startUrl: "https://www.threads.net/",
    currentUrl: "https://www.threads.net/",
    port: 9329,
    boxEnabled: false,
    isVisible: false,
    status: "stopped",
    statusMessage: "Disabled until you create & sign in to a Threads account.",
    lastUpdated: new Date().toISOString(),
  },
];

const globalForProfiles = globalThis as unknown as {
  __checkMeChromeRegistry?: Map<string, StoredProfile>;
};

function findChromeBinary(): string | null {
  const candidates = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean) as string[];

  for (const bin of candidates) {
    if (fs.existsSync(bin)) return bin;
  }
  return null;
}

function ensureRootDir() {
  if (!fs.existsSync(PROFILES_ROOT)) {
    fs.mkdirSync(PROFILES_ROOT, { recursive: true });
  }
}

function saveRegistry(map: Map<string, StoredProfile>) {
  ensureRootDir();
  const list = Array.from(map.values());
  fs.writeFileSync(REGISTRY_FILE, JSON.stringify(list, null, 2), "utf8");
}

function getRegistry(): Map<string, StoredProfile> {
  if (globalForProfiles.__checkMeChromeRegistry) {
    return globalForProfiles.__checkMeChromeRegistry;
  }
  ensureRootDir();
  const map = new Map<string, StoredProfile>();

  let loaded: StoredProfile[] = [];
  if (fs.existsSync(REGISTRY_FILE)) {
    try {
      loaded = JSON.parse(fs.readFileSync(REGISTRY_FILE, "utf8")) as StoredProfile[];
    } catch {
      loaded = [];
    }
  }

  for (const def of DEFAULT_PROFILES) {
    const existing = loaded.find((p) => p.id === def.id);
    map.set(def.id, existing ? { ...def, ...existing } : { ...def });
  }
  for (const item of loaded) {
    if (!map.has(item.id)) {
      map.set(item.id, item);
    }
  }

  globalForProfiles.__checkMeChromeRegistry = map;
  saveRegistry(map);
  return map;
}

export function isValidProfileId(id: string): boolean {
  return /^[a-z0-9_-]{1,32}$/.test(id);
}

export function sanitizeHttpUrl(raw: string): string | null {
  try {
    const trimmed = raw.trim();
    const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withScheme);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function isLoginOrChallengeUrl(url: string, title = ""): boolean {
  const lower = `${url} ${title}`.toLowerCase();
  return [
    "accounts.google.com/signin",
    "accounts.google.com/v3/signin",
    "accounts.google.com/servicelogin",
    "x.com/i/flow/login",
    "twitter.com/i/flow/login",
    "x.com/login",
    "linkedin.com/login",
    "linkedin.com/uas/login",
    "linkedin.com/checkpoint",
    "reddit.com/login",
    "substack.com/sign-in",
    "/challenge",
    "captcha",
    "verify you are human",
    "two-factor",
  ].some((marker) => lower.includes(marker));
}

async function fetchCdpTargets(port: number): Promise<CdpTarget[] | null> {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/json/list`, {
      signal: AbortSignal.timeout(900),
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as CdpTarget[];
  } catch {
    return null;
  }
}

function sendCdpCommand<T = Record<string, unknown>>(
  wsUrl: string,
  method: string,
  params: Record<string, unknown> = {},
  timeoutMs = 3500
): Promise<T> {
  return new Promise((resolve, reject) => {
    const WS = globalThis.WebSocket;
    if (!WS) {
      reject(new Error("Node WebSocket unavailable"));
      return;
    }
    const ws = new WS(wsUrl);
    const id = Math.floor(Math.random() * 1e6);
    const timer = setTimeout(() => {
      try {
        ws.close();
      } catch {
        // ignore
      }
      reject(new Error(`CDP timeout: ${method}`));
    }, timeoutMs);

    ws.addEventListener("open", () => {
      ws.send(JSON.stringify({ id, method, params }));
    });
    ws.addEventListener("message", (event) => {
      try {
        const msg = JSON.parse(String(event.data));
        if (msg.id !== id) return;
        clearTimeout(timer);
        try {
          ws.close();
        } catch {
          // ignore
        }
        if (msg.error) {
          reject(new Error(msg.error.message || `CDP error in ${method}`));
        } else {
          resolve((msg.result || {}) as T);
        }
      } catch {
        // ignore non-JSON
      }
    });
    ws.addEventListener("error", () => {
      clearTimeout(timer);
      reject(new Error(`CDP socket error: ${method}`));
    });
  });
}

async function getBrowserWsUrl(port: number): Promise<string | null> {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/json/version`, {
      signal: AbortSignal.timeout(900),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { webSocketDebuggerUrl?: string };
    return data.webSocketDebuggerUrl || null;
  } catch {
    return null;
  }
}

async function capturePageScreenshot(target: CdpTarget): Promise<string | null> {
  if (!target.webSocketDebuggerUrl) return null;
  try {
    const result = await sendCdpCommand<{ data?: string }>(
      target.webSocketDebuggerUrl,
      "Page.captureScreenshot",
      { format: "jpeg", quality: 58 },
      4000
    );
    if (!result?.data) return null;
    return `data:image/jpeg;base64,${result.data}`;
  } catch {
    return null;
  }
}

async function sleep(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForPort(port: number, shouldBeOpen: boolean, maxMs = 6000): Promise<boolean> {
  const start = Date.now();
  while (Date.now() - start < maxMs) {
    const alive = Boolean(await fetchCdpTargets(port));
    if (alive === shouldBeOpen) return true;
    await sleep(250);
  }
  return false;
}

export async function stopChromeProfile(id: string): Promise<ChromeProfileInfo> {
  const map = getRegistry();
  const profile = map.get(id);
  if (!profile) throw new Error(`Unknown profile: ${id}`);

  const browserWs = await getBrowserWsUrl(profile.port);
  if (browserWs) {
    try {
      await sendCdpCommand(browserWs, "Browser.close", {}, 1500);
    } catch {
      // fall through to signal kill
    }
    await waitForPort(profile.port, false, 2500);
  }

  if (profile.pid) {
    try {
      process.kill(profile.pid, "SIGTERM");
    } catch {
      // already exited
    }
  }

  profile.pid = undefined;
  profile.isVisible = false;
  profile.status = "stopped";
  profile.statusMessage = "Closed. Login session is saved on disk.";
  profile.lastUpdated = new Date().toISOString();
  saveRegistry(map);
  return { ...profile, screenshotDataUrl: null };
}

export async function launchChromeProfile(
  id: string,
  options: { visible: boolean; url?: string }
): Promise<ChromeProfileInfo> {
  const chromeBin = findChromeBinary();
  if (!chromeBin) {
    throw new Error("Google Chrome binary not found. Install Chrome or set CHROME_PATH.");
  }

  const map = getRegistry();
  const profile = map.get(id);
  if (!profile) throw new Error(`Unknown profile: ${id}`);

  const targetUrl = (options.url && sanitizeHttpUrl(options.url)) || profile.currentUrl || profile.startUrl;
  const userDataDir = path.join(PROFILES_ROOT, id);
  fs.mkdirSync(userDataDir, { recursive: true });

  // Cleanly stop any running instance for this profile before switching mode
  const existingTargets = await fetchCdpTargets(profile.port);
  if (existingTargets) {
    if (profile.isVisible === options.visible && !options.url) {
      // Already running in the desired mode; bring front if visible
      if (options.visible && existingTargets[0]?.webSocketDebuggerUrl) {
        try {
          await sendCdpCommand(existingTargets[0].webSocketDebuggerUrl, "Page.bringToFront");
        } catch {
          // ignore
        }
      }
      return toProfileInfo(profile, true);
    }
    await stopChromeProfile(id);
  }

  const args = [
    `--user-data-dir=${userDataDir}`,
    `--remote-debugging-port=${profile.port}`,
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--window-size=1280,820",
  ];

  if (options.visible) {
    args.push(`--new-window`, targetUrl);
  } else {
    args.push("--headless=new", targetUrl);
  }

  profile.status = "starting";
  profile.statusMessage = options.visible
    ? "Opening interactive Chrome window..."
    : "Starting hidden background Chrome...";
  profile.lastUpdated = new Date().toISOString();
  saveRegistry(map);

  const child = spawn(chromeBin, args, {
    detached: true,
    stdio: "ignore",
  });
  child.unref();

  profile.pid = child.pid;
  profile.isVisible = options.visible;
  profile.currentUrl = targetUrl;
  saveRegistry(map);

  const ready = await waitForPort(profile.port, true, 7000);
  if (!ready) {
    profile.status = "error";
    profile.statusMessage = "Chrome started, waiting for debug port timed out.";
    saveRegistry(map);
    return { ...profile, screenshotDataUrl: null };
  }

  profile.status = options.visible ? "running_visible" : "running_hidden";
  profile.statusMessage = options.visible
    ? "Window open — sign in or finish any prompt, then click Hide."
    : "Running hidden in background.";
  profile.lastUpdated = new Date().toISOString();
  saveRegistry(map);

  return toProfileInfo(profile, true);
}

export async function navigateChromeProfile(
  id: string,
  rawUrl: string
): Promise<ChromeProfileInfo> {
  const safeUrl = sanitizeHttpUrl(rawUrl);
  if (!safeUrl) throw new Error("Invalid URL (must be http/https).");

  const map = getRegistry();
  const profile = map.get(id);
  if (!profile) throw new Error(`Unknown profile: ${id}`);

  const targets = await fetchCdpTargets(profile.port);
  const page = pickBestPageTarget(targets);
  if (!page?.webSocketDebuggerUrl) {
    return launchChromeProfile(id, { visible: profile.isVisible, url: safeUrl });
  }

  await sendCdpCommand(page.webSocketDebuggerUrl, "Page.navigate", { url: safeUrl });
  profile.currentUrl = safeUrl;
  profile.statusMessage = `Navigated to ${new URL(safeUrl).hostname}`;
  profile.lastUpdated = new Date().toISOString();
  saveRegistry(map);
  await sleep(700);
  return toProfileInfo(profile, true);
}

export function toggleProfileBox(id: string): ChromeProfileInfo {
  const map = getRegistry();
  const profile = map.get(id);
  if (!profile) throw new Error(`Unknown profile: ${id}`);
  profile.boxEnabled = !profile.boxEnabled;
  profile.lastUpdated = new Date().toISOString();
  saveRegistry(map);
  return { ...profile, screenshotDataUrl: null };
}

export function createCustomProfile(input: {
  id: string;
  label: string;
  category?: string;
  startUrl: string;
}): ChromeProfileInfo {
  const cleanId = input.id.toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 24);
  if (!cleanId || !isValidProfileId(cleanId)) {
    throw new Error("Invalid profile ID.");
  }
  const safeUrl = sanitizeHttpUrl(input.startUrl);
  if (!safeUrl) throw new Error("Enter a valid http/https URL.");

  const map = getRegistry();
  if (map.has(cleanId)) throw new Error(`Profile "${cleanId}" already exists.`);

  const usedPorts = new Set(Array.from(map.values()).map((p) => p.port));
  let port = BASE_DEBUG_PORT + 10;
  while (usedPorts.has(port)) port++;

  const profile: StoredProfile = {
    id: cleanId,
    label: input.label.trim().slice(0, 28) || cleanId,
    category: (input.category || "Custom").trim().slice(0, 20),
    platform: "custom",
    startUrl: safeUrl,
    currentUrl: safeUrl,
    port,
    boxEnabled: true,
    isVisible: false,
    status: "stopped",
    statusMessage: "Custom Chrome profile ready — click Show Window to open.",
    lastUpdated: new Date().toISOString(),
  };
  map.set(cleanId, profile);
  saveRegistry(map);
  return { ...profile, screenshotDataUrl: null };
}

function pickBestPageTarget(targets: CdpTarget[] | null): CdpTarget | null {
  if (!targets || targets.length === 0) return null;
  return (
    targets.find((t) => t.type === "page" && /^https?:\/\//i.test(t.url)) ||
    targets.find((t) => t.type === "page") ||
    targets.find((t) => /^https?:\/\//i.test(t.url)) ||
    targets[0]
  );
}

async function toProfileInfo(
  profile: StoredProfile,
  includeScreenshot: boolean
): Promise<ChromeProfileInfo> {
  const targets = await fetchCdpTargets(profile.port);
  const page = pickBestPageTarget(targets);

  if (!targets || !page) {
    if (!/^https?:\/\//i.test(profile.currentUrl || "")) {
      profile.currentUrl = profile.startUrl;
      profile.title = undefined;
    }
    const nextStatus: ChromeProfileStatus = profile.status === "error" ? "error" : "stopped";
    if (profile.status !== nextStatus || profile.isVisible || profile.pid !== undefined) {
      profile.status = nextStatus;
      profile.isVisible = false;
      profile.pid = undefined;
      if (nextStatus === "stopped") {
        profile.statusMessage = "Stopped (port not reachable). Ready to restart.";
      }
      profile.lastUpdated = new Date().toISOString();
    }
    return {
      ...profile,
      screenshotDataUrl: null,
    };
  }

  profile.currentUrl = page.url || profile.currentUrl;
  profile.title = page.title || profile.title;

  if (isLoginOrChallengeUrl(profile.currentUrl, profile.title)) {
    profile.status = "needs_human";
    profile.statusMessage =
      "Needs human interaction (login / 2FA / check). Click Show Window.";
  } else {
    profile.status = profile.isVisible ? "running_visible" : "running_hidden";
    profile.statusMessage = profile.isVisible
      ? "Interactive Chrome window open."
      : "Running hidden in background.";
  }
  profile.lastUpdated = new Date().toISOString();

  let screenshotDataUrl: string | null = null;
  if (includeScreenshot && profile.boxEnabled) {
    screenshotDataUrl = await capturePageScreenshot(page);
  }

  return {
    ...profile,
    screenshotDataUrl,
  };
}

export async function listChromeProfiles(
  includeScreenshots = false
): Promise<{ chromeAvailable: boolean; profiles: ChromeProfileInfo[] }> {
  const map = getRegistry();
  const list = Array.from(map.values());
  const profiles = await Promise.all(
    list.map((p) => toProfileInfo(p, includeScreenshots))
  );
  saveRegistry(map);
  return {
    chromeAvailable: Boolean(findChromeBinary()),
    profiles,
  };
}

export type ChromeInteractInput =
  | { type: "click"; xNorm: number; yNorm: number; button?: "left" | "right" }
  | { type: "scroll"; xNorm?: number; yNorm?: number; deltaX?: number; deltaY?: number }
  | { type: "type"; text: string }
  | { type: "key"; key: string }
  | { type: "back" }
  | { type: "forward" }
  | { type: "reload" };

const KEY_CODE_MAP: Record<string, { code: string; vk: number; text?: string }> = {
  Enter: { code: "Enter", vk: 13, text: "\r" },
  Backspace: { code: "Backspace", vk: 8 },
  Tab: { code: "Tab", vk: 9 },
  Escape: { code: "Escape", vk: 27 },
  Space: { code: "Space", vk: 32, text: " " },
  " ": { code: "Space", vk: 32, text: " " },
  ArrowLeft: { code: "ArrowLeft", vk: 37 },
  ArrowUp: { code: "ArrowUp", vk: 38 },
  ArrowRight: { code: "ArrowRight", vk: 39 },
  ArrowDown: { code: "ArrowDown", vk: 40 },
  Delete: { code: "Delete", vk: 46 },
};

async function runCdpSequence(
  wsUrl: string,
  commands: Array<{ method: string; params?: Record<string, unknown> }>,
  timeoutMs = 5000
): Promise<Array<Record<string, unknown>>> {
  return new Promise((resolve, reject) => {
    const WS = globalThis.WebSocket;
    if (!WS) {
      reject(new Error("Node WebSocket unavailable"));
      return;
    }
    const ws = new WS(wsUrl);
    const results: Array<Record<string, unknown>> = [];
    let idx = 0;
    const timer = setTimeout(() => {
      try {
        ws.close();
      } catch {}
      reject(new Error("CDP interaction timeout"));
    }, timeoutMs);

    const sendNext = () => {
      if (idx >= commands.length) {
        clearTimeout(timer);
        try {
          ws.close();
        } catch {}
        resolve(results);
        return;
      }
      const cmd = commands[idx];
      ws.send(JSON.stringify({ id: idx + 1, method: cmd.method, params: cmd.params || {} }));
    };

    ws.addEventListener("open", sendNext);
    ws.addEventListener("message", (event) => {
      try {
        const msg = JSON.parse(String(event.data));
        if (msg.id !== idx + 1) return;
        if (msg.error) {
          clearTimeout(timer);
          try {
            ws.close();
          } catch {}
          reject(new Error(msg.error.message || "CDP interaction error"));
          return;
        }
        results.push((msg.result as Record<string, unknown>) || {});
        idx += 1;
        sendNext();
      } catch {}
    });
    ws.addEventListener("error", () => {
      clearTimeout(timer);
      reject(new Error("CDP WebSocket error"));
    });
  });
}

export async function interactChromeProfile(
  id: string,
  input: ChromeInteractInput
): Promise<ChromeProfileInfo> {
  const map = getRegistry();
  const profile = map.get(id);
  if (!profile) throw new Error(`Profile "${id}" not found`);

  let targets = await fetchCdpTargets(profile.port);
  let page = pickBestPageTarget(targets);
  if (!targets || !page?.webSocketDebuggerUrl) {
    await launchChromeProfile(id, { visible: false });
    targets = await fetchCdpTargets(profile.port);
    page = pickBestPageTarget(targets);
  }
  if (!page?.webSocketDebuggerUrl) {
    throw new Error(`Chrome profile "${profile.label}" is not reachable.`);
  }

  const wsUrl = page.webSocketDebuggerUrl;

  if (input.type === "reload") {
    await sendCdpCommand(wsUrl, "Page.reload", { ignoreCache: false }, 5000);
    await new Promise((r) => setTimeout(r, 600));
  } else if (input.type === "back" || input.type === "forward") {
    const hist = await sendCdpCommand<{
      currentIndex?: number;
      entries?: Array<{ id: number }>;
    }>(wsUrl, "Page.getNavigationHistory", {}, 4000);
    const cur = hist.currentIndex ?? 0;
    const targetIdx = input.type === "back" ? cur - 1 : cur + 1;
    const entry = hist.entries?.[targetIdx];
    if (entry) {
      await sendCdpCommand(
        wsUrl,
        "Page.navigateToHistoryEntry",
        { entryId: entry.id },
        5000
      );
      await new Promise((r) => setTimeout(r, 600));
    }
  } else if (input.type === "click" || input.type === "scroll") {
    const vpRes = await sendCdpCommand<{ result?: { value?: { w: number; h: number } } }>(
      wsUrl,
      "Runtime.evaluate",
      {
        expression: "({ w: window.innerWidth || 1280, h: window.innerHeight || 720 })",
        returnByValue: true,
      },
      3500
    );
    const vw = vpRes.result?.value?.w || 1280;
    const vh = vpRes.result?.value?.h || 720;
    const x = Math.max(0, Math.min(vw - 1, Math.round((input.xNorm ?? 0.5) * vw)));
    const y = Math.max(0, Math.min(vh - 1, Math.round((input.yNorm ?? 0.5) * vh)));

    if (input.type === "click") {
      const btn = input.button === "right" ? "right" : "left";
      await runCdpSequence(wsUrl, [
        { method: "Input.dispatchMouseEvent", params: { type: "mouseMoved", x, y } },
        {
          method: "Input.dispatchMouseEvent",
          params: { type: "mousePressed", x, y, button: btn, clickCount: 1 },
        },
        {
          method: "Input.dispatchMouseEvent",
          params: { type: "mouseReleased", x, y, button: btn, clickCount: 1 },
        },
      ]);
      await new Promise((r) => setTimeout(r, 350));
    } else {
      await runCdpSequence(wsUrl, [
        {
          method: "Input.dispatchMouseEvent",
          params: {
            type: "mouseWheel",
            x,
            y,
            deltaX: Math.round(input.deltaX || 0),
            deltaY: Math.round(input.deltaY || 0),
          },
        },
      ]);
      await new Promise((r) => setTimeout(r, 200));
    }
  } else if (input.type === "type") {
    if (input.text) {
      await sendCdpCommand(wsUrl, "Input.insertText", { text: input.text }, 4000);
      await new Promise((r) => setTimeout(r, 220));
    }
  } else if (input.type === "key") {
    const mapped = KEY_CODE_MAP[input.key];
    if (mapped) {
      await runCdpSequence(wsUrl, [
        {
          method: "Input.dispatchKeyEvent",
          params: {
            type: "keyDown",
            key: input.key,
            code: mapped.code,
            windowsVirtualKeyCode: mapped.vk,
            nativeVirtualKeyCode: mapped.vk,
            text: mapped.text,
          },
        },
        {
          method: "Input.dispatchKeyEvent",
          params: {
            type: "keyUp",
            key: input.key,
            code: mapped.code,
            windowsVirtualKeyCode: mapped.vk,
            nativeVirtualKeyCode: mapped.vk,
          },
        },
      ]);
    } else if (input.key.length === 1) {
      await sendCdpCommand(wsUrl, "Input.insertText", { text: input.key }, 4000);
    }
    await new Promise((r) => setTimeout(r, 220));
  }

  const info = await toProfileInfo(profile, true);
  saveRegistry(map);
  return info;
}

export function isLocalRequest(req: Request): boolean {
  const host = (req.headers.get("host") || "").toLowerCase();
  if (
    host.startsWith("localhost") ||
    host.startsWith("127.0.0.1") ||
    host.startsWith("[::1]")
  ) {
    return true;
  }
  const passcode = process.env.SYNC_PASSCODE;
  const provided = req.headers.get("x-sync-passcode");
  return Boolean(passcode && provided === passcode);
}
