"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Download, ExternalLink, RefreshCw, ShieldAlert, ShieldCheck, Smartphone } from "lucide-react";
import { AppUpdateCheckResult, checkForAppUpdate, getCurrentAppVersion } from "@/lib/appUpdater";

export const AppUpdateCard: React.FC = () => {
  const current = getCurrentAppVersion();
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<AppUpdateCheckResult | null>(null);

  const runCheck = async () => {
    setChecking(true);
    try {
      const res = await checkForAppUpdate();
      setResult(res);
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    runCheck();
  }, []);

  const latest = result?.latest;

  return (
    <div className="p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/40 dark:bg-zinc-900/30 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
            <Smartphone className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>Android App Updates</span>
          </h3>
          <p className="text-[11px] text-zinc-500 mt-0.5 font-mono">
            Installed: v{current.versionName} (build {current.versionCode})
          </p>
        </div>

        <button
          type="button"
          onClick={runCheck}
          disabled={checking}
          className="text-xs px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 font-medium hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors flex items-center gap-1.5 disabled:opacity-50 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${checking ? "animate-spin" : ""}`} />
          <span>{checking ? "Checking..." : "Check"}</span>
        </button>
      </div>

      {result?.status === "update_available" && latest && (
        <div className="p-3 rounded-xl bg-blue-50/80 dark:bg-blue-950/35 border border-blue-200/70 dark:border-blue-800/60 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-blue-900 dark:text-blue-200">
                Update Available: v{latest.versionName} (build {latest.versionCode})
              </div>
              {latest.notes && (
                <p className="text-[11px] text-blue-700/90 dark:text-blue-300/90 mt-0.5">
                  {latest.notes}
                </p>
              )}
            </div>
            <span
              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0 ${
                latest.signed
                  ? "bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300"
                  : "bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300"
              }`}
            >
              {latest.signed ? (
                <>
                  <ShieldCheck className="w-3 h-3" />
                  <span>Same Key</span>
                </>
              ) : (
                <>
                  <ShieldAlert className="w-3 h-3" />
                  <span>Debug</span>
                </>
              )}
            </span>
          </div>

          <p className="text-[10px] text-blue-800/80 dark:text-blue-300/80">
            {latest.signed
              ? "Signed with your persistent keystore — tap below to install right over the existing Check me app without losing data."
              : "Debug-signed APK. Add ANDROID_KEYSTORE_BASE64 secrets so future builds update in place without uninstalling."}
          </p>

          <div className="flex items-center gap-2 flex-wrap">
            <a
              href={latest.downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download APK</span>
            </a>
            <a
              href={latest.latestReleaseUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-xl border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-medium flex items-center gap-1 hover:bg-blue-100/60 dark:hover:bg-blue-900/40 transition-colors"
            >
              <ExternalLink className="w-3 h-3" />
              <span>GitHub Release</span>
            </a>
          </div>
        </div>
      )}

      {result?.status === "up_to_date" && latest && (
        <div className="flex items-center gap-2 text-[11px] text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>
            Up to date with latest GitHub build (v{latest.versionName}, build {latest.versionCode}).
          </span>
        </div>
      )}

      {result?.status === "unavailable" && (
        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
          {result.error || "Run the GitHub Actions APK workflow once to publish version metadata."}
        </p>
      )}

      {result?.status !== "update_available" && (
        <div className="flex items-center gap-2 flex-wrap pt-1">
          <a
            href={latest?.downloadUrl || latest?.latestReleaseUrl || "https://github.com/HariomSinghKumarOmGit/Check-me/releases/latest"}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Latest APK</span>
          </a>
          <a
            href="https://github.com/HariomSinghKumarOmGit/Check-me/releases/latest"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 text-xs font-medium flex items-center gap-1 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <ExternalLink className="w-3 h-3" />
            <span>Releases</span>
          </a>
        </div>
      )}
    </div>
  );
};
