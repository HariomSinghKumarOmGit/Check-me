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
    boxEnabled: true,
    isVisible: false,
    status: "stopped",
    statusMessage: "Ready — click Show Window to sign in to X.",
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
    return {
      ...profile,
      status: profile.status === "error" ? "error" : "stopped",
      isVisible: false,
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
