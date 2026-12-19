import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const apiDir = path.join(root, "src", "app", "api");
const hiddenApiDir = path.join(root, "src", "app", "_api_capacitor_tmp");

let movedApi = false;

try {
  // Static export (`output: "export"`) does not support Next.js API route handlers.
  // Temporarily hide src/app/api during the Capacitor bundle build and always restore it.
  if (fs.existsSync(apiDir)) {
    if (fs.existsSync(hiddenApiDir)) {
      throw new Error(`Temporary folder already exists: ${hiddenApiDir}`);
    }
    fs.renameSync(apiDir, hiddenApiDir);
    movedApi = true;
    console.log("Temporarily excluded src/app/api for static Capacitor export...");
  }

  execSync("npx next build", {
    stdio: "inherit",
    env: {
      ...process.env,
      CAPACITOR_BUILD: "1",
    },
  });
} finally {
  if (movedApi && fs.existsSync(hiddenApiDir)) {
    fs.renameSync(hiddenApiDir, apiDir);
    console.log("Restored src/app/api.");
  }
}
