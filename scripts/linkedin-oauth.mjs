/**
 * One-time LinkedIn OAuth 2.0 helper (zero dependencies, Node 22+).
 *
 * Exchanges your LINKEDIN_CLIENT_ID + LINKEDIN_CLIENT_SECRET for a 60-day
 * LINKEDIN_ACCESS_TOKEN (and auto-resolves LINKEDIN_AUTHOR_URN), saving both
 * into your gitignored `.env.local`.
 *
 * Setup (one time):
 *   In LinkedIn Developer Portal -> Your App -> Auth -> Authorized redirect URLs:
 *   Add: http://127.0.0.1:3456/callback
 *
 * Run:
 *   node scripts/linkedin-oauth.mjs
 */

import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const ENV_FILE = path.resolve(process.cwd(), ".env.local");
const PORT = Number(process.env.LINKEDIN_OAUTH_PORT || 3456);
const REDIRECT_URI = `http://127.0.0.1:${PORT}/callback`;
const SCOPES = ["openid", "profile", "w_member_social"].join(" ");

function loadEnv() {
  if (!fs.existsSync(ENV_FILE)) return;
  for (const line of fs.readFileSync(ENV_FILE, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const i = trimmed.indexOf("=");
    const k = trimmed.slice(0, i).trim();
    const v = trimmed.slice(i + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[k]) process.env[k] = v;
  }
}

function upsertEnvKeys(updates) {
  let content = fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, "utf8") : "";
  for (const [key, value] of Object.entries(updates)) {
    const line = `${key}=${value}`;
    const rx = new RegExp(`^${key}=.*$`, "m");
    if (rx.test(content)) content = content.replace(rx, line);
    else content = `${content.replace(/\s*$/, "")}\n${line}\n`;
  }
  fs.writeFileSync(ENV_FILE, content, "utf8");
}

loadEnv();

const CLIENT_ID = (process.env.LINKEDIN_CLIENT_ID || "").trim();
const CLIENT_SECRET = (process.env.LINKEDIN_CLIENT_SECRET || "").trim();

if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error("Missing LINKEDIN_CLIENT_ID or LINKEDIN_CLIENT_SECRET in .env.local.");
  process.exit(1);
}

const state = crypto.randomBytes(16).toString("hex");
const authUrl = new URL("https://www.linkedin.com/oauth/v2/authorization");
authUrl.searchParams.set("response_type", "code");
authUrl.searchParams.set("client_id", CLIENT_ID);
authUrl.searchParams.set("redirect_uri", REDIRECT_URI);
authUrl.searchParams.set("state", state);
authUrl.searchParams.set("scope", SCOPES);

console.log("\n=== LinkedIn One-Time OAuth Setup ===");
console.log(`1. In LinkedIn Developer Portal -> Your App -> Auth -> Authorized redirect URLs, add:\n   ${REDIRECT_URI}`);
console.log(`2. Open this URL in your browser and click Allow:\n\n   ${authUrl.toString()}\n`);
console.log(`Waiting for callback on ${REDIRECT_URI} ...`);

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
    if (url.pathname !== "/callback") {
      res.writeHead(404);
      res.end("Not found");
      return;
    }

    const err = url.searchParams.get("error");
    if (err) {
      const desc = url.searchParams.get("error_description") || err;
      res.writeHead(400, { "Content-Type": "text/plain" });
      res.end(`LinkedIn OAuth error: ${desc}`);
      console.error(`\nOAuth error: ${desc}`);
      server.close();
      process.exit(1);
    }

    if (url.searchParams.get("state") !== state) {
      res.writeHead(400, { "Content-Type": "text/plain" });
      res.end("State mismatch — please retry.");
      console.error("\nOAuth state mismatch.");
      server.close();
      process.exit(1);
    }

    const code = url.searchParams.get("code");
    if (!code) {
      res.writeHead(400, { "Content-Type": "text/plain" });
      res.end("Missing authorization code.");
      return;
    }

    const tokRes = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: REDIRECT_URI,
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
      }),
    });
    const tokData = await tokRes.json();
    if (!tokRes.ok || !tokData.access_token) {
      const msg = tokData.error_description || JSON.stringify(tokData);
      res.writeHead(500, { "Content-Type": "text/plain" });
      res.end(`Token exchange failed: ${msg}`);
      console.error(`\nToken exchange failed: ${msg}`);
      server.close();
      process.exit(1);
    }

    const updates = { LINKEDIN_ACCESS_TOKEN: tokData.access_token };
    let authorUrn = "";
    try {
      const uiRes = await fetch("https://api.linkedin.com/v2/userinfo", {
        headers: { Authorization: `Bearer ${tokData.access_token}` },
      });
      if (uiRes.ok) {
        const ui = await uiRes.json();
        if (ui?.sub) {
          authorUrn = `urn:li:person:${ui.sub}`;
          updates.LINKEDIN_AUTHOR_URN = authorUrn;
        }
      }
    } catch {}

    upsertEnvKeys(updates);
    const days = tokData.expires_in ? Math.round(tokData.expires_in / 86400) : 60;

    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(
      `<h2>LinkedIn Connected!</h2><p>Saved <code>LINKEDIN_ACCESS_TOKEN</code>${
        authorUrn ? ` and <code>LINKEDIN_AUTHOR_URN</code> (${authorUrn})` : ""
      } to <code>.env.local</code> (~${days} days).</p><p>You can close this tab.</p>`
    );

    console.log(`\nSaved LINKEDIN_ACCESS_TOKEN to .env.local (expires in ~${days} days).`);
    if (authorUrn) console.log(`Saved LINKEDIN_AUTHOR_URN=${authorUrn} to .env.local.`);
    else console.log("Note: Could not auto-fetch LINKEDIN_AUTHOR_URN — enable 'Sign In with LinkedIn using OpenID Connect' or set it manually.");
    console.log("Next: copy LINKEDIN_ACCESS_TOKEN (and LINKEDIN_AUTHOR_URN) from .env.local into GitHub Repo -> Settings -> Secrets and variables -> Actions.\n");
    server.close();
  } catch (e) {
    res.writeHead(500, { "Content-Type": "text/plain" });
    res.end(`Unexpected error: ${e.message}`);
    console.error("\nUnexpected error:", e.message);
    server.close();
    process.exit(1);
  }
});

server.listen(PORT, "127.0.0.1");
