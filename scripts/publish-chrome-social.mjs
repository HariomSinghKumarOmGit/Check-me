/**
 * Verified 2026 Chrome CDP Publishers + Chrome Gemini Web Helper
 *
 * Uses your already-signed-in isolated Chrome profiles (ports 9321-9329).
 * Never attempts to bypass logins, 2FA, or CAPTCHAs — immediately returns
 * a structured error code (`LOGIN_REQUIRED`, `CAPTCHA_CHALLENGE`, etc.)
 * so the runner can trigger an FCM push alert to your phone.
 */

import fs from "node:fs";
import path from "node:path";
import { CHROME_PROFILES, PAUSED_PLATFORMS, sanitizePublicText } from "./social-config.mjs";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function isLoginOrChallenge(url = "", title = "", bodySample = "") {
  const s = `${url} ${title} ${bodySample}`.toLowerCase();
  if (/http error 403|access to .* was denied|blocked by network security/.test(s)) {
    return "CAPTCHA_CHALLENGE";
  }
  if (/captcha|verify you are human|are you a robot|security check|two-factor|2fa/.test(s)) {
    return "CAPTCHA_CHALLENGE";
  }
  if (
    /accounts\.google\.com\/(signin|v3\/signin|servicelogin)|x\.com\/(i\/flow\/login|login)|linkedin\.com\/(login|uas\/login|checkpoint)|reddit\.com\/login|substack\.com\/sign-in/.test(
      s
    )
  ) {
    return "LOGIN_REQUIRED";
  }
  return null;
}

class CdpSession {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.seq = 1;
    this.pending = new Map();
  }
  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error("CDP WS connect timeout")), 8000);
      this.ws.addEventListener("open", () => {
        clearTimeout(t);
        resolve();
      });
      this.ws.addEventListener("error", () => {
        clearTimeout(t);
        reject(new Error("CDP WS connect error"));
      });
    });
    this.ws.addEventListener("message", (ev) => {
      try {
        const m = JSON.parse(String(ev.data));
        if (m.id && this.pending.has(m.id)) {
          const { resolve, reject, timer } = this.pending.get(m.id);
          clearTimeout(timer);
          this.pending.delete(m.id);
          if (m.error) reject(new Error(m.error.message || JSON.stringify(m.error)));
          else resolve(m.result || {});
        }
      } catch {}
    });
  }
  send(method, params = {}, timeoutMs = method === "Page.navigate" ? 35000 : 25000) {
    const id = this.seq++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP timeout: ${method}`));
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression, awaitPromise = true) {
    const r = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise,
      returnByValue: true,
    });
    if (r.exceptionDetails) {
      throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text || "JS eval error");
    }
    return r.result?.value;
  }
  async waitFor(expression, timeoutMs = 15000, intervalMs = 450) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const v = await this.eval(expression);
      if (v) return v;
      await sleep(intervalMs);
    }
    return null;
  }
  async click(x, y) {
    await this.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
    await sleep(60);
    await this.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
  }
  async insertText(text) {
    await this.send("Input.insertText", { text });
  }
  async findFileInputs() {
    const doc = await this.send("DOM.getDocument", { depth: -1, pierce: true });
    const list = [];
    function walk(node, inDialog = false) {
      if (!node) return;
      let dialog = inDialog;
      if (Array.isArray(node.attributes)) {
        const attrs = {};
        for (let i = 0; i < node.attributes.length; i += 2) attrs[node.attributes[i]] = node.attributes[i + 1];
        if (attrs.role === "dialog" || attrs["aria-modal"] === "true") dialog = true;
        if (node.nodeName === "INPUT" && (attrs.type || "").toLowerCase() === "file") {
          list.push({
            nodeId: node.nodeId,
            inDialog: dialog,
            accept: attrs.accept || "",
            multiple: "multiple" in attrs,
            name: attrs.name || "",
            tid: attrs["data-testid"] || "",
          });
        }
      }
      if (node.children) for (const c of node.children) walk(c, dialog);
      if (node.shadowRoots) for (const sr of node.shadowRoots) walk(sr, dialog);
      if (node.contentDocument) walk(node.contentDocument, dialog);
    }
    walk(doc.root);
    return list;
  }
  async uploadFiles(nodeId, files) {
    await this.send("DOM.setFileInputFiles", { files, nodeId });
  }
  async checkAuth() {
    const info = await this.eval(`({ url: location.href, title: document.title, sample: (document.body?.innerText || "").slice(0, 400) })`);
    return isLoginOrChallenge(info.url, info.title, info.sample);
  }
  close() {
    try {
      this.ws?.close();
    } catch {}
  }
}

async function openProfileSession(profileId) {
  const cfg = CHROME_PROFILES[profileId];
  if (!cfg) throw new Error(`Unknown Chrome profile: ${profileId}`);
  const ver = await fetch(`http://127.0.0.1:${cfg.port}/json/version`, { signal: AbortSignal.timeout(1500) }).then((r) =>
    r.json()
  );
  let targets = await fetch(`http://127.0.0.1:${cfg.port}/json/list`).then((r) => r.json());
  let page = targets.find((t) => t.type === "page");
  if (!page) {
    const browserWs = new CdpSession(ver.webSocketDebuggerUrl);
    await browserWs.connect();
    const created = await browserWs.send("Target.createTarget", { url: cfg.url });
    browserWs.close();
    await sleep(3000);
    targets = await fetch(`http://127.0.0.1:${cfg.port}/json/list`).then((r) => r.json());
    page = targets.find((t) => t.id === created.targetId) || targets.find((t) => t.type === "page");
  }
  if (!page) throw new Error(`Chrome profile "${profileId}" has no openable tab`);
  const s = new CdpSession(page.webSocketDebuggerUrl);
  await s.connect();
  await s.send("Page.enable");
  await s.send("Runtime.enable");
  await s.send("DOM.enable");
  return s;
}

/**
 * X (Twitter) — supports text + mixed 1 video + up to 3 images in [role="dialog"]
 */
export async function publishXChrome({ text, mediaFiles = [] }) {
  if (PAUSED_PLATFORMS.has("x")) {
    return { ok: false, platform: "x", code: "PLATFORM_PAUSED", error: "X is paused while temporary bot label clears." };
  }
  const cleanText = sanitizePublicText(text).slice(0, 280);
  const s = await openProfileSession("x");
  try {
    await s.send("Page.navigate", { url: "https://x.com/compose/post" });
    await sleep(3500);
    const gate = await s.checkAuth();
    if (gate) return { ok: false, platform: "x", code: gate };

    const box = await s.waitFor(`(() => {
      const els = Array.from(document.querySelectorAll('[role="dialog"] textarea, textarea[aria-label*="happening" i], [data-testid="tweetTextarea_0"]')).filter(e => e.getBoundingClientRect().width > 100);
      const el = els[els.length - 1];
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width/2, y: r.top + r.height/2 };
    })()`, 15000);
    if (!box) return { ok: false, platform: "x", code: "COMPOSER_NOT_FOUND" };

    await s.click(box.x, box.y);
    await sleep(250);
    await s.insertText(cleanText);
    await sleep(500);

    const existing = mediaFiles.filter((f) => fs.existsSync(f));
    if (existing.length > 0) {
      const inputs = await s.findFileInputs();
      const modalInput = inputs.find((i) => i.inDialog) || inputs[inputs.length - 1];
      if (!modalInput) return { ok: false, platform: "x", code: "MEDIA_UPLOAD_FAILED", error: "No modal file input" };
      const videos = existing.filter((f) => /\.(mp4|mov)$/i.test(f)).slice(0, 1);
      const images = existing.filter((f) => /\.(jpg|jpeg|png|webp)$/i.test(f)).slice(0, videos.length ? 3 : 4);
      if (videos.length) {
        await s.uploadFiles(modalInput.nodeId, videos);
        await sleep(5000);
      }
      if (images.length) {
        const refreshed = await s.findFileInputs();
        const imgInput = refreshed.find((i) => i.inDialog) || refreshed[refreshed.length - 1];
        if (imgInput) {
          await s.uploadFiles(imgInput.nodeId, images);
          await sleep(4000);
        }
      }
    }

    const postBtn = await s.waitFor(`(() => {
      const btn = Array.from(document.querySelectorAll('[role="dialog"] button')).find(b => /^post$/i.test((b.innerText || "").trim()) && !b.disabled && b.getAttribute("aria-disabled") !== "true");
      if (!btn) return null;
      const r = btn.getBoundingClientRect();
      return r.width > 30 ? { x: r.left + r.width/2, y: r.top + r.height/2 } : null;
    })()`, existing.length ? 60000 : 10000, 1000);
    if (!postBtn) return { ok: false, platform: "x", code: "POST_BUTTON_DISABLED" };

    await s.click(postBtn.x, postBtn.y);
    await sleep(6000);
    return { ok: true, platform: "x", url: await s.eval("location.href"), mediaCount: existing.length };
  } finally {
    s.close();
  }
}

/**
 * LinkedIn — professional tone, supports text + 1 video OR images.
 * Text-first fallback: if media attach fails, publishes text-only instead of aborting.
 */
export async function publishLinkedInChrome({ text, mediaFiles = [] }) {
  const cleanText = sanitizePublicText(text);
  const s = await openProfileSession("linkedin");
  try {
    await s.send("Page.navigate", { url: "https://www.linkedin.com/feed/" });
    await sleep(4500);
    const gate = await s.checkAuth();
    if (gate) return { ok: false, platform: "linkedin", code: gate };

    const clickStartPost = async () => {
      const startBtn = await s.waitFor(`(() => {
        const direct = Array.from(document.querySelectorAll('button, [role="button"], .share-box-feed-entry__trigger')).find(e => {
          const txt = (e.innerText || "").trim();
          const aria = (e.getAttribute("aria-label") || "").trim();
          const r = e.getBoundingClientRect();
          return r.width > 40 && r.height > 20 && (/^(start|create|share) a post/i.test(txt) || /(start|create|share) a post/i.test(aria));
        });
        const fallback = direct || (() => {
          const inner = Array.from(document.querySelectorAll('span, p, strong')).find(e => /^(start|create|share) a post/i.test((e.innerText || "").trim()) && e.getBoundingClientRect().width > 40);
          return inner ? (inner.closest('button, [role="button"]') || inner) : null;
        })();
        if (!fallback) return null;
        fallback.scrollIntoView({ block: "center" });
        const r = fallback.getBoundingClientRect();
        return r.width > 20 ? { x: r.left + r.width/2, y: r.top + r.height/2 } : null;
      })()`, 18000);
      if (startBtn) {
        await s.click(startBtn.x, startBtn.y);
        return true;
      }
      return false;
    };

    const findEditor = () => s.waitFor(`(() => {
      const el =
        document.querySelector('[role="dialog"] div[contenteditable="true"][role="textbox"]') ||
        document.querySelector('.share-creation-state__text-editor div[contenteditable="true"]') ||
        document.querySelector('div[contenteditable="true"][role="textbox"]') ||
        document.querySelector('.ql-editor[contenteditable="true"]') ||
        document.querySelector('[role="dialog"] div[contenteditable="true"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return r.width > 80 ? { x: r.left + Math.min(60, r.width / 2), y: r.top + Math.min(25, r.height / 2) } : null;
    })()`, 12000);

    await clickStartPost();
    let editor = await findEditor();
    if (!editor) {
      // Retry once via direct shareActive composer URL
      await s.send("Page.navigate", { url: "https://www.linkedin.com/feed/?shareActive=true" });
      await sleep(4500);
      editor = await findEditor();
    }
    if (!editor) {
      // Last retry: click Start a post again after full feed settle
      await clickStartPost();
      editor = await findEditor();
    }
    if (!editor) return { ok: false, platform: "linkedin", code: "COMPOSER_NOT_FOUND" };

    await s.click(editor.x, editor.y);
    await sleep(300);
    await s.insertText(cleanText);
    await sleep(500);

    // Verify LinkedIn's contenteditable actually received the text so the Post button enables
    const textLen = await s.eval(`(() => {
      const el =
        document.querySelector('[role="dialog"] div[contenteditable="true"][role="textbox"]') ||
        document.querySelector('.share-creation-state__text-editor div[contenteditable="true"]') ||
        document.querySelector('div[contenteditable="true"][role="textbox"]') ||
        document.querySelector('.ql-editor[contenteditable="true"]') ||
        document.querySelector('[role="dialog"] div[contenteditable="true"]');
      if (!el) return 0;
      const cur = (el.innerText || "").trim();
      if (cur.length > 0) return cur.length;
      el.focus();
      document.execCommand("insertText", false, ${JSON.stringify(cleanText)});
      el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: ${JSON.stringify(cleanText)} }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return (el.innerText || "").trim().length;
    })()`);
    if (!textLen) {
      return { ok: false, platform: "linkedin", code: "COMPOSER_NOT_FOUND", error: "LinkedIn editor did not accept text" };
    }
    await sleep(600);

    // LinkedIn does not allow mixing video + images in one post; prefer images if multiple provided, else 1 video.
    // On any media-attach error, fall back cleanly to posting text-only instead of aborting!
    const existing = mediaFiles.filter((f) => fs.existsSync(f));
    const images = existing.filter((f) => /\.(jpg|jpeg|png|webp)$/i.test(f)).slice(0, 4);
    const videos = existing.filter((f) => /\.(mp4|mov)$/i.test(f)).slice(0, 1);
    const chosenMedia = images.length > 0 ? images : videos;
    let uploadedCount = 0;
    let mediaFallback = false;
    let mediaWarning = null;
    if (chosenMedia.length > 0) {
      try {
        const findDialogInput = async () => {
          const inputs = await s.findFileInputs();
          return (
            inputs.find((i) => i.inDialog && /image|video/i.test(i.accept)) ||
            inputs.find((i) => i.inDialog) ||
            inputs.find((i) => /image|video/i.test(i.accept)) ||
            inputs[0] ||
            null
          );
        };
        let target = await findDialogInput();
        if (!target) {
          await s.eval(`(() => {
            const scope = document.querySelector('[role="dialog"]') || document;
            const btn =
              scope.querySelector('button[aria-label="Media"]') ||
              scope.querySelector('button[aria-label*="Add media" i]') ||
              scope.querySelector('button[aria-label*="Add a photo" i]') ||
              scope.querySelector('button[aria-label*="Add a video" i]') ||
              scope.querySelector('button[aria-label*="media" i]') ||
              Array.from(scope.querySelectorAll('button')).find(b => /media|photo|image|video/i.test(b.getAttribute("aria-label") || ""));
            if (btn) btn.click();
            return !!btn;
          })()`);
          await sleep(2500);
          target = await findDialogInput();
        }
        if (!target) {
          mediaFallback = true;
          mediaWarning = "No LinkedIn media file input found — posted text-only";
          console.warn(`[LINKEDIN] ${mediaWarning}`);
          // Dismiss any empty media sub-dialog if one opened so the Post button stays visible
          await s.eval(`(() => {
            const back = Array.from(document.querySelectorAll('[role="dialog"] button')).find(b => /^(back|cancel)$/i.test((b.innerText || "").trim()) || /back|dismiss/i.test(b.getAttribute("aria-label") || ""));
            if (back && !document.querySelector('[role="dialog"] div[contenteditable="true"]')) back.click();
          })()`);
          await sleep(1000);
        } else {
          await s.uploadFiles(target.nodeId, chosenMedia);
          uploadedCount = chosenMedia.length;
          await sleep(chosenMedia.some((f) => /\.(mp4|mov)$/i.test(f)) ? 8000 : 5000);
          const nxt = await s.waitFor(`(() => {
            const b = Array.from(document.querySelectorAll('button')).find(el => /^next$/i.test((el.innerText || "").trim()) && !el.disabled && el.getBoundingClientRect().width > 30);
            if (!b) return null;
            b.click();
            return true;
          })()`, 25000, 1000);
          if (nxt) await sleep(2500);
        }
      } catch (mediaErr) {
        mediaFallback = true;
        mediaWarning = `LinkedIn media upload skipped (${mediaErr.message}) — posted text-only`;
        console.warn(`[LINKEDIN] ${mediaWarning}`);
      }
    }

    const postBtn = await s.waitFor(`(() => {
      const scope = document.querySelector('[role="dialog"]') || document;
      const findEnabledPost = (root) =>
        root.querySelector('button.share-actions__primary-action:not([disabled])') ||
        Array.from(root.querySelectorAll('button')).find(b => {
          const txt = (b.innerText || "").trim();
          const aria = (b.getAttribute("aria-label") || "").trim();
          const disabled = b.disabled || b.getAttribute("aria-disabled") === "true";
          return !disabled && b.getBoundingClientRect().width > 30 && (/^post$/i.test(txt) || /^post$/i.test(aria));
        });
      const btn = findEnabledPost(scope) || findEnabledPost(document);
      if (!btn) return null;
      btn.scrollIntoView({ block: 'center' });
      const r = btn.getBoundingClientRect();
      return { x: r.left + r.width/2, y: r.top + r.height/2 };
    })()`, 30000, 1000);
    if (!postBtn) return { ok: false, platform: "linkedin", code: "POST_BUTTON_DISABLED" };

    await s.click(postBtn.x, postBtn.y);
    await sleep(3000);
    // Fallback DOM click if the composer modal is still open
    const stillOpen = await s.eval(`!!document.querySelector('[role="dialog"] div[contenteditable="true"], .ql-editor[contenteditable="true"]')`);
    if (stillOpen) {
      await s.eval(`(() => {
        const scope = document.querySelector('[role="dialog"]') || document;
        const btn =
          scope.querySelector('button.share-actions__primary-action:not([disabled])') ||
          Array.from(scope.querySelectorAll('button')).find(b => /^post$/i.test((b.innerText || "").trim()) && !b.disabled);
        if (btn) btn.click();
      })()`);
      await sleep(3000);
    }
    // Keep page open until LinkedIn's upload bar clears and modal closes
    if (uploadedCount > 0) {
      await s.waitFor(`!/uploading/i.test(document.body.innerText.slice(0, 700))`, 45000, 2000);
    }
    const closed = await s.waitFor(`!document.querySelector('[role="dialog"] div[contenteditable="true"], .ql-editor[contenteditable="true"]')`, 12000, 1000);
    if (!closed) {
      return { ok: false, platform: "linkedin", code: "POST_SUBMIT_UNCONFIRMED" };
    }
    return {
      ok: true,
      platform: "linkedin",
      mediaCount: uploadedCount,
      ...(mediaFallback ? { mediaFallback: true, warning: mediaWarning } : {}),
    };
  } finally {
    s.close();
  }
}

/**
 * Substack Notes — supports text + up to 4 images.
 * Retries composer discovery on cold wakes and falls back to text-only if media attach fails.
 */
export async function publishSubstackChrome({ text, mediaFiles = [] }) {
  const cleanText = sanitizePublicText(text);
  const s = await openProfileSession("substack");
  try {
    const openComposer = async (url) => {
      await s.send("Page.navigate", { url });
      await sleep(4000);
      const gate = await s.checkAuth();
      if (gate) return { gate };

      const existingEditor = await s.eval(`(() => {
        const els = Array.from(document.querySelectorAll('[contenteditable="true"]')).filter(e => e.getBoundingClientRect().width > 100);
        if (!els.length) return null;
        const r = els[0].getBoundingClientRect();
        return { x: r.left + 40, y: r.top + 20 };
      })()`);
      if (existingEditor) return { editor: existingEditor };

      const trig = await s.waitFor(`(() => {
        const b =
          document.querySelector('button[aria-label="New post"]') ||
          document.querySelector('button[aria-label="New note" i]') ||
          document.querySelector('button[aria-label*="Create" i]') ||
          Array.from(document.querySelectorAll('button, a, div[role="button"]')).find(el => {
            const t = (el.innerText || "").trim();
            const r = el.getBoundingClientRect();
            return r.width > 40 && r.height > 20 && /^(create|new post|new note|write a note|what'?s on your mind\\??)$/i.test(t);
          });
        if (!b) return null;
        b.scrollIntoView({ block: "center" });
        const r = b.getBoundingClientRect();
        return r.width > 30 ? { x: r.left + r.width/2, y: r.top + r.height/2 } : null;
      })()`, 18000, 600);
      if (!trig) return { editor: null };

      await sleep(900);
      await s.click(trig.x, trig.y);
      await sleep(1000);

      // If clicking "Create" opened a menu, click the "Note" item
      const noteMenuItem = await s.eval(`(() => {
        const item = Array.from(document.querySelectorAll('[role="menuitem"], button, a')).find(el => {
          const t = (el.innerText || "").trim();
          const r = el.getBoundingClientRect();
          return r.width > 30 && r.height > 18 && /^note$/i.test(t);
        });
        if (!item) return null;
        const r = item.getBoundingClientRect();
        return { x: r.left + r.width/2, y: r.top + r.height/2 };
      })()`);
      if (noteMenuItem) {
        await s.click(noteMenuItem.x, noteMenuItem.y);
        await sleep(800);
      }

      const editor = await s.waitFor(`(() => {
        const els = Array.from(document.querySelectorAll('[contenteditable="true"]')).filter(e => e.getBoundingClientRect().width > 100);
        if (!els.length) return null;
        const r = els[0].getBoundingClientRect();
        return { x: r.left + 40, y: r.top + 20 };
      })()`, 12000, 500);
      return { editor };
    };

    let res = await openComposer("https://substack.com/home");
    if (res.gate) return { ok: false, platform: "substack", code: res.gate };
    if (!res.editor) {
      res = await openComposer("https://substack.com/notes");
      if (res.gate) return { ok: false, platform: "substack", code: res.gate };
    }
    if (!res.editor) return { ok: false, platform: "substack", code: "COMPOSER_NOT_FOUND" };

    await s.click(res.editor.x, res.editor.y);
    await sleep(300);
    await s.insertText(cleanText);
    await sleep(500);

    const images = mediaFiles.filter((f) => fs.existsSync(f) && /\.(jpg|jpeg|png|webp)$/i.test(f)).slice(0, 4);
    let uploadedCount = 0;
    let mediaFallback = false;
    if (images.length > 0) {
      try {
        const inputs = await s.findFileInputs();
        const imgInput = inputs.find((i) => /image/i.test(i.accept)) || inputs[0];
        if (imgInput) {
          await s.uploadFiles(imgInput.nodeId, images);
          uploadedCount = images.length;
          await sleep(7000);
        } else {
          mediaFallback = true;
          console.warn("[SUBSTACK] No image file input found — posting text-only.");
        }
      } catch (err) {
        mediaFallback = true;
        console.warn(`[SUBSTACK] Image upload skipped (${err.message}) — posting text-only.`);
      }
    }

    const postBtn = await s.waitFor(`(() => {
      const btns = Array.from(document.querySelectorAll('button')).filter(b => /^post$/i.test((b.innerText || "").trim()) && !b.disabled && b.getBoundingClientRect().width > 30);
      if (!btns.length) return null;
      const b = btns[btns.length - 1];
      const r = b.getBoundingClientRect();
      return { x: r.left + r.width/2, y: r.top + r.height/2 };
    })()`, 22000, 800);
    if (!postBtn) return { ok: false, platform: "substack", code: "POST_BUTTON_DISABLED" };

    await s.click(postBtn.x, postBtn.y);
    await sleep(5000);
    return {
      ok: true,
      platform: "substack",
      mediaCount: uploadedCount,
      ...(mediaFallback ? { mediaFallback: true } : {}),
    };
  } finally {
    s.close();
  }
}

/**
 * Reddit — shadow-DOM composer, body verification & flagged/removed check
 */
export async function publishRedditChrome({ title, body = "", subreddit = "", mediaFiles = [] }) {
  const cleanTitle = sanitizePublicText(title).slice(0, 290);
  const cleanBody = sanitizePublicText(body);
  const s = await openProfileSession("reddit");
  try {
    await s.send("Page.navigate", { url: "https://www.reddit.com/" });
    await sleep(3500);
    const gate = await s.checkAuth();
    if (gate) return { ok: false, platform: "reddit", code: gate };

    // Safely read logged-in username (Reddit sometimes returns HTML or blocks /api/me.json on wake-up)
    const me = await s.eval(`(async () => {
      try {
        const r = await fetch("/api/me.json", { credentials: "same-origin" });
        const ct = r.headers.get("content-type") || "";
        if (r.ok && ct.includes("json")) {
          const d = await r.json();
          if (d?.data?.name) return d.data.name;
        }
      } catch {}
      try {
        const app = document.querySelector("shreddit-app");
        const attrUser = app?.getAttribute("user-id") ? (app?.getAttribute("username") || "") : "";
        if (attrUser) return attrUser;
        const link = Array.from(document.querySelectorAll('a[href^="/user/"]')).find(a => /\\/user\\/[A-Za-z0-9_-]+\\/?$/.test(a.getAttribute("href") || ""));
        const m = (link?.getAttribute("href") || "").match(/\\/user\\/([A-Za-z0-9_-]+)/);
        if (m) return m[1];
      } catch {}
      return "";
    })()`);

    const images = mediaFiles.filter((f) => fs.existsSync(f) && /\.(jpg|jpeg|png|webp)$/i.test(f)).slice(0, 4);
    const submitType = images.length ? "IMAGE" : "TEXT";
    const dest = subreddit
      ? `https://www.reddit.com/r/${encodeURIComponent(subreddit.replace(/^r\//, ""))}/submit/?type=${submitType}`
      : me
        ? `https://www.reddit.com/user/${me}/submit/?type=${submitType}`
        : `https://www.reddit.com/submit?type=${submitType}`;

    await s.send("Page.navigate", { url: dest });
    await sleep(2500);
    const titleRect = await s.waitFor(`(() => {
      function qDeep(root, sel) {
        const d = root.querySelector(sel);
        if (d) return d;
        for (const el of root.querySelectorAll('*')) {
          if (el.shadowRoot) { const h = qDeep(el.shadowRoot, sel); if (h) return h; }
        }
        return null;
      }
      const el = qDeep(document, 'textarea[name="title"]');
      if (!el) return null;
      el.scrollIntoView({ block: "center" });
      const r = el.getBoundingClientRect();
      return r.width > 50 ? { x: r.left + 40, y: r.top + r.height/2 } : null;
    })()`, 15000);
    if (!titleRect) return { ok: false, platform: "reddit", code: "COMPOSER_NOT_FOUND" };

    await s.click(titleRect.x, titleRect.y);
    await sleep(200);
    await s.eval(`(() => {
      function qDeep(root, sel) {
        const d = root.querySelector(sel);
        if (d) return d;
        for (const el of root.querySelectorAll('*')) {
          if (el.shadowRoot) { const h = qDeep(el.shadowRoot, sel); if (h) return h; }
        }
        return null;
      }
      const el = qDeep(document, 'textarea[name="title"]');
      if (el) el.focus();
    })()`);
    await s.insertText(cleanTitle);
    await sleep(300);
    // Ensure shadow-DOM title textarea actually received the value and triggered validation
    await s.eval(`(() => {
      function qDeep(root, sel) {
        const d = root.querySelector(sel);
        if (d) return d;
        for (const el of root.querySelectorAll('*')) {
          if (el.shadowRoot) { const h = qDeep(el.shadowRoot, sel); if (h) return h; }
        }
        return null;
      }
      const el = qDeep(document, 'textarea[name="title"]');
      if (el && !el.value.trim()) {
        const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set;
        if (setter) setter.call(el, ${JSON.stringify(cleanTitle)});
        else el.value = ${JSON.stringify(cleanTitle)};
        el.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
        el.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
      }
    })()`);
    await sleep(400);

    // Fill body editor explicitly (pick lowest visible contenteditable below title)
    if (cleanBody) {
      const bodyRect = await s.waitFor(`(() => {
        function qAllDeep(root, out = []) {
          for (const el of root.querySelectorAll('div[contenteditable="true"]')) {
            const r = el.getBoundingClientRect();
            if (r.width > 120 && r.height > 20 && r.top > 200) {
              out.push({ x: r.left + 40, y: r.top + 18, yTop: r.top });
            }
          }
          for (const el of root.querySelectorAll('*')) {
            if (el.shadowRoot) qAllDeep(el.shadowRoot, out);
          }
          return out;
        }
        const all = qAllDeep(document).sort((a, b) => b.yTop - a.yTop);
        return all[0] || null;
      })()`, 8000);
      if (bodyRect) {
        await s.click(bodyRect.x, bodyRect.y);
        await sleep(250);
        await s.insertText(cleanBody);
        await sleep(500);
      }
    }

    // Upload images to Reddit's main r-post-media-input (retry briefly while shadow DOM mounts).
    // If media input is missing or upload fails, fall back cleanly to posting text-only.
    let uploadedImages = 0;
    let mediaFallback = false;
    if (images.length > 0) {
      try {
        let galleryInput = null;
        const start = Date.now();
        while (Date.now() - start < 10000 && !galleryInput) {
          const inputs = await s.findFileInputs();
          galleryInput =
            inputs.find((i) => i.multiple && /image\/jpeg/i.test(i.accept) && /video\/mp4/i.test(i.accept)) ||
            inputs.find((i) => i.multiple && /image\//i.test(i.accept)) ||
            inputs.find((i) => /image\//i.test(i.accept)) ||
            inputs[0] ||
            null;
          if (!galleryInput) await sleep(800);
        }
        if (!galleryInput) {
          mediaFallback = true;
          console.warn("[REDDIT] Image file input not found — continuing with text-only post.");
        } else {
          await s.uploadFiles(galleryInput.nodeId, images);
          uploadedImages = images.length;
          await sleep(8000);
        }
      } catch (err) {
        mediaFallback = true;
        console.warn(`[REDDIT] Image upload skipped (${err.message}) — continuing with text-only post.`);
      }
    }

    const postBtn = await s.waitFor(`(() => {
      function qDeep(root, sel) {
        const d = root.querySelector(sel);
        if (d) return d;
        for (const el of root.querySelectorAll('*')) {
          if (el.shadowRoot) { const h = qDeep(el.shadowRoot, sel); if (h) return h; }
        }
        return null;
      }
      const btn = qDeep(document, '#inner-post-submit-button');
      if (!btn || btn.disabled) return null;
      btn.scrollIntoView({ block: "center" });
      const r = btn.getBoundingClientRect();
      return { x: r.left + r.width/2, y: r.top + r.height/2 };
    })()`, 25000, 800);
    if (!postBtn) return { ok: false, platform: "reddit", code: "POST_BUTTON_DISABLED" };

    await s.click(postBtn.x, postBtn.y);
    await sleep(6500);

    // Verify post landed & check if Reddit auto-removed/flagged it
    const check = me
      ? await s.eval(`(async () => {
          try {
            const r = await fetch("/user/${me}/submitted.json?limit=3", { credentials: "same-origin" });
            const ct = r.headers.get("content-type") || "";
            if (!r.ok || !ct.includes("json")) return null;
            const d = await r.json();
            const top = d?.data?.children?.[0]?.data;
            if (!top) return null;
            return {
              title: top.title,
              url: "https://www.reddit.com" + top.permalink,
              removedBy: top.removed_by_category || null,
              hasBody: Boolean(top.selftext),
              hasMedia: Boolean(top.is_gallery || top.url_overridden_by_dest),
            };
          } catch { return null; }
        })()`)
      : null;

    if (check?.removedBy) {
      return { ok: false, platform: "reddit", code: "REDDIT_FLAGGED", url: check.url, removedBy: check.removedBy };
    }
    return {
      ok: true,
      platform: "reddit",
      user: me || "unknown",
      mediaCount: uploadedImages,
      ...(mediaFallback ? { mediaFallback: true } : {}),
      verified: check,
    };
  } finally {
    s.close();
  }
}

/**
 * Bluesky Chrome Publisher (used when BSKY_APP_PASSWORD isn't set)
 */
export async function publishBlueskyChrome({ text, mediaFiles = [] }) {
  const cleanText = sanitizePublicText(text).slice(0, 300);
  const s = await openProfileSession("bluesky");
  try {
    await s.send("Page.navigate", { url: "https://bsky.app/" });
    await sleep(3500);
    const gate = await s.checkAuth();
    if (gate) return { ok: false, platform: "bluesky", code: gate };

    const newBtn = await s.waitFor(`(() => {
      const b = document.querySelector('[data-testid="composeFAB"], button[aria-label*="New post" i], button[aria-label*="Compose" i]');
      if (!b) return null;
      const r = b.getBoundingClientRect();
      return r.width > 20 ? { x: r.left + r.width/2, y: r.top + r.height/2 } : null;
    })()`, 12000);
    if (!newBtn) return { ok: false, platform: "bluesky", code: "LOGIN_REQUIRED" };
    await s.click(newBtn.x, newBtn.y);

    const editor = await s.waitFor(`(() => {
      const el = document.querySelector('[data-testid="composerTextInput"], div[contenteditable="true"]');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return r.width > 50 ? { x: r.left + 40, y: r.top + 20 } : null;
    })()`, 10000);
    if (!editor) return { ok: false, platform: "bluesky", code: "COMPOSER_NOT_FOUND" };
    await s.click(editor.x, editor.y);
    await sleep(250);
    await s.insertText(cleanText);
    await sleep(400);

    const images = mediaFiles.filter((f) => fs.existsSync(f) && /\.(jpg|jpeg|png|webp)$/i.test(f)).slice(0, 4);
    let uploadedCount = 0;
    let mediaFallback = false;
    if (images.length > 0) {
      try {
        let inputs = await s.findFileInputs();
        let imgInput = inputs.find((i) => /image/i.test(i.accept)) || inputs[0];
        if (!imgInput) {
          await s.eval(`(() => {
            const btn =
              document.querySelector('[data-testid="openGalleryBtn"]') ||
              document.querySelector('button[aria-label*="Add image" i]') ||
              document.querySelector('button[aria-label*="image" i]') ||
              document.querySelector('button[aria-label*="media" i]') ||
              document.querySelector('button[aria-label*="photo" i]');
            if (btn) btn.click();
            return !!btn;
          })()`);
          await sleep(1500);
          inputs = await s.findFileInputs();
          imgInput = inputs.find((i) => /image/i.test(i.accept)) || inputs[0];
        }
        if (!imgInput) {
          mediaFallback = true;
          console.warn("[BLUESKY] Image file input not found — posting text-only.");
        } else {
          await s.uploadFiles(imgInput.nodeId, images);
          uploadedCount = images.length;
          // Wait for thumbnail preview(s) to render in the composer
          await s.waitFor(`document.querySelectorAll('img[src^="blob:"], img[src^="data:"], button[aria-label*="Remove image" i]').length > 0`, 10000, 500);
          await sleep(2500);
        }
      } catch (err) {
        mediaFallback = true;
        console.warn(`[BLUESKY] Image upload skipped (${err.message}) — posting text-only.`);
      }
    }

    const postBtn = await s.waitFor(`(() => {
      const b = document.querySelector('[data-testid="composerPublishBtn"]') || Array.from(document.querySelectorAll('button')).find(el => /^post$/i.test((el.innerText || "").trim()) && !el.disabled);
      if (!b) return null;
      const r = b.getBoundingClientRect();
      return { x: r.left + r.width/2, y: r.top + r.height/2 };
    })()`, 15000);
    if (!postBtn) return { ok: false, platform: "bluesky", code: "POST_BUTTON_DISABLED" };
    await s.click(postBtn.x, postBtn.y);
    await sleep(4000);
    return {
      ok: true,
      platform: "bluesky",
      mediaCount: uploadedCount,
      ...(mediaFallback ? { mediaFallback: true } : {}),
    };
  } finally {
    s.close();
  }
}

/**
 * Chrome Gemini Web (`9326`) — Zero-API-Cost Creative Text & Art-Style Image Generator
 *
 * Opens your logged-in Gemini profile, uploads your real stream frame (optional),
 * submits the prompt, and returns text / saved image path. Falls back cleanly
 * with `GEMINI_WEB_FALLBACK` if login/CAPTCHA/limit/timeout occurs.
 */
export async function runChatGPTWebPrompt({
  prompt,
  attachImagePaths = [],
  expectImage = false,
  outImagePath = null,
  newChat = true,
}) {
  const s = await openProfileSession("chatgpt");
  try {
    if (newChat) {
      await s.send("Page.navigate", { url: expectImage ? "https://chatgpt.com/images/" : "https://chatgpt.com/" });
      await sleep(4500);
    }
    const gate = await s.checkAuth();
    if (gate) return { ok: false, code: "CHATGPT_FALLBACK", reason: gate };

    const editor = await s.waitFor(`(() => {
      const el = document.querySelector('div.ProseMirror[contenteditable="true"], #prompt-textarea, div[contenteditable="true"][role="textbox"], textarea');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return r.width > 100 ? { x: r.left + 40, y: r.top + r.height / 2 } : null;
    })()`, 20000);
    if (!editor) return { ok: false, code: "CHATGPT_FALLBACK", reason: "editor_not_found" };

    const files = (attachImagePaths || []).filter((f, idx, arr) => f && fs.existsSync(f) && arr.indexOf(f) === idx);
    if (files.length > 0) {
      const inputs = await s.findFileInputs();
      // Pick the multiple image input (first input is often multiple:false single-photo capture)
      const imgInput =
        inputs.find((i) => i.multiple && /^image\/\*$/i.test(i.accept)) ||
        inputs.find((i) => i.multiple && /image/i.test(i.accept)) ||
        inputs.find((i) => i.multiple) ||
        inputs[0];
      if (imgInput) {
        await s.uploadFiles(imgInput.nodeId, files);
        await sleep(5000 + files.length * 2000);
      }
    }

    await s.click(editor.x, editor.y);
    await sleep(250);
    // Clear any stale draft left in ChatGPT's ProseMirror editor before inserting prompt
    await s.eval(`(() => {
      const el = document.querySelector('div.ProseMirror[contenteditable="true"], #prompt-textarea, div[contenteditable="true"][role="textbox"], textarea');
      if (!el) return;
      el.focus();
      if ("value" in el && typeof el.value === "string") {
        el.value = "";
      } else {
        const sel = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(el);
        sel.removeAllRanges();
        sel.addRange(range);
        document.execCommand("delete", false, null);
      }
    })()`);
    await sleep(200);
    await s.insertText(prompt);
    await sleep(800);

    const sent = await s.waitFor(`(() => {
      const b = document.querySelector('button[data-testid="send-button"], button[aria-label*="Send" i], form button[type="submit"]');
      if (b && !b.disabled) { b.click(); return true; }
      return null;
    })()`, 12000, 500);
    if (!sent) {
      await s.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
      await s.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13 });
    }

    if (expectImage && outImagePath) {
      // Wait for ChatGPT to leave /images/ and enter the generated /c/<id> thread
      await s.waitFor(`location.pathname.includes("/c/")`, 20000, 800);
      const start = Date.now();
      let foundSrc = null;
      while (Date.now() - start < 200000) {
        await sleep(4000);
        const state = await s.eval(`(() => {
          const streaming = Boolean(document.querySelector('button[data-testid="stop-button"], button[aria-label*="Stop" i]'));
          const imgs = Array.from(document.querySelectorAll('main img'))
            .filter(i => i.complete && i.naturalWidth >= 600 && i.naturalHeight >= 350)
            .map(i => ({ src: i.currentSrc || i.src || "", w: i.naturalWidth, h: i.naturalHeight, alt: (i.alt || "") }));
          const genByAlt = imgs.filter(i => /generated image/i.test(i.alt));
          const nonUpload = imgs.filter(i =>
            !i.src.startsWith("blob:") &&
            !/^data:image\\/svg/i.test(i.src) &&
            !/^frame-\\d+\\.(jpg|png|webp)$/i.test(i.alt) &&
            !/^best-face-/i.test(i.alt) &&
            !/^thumb-/i.test(i.alt) &&
            !/^bauhaus-|^musica-|^ukiyo-/i.test(i.alt)
          );
          const bodyTail = (document.querySelector("main")?.innerText || "").slice(-300);
          return { streaming, count: imgs.length, genByAlt, nonUpload, bodyTail };
        })()`);
        if (!state) continue;
        if (state.genByAlt.length > 0 && !state.streaming) {
          foundSrc = state.genByAlt[state.genByAlt.length - 1].src;
          break;
        }
        if (state.nonUpload.length > 0 && !state.streaming) {
          foundSrc = state.nonUpload[state.nonUpload.length - 1].src;
          break;
        }
        // Fallback: if 3+ high-res images are in the chat and streaming stopped, pick the last one
        if (state.count >= files.length + 1 && !state.streaming) {
          const last = await s.eval(`(() => {
            const imgs = Array.from(document.querySelectorAll('main img')).filter(i => i.complete && i.naturalWidth >= 600);
            return imgs.length ? (imgs[imgs.length - 1].currentSrc || imgs[imgs.length - 1].src) : null;
          })()`);
          if (last) {
            foundSrc = last;
            break;
          }
        }
      }
      if (!foundSrc) return { ok: false, code: "CHATGPT_FALLBACK", reason: "no_generated_image" };

      // Fetch bytes directly inside ChatGPT's authenticated page context so signed cookies/blob URLs work
      const dataUrl = await s.eval(`(async () => {
        try {
          const r = await fetch(${JSON.stringify(foundSrc)}, { credentials: "include" });
          const blob = await r.blob();
          return await new Promise((resolve) => {
            const fr = new FileReader();
            fr.onload = () => resolve(fr.result);
            fr.readAsDataURL(blob);
          });
        } catch {
          const img = Array.from(document.querySelectorAll('main img')).find(i => (i.currentSrc || i.src) === ${JSON.stringify(foundSrc)});
          if (!img) return null;
          const c = document.createElement("canvas");
          c.width = img.naturalWidth;
          c.height = img.naturalHeight;
          c.getContext("2d").drawImage(img, 0, 0);
          return c.toDataURL("image/png");
        }
      })()`);
      if (!dataUrl || !String(dataUrl).startsWith("data:image/")) {
        return { ok: false, code: "CHATGPT_FALLBACK", reason: "image_export_failed", src: foundSrc.slice(0, 120) };
      }
      fs.mkdirSync(path.dirname(outImagePath), { recursive: true });
      fs.writeFileSync(outImagePath, Buffer.from(String(dataUrl).split(",")[1], "base64"));
      return { ok: true, imagePath: outImagePath };
    }

    // Wait for assistant response to appear and finish streaming
    let lastText = "";
    let stable = 0;
    for (let i = 0; i < 45; i++) {
      await sleep(2000);
      const state = await s.eval(`(() => {
        const streaming = Boolean(document.querySelector('button[data-testid="stop-button"], button[aria-label*="Stop" i]'));
        const msgs = Array.from(document.querySelectorAll('[data-message-author-role="assistant"] .markdown, [data-message-author-role="assistant"]'));
        let text = (msgs[msgs.length - 1]?.innerText || "").trim();
        if (!text) {
          const articles = Array.from(document.querySelectorAll('main article'));
          if (articles.length >= 2) text = (articles[articles.length - 1]?.innerText || "").trim();
        }
        if (!text) {
          const m = (document.querySelector('main')?.innerText || "");
          const idx = m.lastIndexOf('ChatGPT said:');
          if (idx >= 0) text = m.slice(idx + 'ChatGPT said:'.length).trim();
        }
        return { streaming, text };
      })()`);
      if (state?.text && !state.streaming) {
        if (state.text === lastText) {
          stable++;
          if (stable >= 1) return { ok: true, text: state.text };
        } else {
          lastText = state.text;
        }
      }
    }
    if (lastText) return { ok: true, text: lastText };
    return { ok: false, code: "CHATGPT_FALLBACK", reason: "empty_response" };
  } catch (err) {
    return { ok: false, code: "CHATGPT_FALLBACK", reason: err.message };
  } finally {
    s.close();
  }
}

export async function runGeminiWebPrompt({
  prompt,
  attachImagePath = null,
  attachImagePaths = [],
  expectImage = false,
  outImagePath = null,
}) {
  const s = await openProfileSession("gemini");
  try {
    await s.send("Page.navigate", { url: "https://gemini.google.com/app" });
    await sleep(4500);
    const gate = await s.checkAuth();
    if (gate) return { ok: false, code: "GEMINI_WEB_FALLBACK", reason: gate };

    const editor = await s.waitFor(`(() => {
      const el = document.querySelector('rich-textarea div[contenteditable="true"], div[contenteditable="true"][role="textbox"], textarea');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return r.width > 100 ? { x: r.left + 40, y: r.top + 20 } : null;
    })()`, 15000);
    if (!editor) return { ok: false, code: "GEMINI_WEB_FALLBACK", reason: "editor_not_found" };

    const files = [...(attachImagePath ? [attachImagePath] : []), ...(attachImagePaths || [])].filter(
      (f, idx, arr) => f && fs.existsSync(f) && arr.indexOf(f) === idx
    );
    if (files.length > 0) {
      // Open Gemini upload menu if file input isn't already in DOM
      let inputs = await s.findFileInputs();
      if (!inputs.length) {
        await s.eval(`(() => {
          const btn = document.querySelector('button[aria-label*="Add" i], button[aria-label*="Upload" i]');
          if (btn) btn.click();
        })()`);
        await sleep(1000);
        inputs = await s.findFileInputs();
      }
      const imgInput = inputs.find((i) => /image/i.test(i.accept)) || inputs[0];
      if (imgInput) {
        await s.uploadFiles(imgInput.nodeId, files);
        await sleep(3500 + files.length * 1500);
      }
    }

    const existingImgCount = expectImage
      ? await s.eval(`document.querySelectorAll('model-response img, generated-image img').length`)
      : 0;

    await s.click(editor.x, editor.y);
    await sleep(250);
    await s.insertText(prompt);
    await sleep(600);

    const sent = await s.eval(`(() => {
      const b = document.querySelector('button[aria-label*="Send" i], button.send-button');
      if (b && !b.disabled) { b.click(); return true; }
      return false;
    })()`);
    if (!sent) return { ok: false, code: "GEMINI_WEB_FALLBACK", reason: "send_button_not_found" };

    if (expectImage && outImagePath) {
      // Poll up to 90s for a freshly generated large image inside model-response
      const imgData = await s.waitFor(`(() => {
        const imgs = Array.from(document.querySelectorAll('model-response img, generated-image img'))
          .filter(i => i.complete && i.naturalWidth >= 400 && !/avatar|profile|googleusercontent\\.com\\/a\\//i.test(i.src || ""));
        if (imgs.length <= ${Number(existingImgCount || 0)}) return null;
        const latest = imgs[imgs.length - 1];
        try {
          const c = document.createElement("canvas");
          c.width = latest.naturalWidth;
          c.height = latest.naturalHeight;
          c.getContext("2d").drawImage(latest, 0, 0);
          const data = c.toDataURL("image/png");
          if (data && data.startsWith("data:image/png")) return data;
        } catch {}
        return latest.src || null;
      })()`, 90000, 2500);
      if (!imgData) {
        return { ok: false, code: "GEMINI_WEB_FALLBACK", reason: "no_generated_image" };
      }
      fs.mkdirSync(path.dirname(outImagePath), { recursive: true });
      if (imgData.startsWith("data:image/")) {
        fs.writeFileSync(outImagePath, Buffer.from(imgData.split(",")[1], "base64"));
      } else {
        const res = await fetch(imgData);
        if (!res.ok) return { ok: false, code: "GEMINI_WEB_FALLBACK", reason: "download_failed" };
        fs.writeFileSync(outImagePath, Buffer.from(await res.arrayBuffer()));
      }
      return { ok: true, imagePath: outImagePath };
    }

    await sleep(10000);
    const text = await s.eval(`(() => {
      const nodes = Array.from(document.querySelectorAll('model-response .markdown, message-content'));
      return (nodes[nodes.length - 1]?.innerText || "").trim();
    })()`);
    if (!text) return { ok: false, code: "GEMINI_WEB_FALLBACK", reason: "empty_response" };
    return { ok: true, text };
  } catch (err) {
    return { ok: false, code: "GEMINI_WEB_FALLBACK", reason: err.message };
  } finally {
    s.close();
  }
}

export const CHROME_PUBLISHERS = {
  x: publishXChrome,
  linkedin: publishLinkedInChrome,
  substack: publishSubstackChrome,
  reddit: publishRedditChrome,
  bluesky: publishBlueskyChrome,
};
