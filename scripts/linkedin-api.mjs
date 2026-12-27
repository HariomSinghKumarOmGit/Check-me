/**
 * Free Official LinkedIn Posts API helper (zero dependencies, Node 22+).
 *
 * Uses the modern REST endpoint `POST https://api.linkedin.com/rest/posts`
 * with the free "Share on LinkedIn" (`w_member_social`) OAuth scope.
 *
 * Env vars:
 *   LINKEDIN_ACCESS_TOKEN  (required) — 60-day OAuth bearer token
 *   LINKEDIN_AUTHOR_URN    (optional) — e.g. urn:li:person:XXXX
 *                          Auto-fetched from /v2/userinfo if omitted
 *                          (requires "Sign In with LinkedIn using OpenID Connect").
 *   LINKEDIN_API_VERSION   (optional) — YYYYMM header, default "202610".
 */

import fs from "node:fs";
import path from "node:path";
import { sanitizePublicText } from "./social-config.mjs";

const DEFAULT_API_VERSIONS = ["202610", "202609", "202606", "202601"];

function guessMime(filePath) {
  const ext = path.extname(String(filePath || "")).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  return "image/jpeg";
}

function uniqueVersions(preferred) {
  const out = [];
  for (const v of [preferred, ...DEFAULT_API_VERSIONS]) {
    const clean = String(v || "").trim();
    if (/^\d{6}$/.test(clean) && !out.includes(clean)) out.push(clean);
  }
  return out;
}

export async function uploadLinkedInImage(accessToken, authorUrn, imagePath, version = "202610") {
  const initRes = await fetch("https://api.linkedin.com/rest/images?action=initializeUpload", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "X-Restli-Protocol-Version": "2.0.0",
      "Linkedin-Version": version,
    },
    body: JSON.stringify({
      initializeUploadRequest: { owner: authorUrn },
    }),
  });
  const initText = await initRes.text();
  if (!initRes.ok) {
    throw new Error(`LinkedIn image init failed (${initRes.status}, v${version}): ${initText.slice(0, 200)}`);
  }
  const initData = JSON.parse(initText);
  const uploadUrl = initData?.value?.uploadUrl;
  const imageUrn = initData?.value?.image;
  if (!uploadUrl || !imageUrn) {
    throw new Error("LinkedIn image init missing uploadUrl or image URN.");
  }

  const bytes = fs.readFileSync(imagePath);
  const putRes = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": guessMime(imagePath),
    },
    body: bytes,
  });
  if (!putRes.ok) {
    const errText = await putRes.text().catch(() => "");
    throw new Error(`LinkedIn image binary PUT failed (${putRes.status}): ${errText.slice(0, 180)}`);
  }
  return imageUrn;
}

export async function resolveLinkedInAuthorUrn(accessToken, configuredUrn = "") {
  const clean = String(configuredUrn || "").trim();
  if (clean) return clean;
  const res = await fetch("https://api.linkedin.com/v2/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(
      `LinkedIn /v2/userinfo failed (${res.status}). Set LINKEDIN_AUTHOR_URN=urn:li:person:<id> or enable OpenID Connect scope. ${text.slice(0, 180)}`
    );
  }
  const data = JSON.parse(text);
  if (!data?.sub) {
    throw new Error("LinkedIn /v2/userinfo did not return member 'sub'. Set LINKEDIN_AUTHOR_URN manually.");
  }
  return `urn:li:person:${data.sub}`;
}

export async function publishLinkedInApi(text, opts = {}) {
  const accessToken = String(opts.accessToken ?? process.env.LINKEDIN_ACCESS_TOKEN ?? "").trim();
  if (!accessToken) {
    return { skipped: true, reason: "LINKEDIN_ACCESS_TOKEN not configured" };
  }

  const authorUrn = await resolveLinkedInAuthorUrn(
    accessToken,
    opts.authorUrn ?? process.env.LINKEDIN_AUTHOR_URN ?? ""
  );
  const commentary = sanitizePublicText(text).slice(0, 3000);
  const versions = uniqueVersions(opts.apiVersion ?? process.env.LINKEDIN_API_VERSION ?? "");

  // Normalize image list (supports either `images: [{ path, alt }]` or legacy `imagePath`)
  const rawImages = Array.isArray(opts.images) && opts.images.length > 0
    ? opts.images.map((item) =>
        typeof item === "string"
          ? { path: item, alt: opts.imageAlt || "Daily build log visual" }
          : { path: item?.path, alt: item?.alt || opts.imageAlt || "Daily build log visual" }
      )
    : opts.imagePath
      ? [{ path: opts.imagePath, alt: opts.imageAlt || "Daily build log visual" }]
      : [];
  const validImages = rawImages.filter((i) => i.path && fs.existsSync(i.path)).slice(0, 20);

  let lastErr = null;
  for (const version of versions) {
    const uploaded = [];
    let mediaFallback = false;
    for (const img of validImages) {
      try {
        const imageUrn = await uploadLinkedInImage(accessToken, authorUrn, img.path, version);
        uploaded.push({
          id: imageUrn,
          altText: sanitizePublicText(img.alt).slice(0, 200),
        });
      } catch (err) {
        const isVer = /NONEXISTENT_VERSION|INVALID_VERSION|version.*sunset|\(426/i.test(err.message);
        if (isVer) {
          lastErr = err;
          uploaded.length = 0;
          break;
        }
        mediaFallback = true;
        console.warn(`LinkedIn image upload skipped (${err.message})`);
      }
    }
    if (lastErr && validImages.length > 0 && uploaded.length === 0 && /NONEXISTENT_VERSION|INVALID_VERSION|version.*sunset|\(426/i.test(lastErr.message)) {
      lastErr = null;
      continue;
    }

    const contentBlock =
      uploaded.length >= 2
        ? { multiImage: { images: uploaded } }
        : uploaded.length === 1
          ? { media: uploaded[0] }
          : null;

    const payload = {
      author: authorUrn,
      commentary,
      visibility: "PUBLIC",
      distribution: {
        feedDistribution: "MAIN_FEED",
        targetEntities: [],
        thirdPartyDistributionChannels: [],
      },
      lifecycleState: "PUBLISHED",
      isReshareDisabledByAuthor: false,
      ...(contentBlock ? { content: contentBlock } : {}),
    };

    const res = await fetch("https://api.linkedin.com/rest/posts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        "X-Restli-Protocol-Version": "2.0.0",
        "Linkedin-Version": version,
      },
      body: JSON.stringify(payload),
    });
    const body = await res.text();
    if (res.ok) {
      return {
        id: res.headers.get("x-restli-id") || null,
        authorUrn,
        version,
        imageCount: uploaded.length,
        hasImage: uploaded.length > 0,
        ...(mediaFallback ? { mediaFallback: true } : {}),
      };
    }
    const isVersionError =
      res.status === 426 || /NONEXISTENT_VERSION|INVALID_VERSION|version.*sunset/i.test(body);
    lastErr = new Error(
      res.status === 401
        ? `LinkedIn API (401): Token expired or invalid — generate a fresh LINKEDIN_ACCESS_TOKEN. ${body.slice(0, 160)}`
        : `LinkedIn REST Posts API (${res.status}, v${version}): ${body.slice(0, 220)}`
    );
    if (!isVersionError) throw lastErr;
  }

  throw lastErr || new Error("LinkedIn REST Posts API failed across all fallback versions.");
}
