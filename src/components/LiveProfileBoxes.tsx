"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  X,
  RefreshCw,
  Plus,
  ExternalLink,
  AlertTriangle,
  Globe,
  Maximize2,
  Eye,
  EyeOff,
  Play,
  ArrowLeft,
  ArrowRight,
  RotateCw,
  Send,
  Lock,
} from "lucide-react";
import type { ChromeProfileInfo, ChromeProfileStatus } from "@/types/tracker";
import { getApiUrl } from "@/lib/apiBase";

interface LiveProfileBoxesProps {
  onNeedsHuman?: (profile: ChromeProfileInfo) => void;
  defaultOpen?: boolean;
}

const BADGE_MAP: Record<
  ChromeProfileStatus,
  { label: string; className: string }
> = {
  stopped: {
    label: "IDLE",
    className: "bg-zinc-700/60 text-zinc-300 border-zinc-600/50",
  },
  starting: {
    label: "BOOTING",
    className: "bg-sky-500/20 text-sky-300 border-sky-400/30",
  },
  running_hidden: {
    label: "LIVE",
    className: "bg-emerald-500/20 text-emerald-300 border-emerald-400/30",
  },
  running_visible: {
    label: "OPEN",
    className: "bg-cyan-500/20 text-cyan-300 border-cyan-400/35",
  },
  needs_human: {
    label: "LOGIN",
    className: "bg-amber-500/20 text-amber-300 border-amber-400/40",
  },
  done: {
    label: "DONE",
    className: "bg-indigo-500/25 text-indigo-200 border-indigo-400/35",
  },
  error: {
    label: "ERROR",
    className: "bg-red-500/20 text-red-300 border-red-400/40",
  },
};

function truncateUrl(url: string): string {
  const clean = (url || "").replace(/^https?:\/\//, "");
  return clean.length > 34 ? `${clean.slice(0, 33)}…` : clean;
}

export const LiveProfileBoxes: React.FC<LiveProfileBoxesProps> = ({
  onNeedsHuman,
  defaultOpen = false,
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [profiles, setProfiles] = useState<ChromeProfileInfo[]>([]);
  const [chromeAvailable, setChromeAvailable] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [zoomId, setZoomId] = useState<string | null>(null);
  const [navUrl, setNavUrl] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [webOnlyMode, setWebOnlyMode] = useState(true);
  const [interacting, setInteracting] = useState(false);
  const [typeDraft, setTypeDraft] = useState("");
  const [clickRipple, setClickRipple] = useState<{ x: number; y: number } | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const scrollTimerRef = useRef<number | null>(null);
  const pendingScrollRef = useRef<{ dx: number; dy: number; xNorm: number; yNorm: number }>({
    dx: 0,
    dy: 0,
    xNorm: 0.5,
    yNorm: 0.5,
  });

  const alertedIdsRef = useRef<Set<string>>(new Set());

  const fetchProfiles = useCallback(
    async (withScreenshots: boolean) => {
      setIsLoading(true);
      try {
        const res = await fetch(
          getApiUrl(`/api/profiles${withScreenshots ? "?screenshots=1" : ""}`),
          { cache: "no-store" }
        );
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          setErrorMsg(
            data.error || "Live Chrome Boxes require running the app locally (`npm run dev`)."
          );
          return;
        }
        const data = (await res.json()) as {
          chromeAvailable: boolean;
          profiles: ChromeProfileInfo[];
        };
        setErrorMsg(null);
        setChromeAvailable(data.chromeAvailable);
        setProfiles(data.profiles || []);

        for (const p of data.profiles || []) {
          if (p.status === "needs_human" && !alertedIdsRef.current.has(p.id)) {
            alertedIdsRef.current.add(p.id);
            onNeedsHuman?.(p);
          } else if (p.status !== "needs_human") {
            alertedIdsRef.current.delete(p.id);
          }
        }
      } catch {
        setErrorMsg(
          "Could not reach local Chrome Profile Manager. Run `npm run dev` on your Mac."
        );
      } finally {
        setIsLoading(false);
      }
    },
    [onNeedsHuman]
  );

  // Initial lightweight status load
  useEffect(() => {
    fetchProfiles(false);
  }, [fetchProfiles]);

  // Poll live background screenshots while drawer (4s) or interactive Chrome modal (1.5s) is open
  useEffect(() => {
    if (!isOpen && !zoomId) return;
    fetchProfiles(true);
    const id = window.setInterval(
      () => {
        fetchProfiles(true);
      },
      zoomId ? 1500 : 4000
    );
    return () => window.clearInterval(id);
  }, [isOpen, zoomId, fetchProfiles]);

  const sendInteract = useCallback(
    async (
      profileId: string,
      input:
        | { type: "click"; xNorm: number; yNorm: number }
        | { type: "scroll"; xNorm: number; yNorm: number; deltaX: number; deltaY: number }
        | { type: "type"; text: string }
        | { type: "key"; key: string }
        | { type: "back" }
        | { type: "forward" }
        | { type: "reload" }
    ) => {
      setInteracting(true);
      try {
        const res = await fetch(getApiUrl(`/api/profiles/${profileId}/action`), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "interact", input }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          profile?: ChromeProfileInfo;
          error?: string;
        };
        if (!res.ok) {
          setErrorMsg(data.error || "Interaction failed.");
          return;
        }
        if (data.profile) {
          setProfiles((prev) =>
            prev.map((item) => (item.id === profileId ? data.profile! : item))
          );
          if (input.type === "back" || input.type === "forward" || input.type === "reload") {
            setNavUrl(data.profile.currentUrl || data.profile.startUrl);
          }
        }
      } catch {
        setErrorMsg("Could not send input to Chrome profile.");
      } finally {
        setInteracting(false);
      }
    },
    []
  );

  const openInWebChrome = async (profile: ChromeProfileInfo) => {
    setZoomId(profile.id);
    setNavUrl(profile.currentUrl || profile.startUrl);
    if (profile.status === "stopped" || profile.status === "error") {
      await runAction(profile.id, "start_hidden");
    }
    window.setTimeout(() => viewportRef.current?.focus(), 120);
  };

  const runAction = async (
    profileId: string,
    action: "show" | "hide" | "start_hidden" | "stop" | "toggle_box" | "navigate",
    url?: string
  ) => {
    setBusyId(profileId);
    setErrorMsg(null);
    try {
      const res = await fetch(getApiUrl(`/api/profiles/${profileId}/action`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, url }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        profile?: ChromeProfileInfo;
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(data.error || `Action "${action}" failed.`);
        return;
      }
      if (data.profile) {
        setProfiles((prev) =>
          prev.map((p) => (p.id === profileId ? { ...p, ...data.profile } : p))
        );
      }
      window.setTimeout(() => fetchProfiles(true), 450);
    } catch {
      setErrorMsg("Failed to contact Chrome profile API.");
    } finally {
      setBusyId(null);
    }
  };

  const handleAddProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim() || !newUrl.trim()) return;
    setErrorMsg(null);
    try {
      const res = await fetch(getApiUrl("/api/profiles"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: newLabel.trim(),
          category: "App",
          startUrl: newUrl.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        profile?: ChromeProfileInfo;
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(data.error || "Could not add profile.");
        return;
      }
      setNewLabel("");
      setNewUrl("");
      setShowAddForm(false);
      await fetchProfiles(false);
      if (data.profile) {
        await runAction(data.profile.id, "start_hidden");
      }
    } catch {
      setErrorMsg("Failed to create Chrome profile.");
    }
  };

  const activeCount = useMemo(
    () =>
      profiles.filter(
        (p) =>
          p.status === "running_hidden" ||
          p.status === "running_visible" ||
          p.status === "needs_human" ||
          p.status === "starting"
      ).length,
    [profiles]
  );

  const needsHumanCount = useMemo(
    () => profiles.filter((p) => p.status === "needs_human").length,
    [profiles]
  );

  const zoomedProfile = useMemo(
    () => profiles.find((p) => p.id === zoomId) || null,
    [profiles, zoomId]
  );

  useEffect(() => {
    if (zoomedProfile) {
      setNavUrl(zoomedProfile.currentUrl || zoomedProfile.startUrl);
    }
  }, [zoomedProfile?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      {/* Expanded Floating Drawer (matching Screenshot 1) */}
      {isOpen && (
        <div className="fixed inset-x-3 bottom-20 sm:inset-x-auto sm:right-5 sm:bottom-20 sm:w-[760px] max-w-[calc(100vw-24px)] max-h-[78vh] z-40 rounded-3xl border border-white/10 bg-[#0d1018]/95 backdrop-blur-2xl text-zinc-100 shadow-[0_24px_80px_rgba(0,0,0,0.65)] flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-bold tracking-tight text-white">
                  Live Profile Boxes
                </h3>
                <span className="text-[11px] text-zinc-400 truncate">
                  {webOnlyMode
                    ? "Web-only mode ON — no desktop apps will open"
                    : "Desktop window unlock active — click Show Window if needed"}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setWebOnlyMode((v) => !v)}
                title={
                  webOnlyMode
                    ? "Web-only mode ON (blocks desktop Chrome windows). Click to allow window popup."
                    : "Click to lock back to Web-only mode."
                }
                className={`min-h-[32px] px-2.5 rounded-xl border text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                  webOnlyMode
                    ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                    : "border-amber-400/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                }`}
              >
                <span>{webOnlyMode ? "Web Only: ON" : "Web Only: OFF"}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm((v) => !v)}
                className="min-h-[32px] px-2.5 rounded-xl border border-white/12 bg-white/5 hover:bg-white/10 text-[11px] font-semibold flex items-center gap-1 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">New Chrome</span>
              </button>
              <button
                type="button"
                onClick={() => fetchProfiles(true)}
                disabled={isLoading}
                className="min-h-[32px] px-3 rounded-xl border border-white/12 bg-white/5 hover:bg-white/10 text-[11px] font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3 h-3 ${isLoading ? "animate-spin" : ""}`}
                />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close Live Profile Boxes"
                className="w-8 h-8 rounded-xl border border-white/12 bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Add Custom Chrome Profile Bar */}
          {showAddForm && (
            <form
              onSubmit={handleAddProfile}
              className="px-4 py-2.5 border-b border-white/10 bg-white/[0.03] flex flex-col sm:flex-row gap-2"
            >
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="Profile name (e.g. Threads, Bluesky, Discord)"
                className="flex-1 min-h-[36px] px-3 rounded-xl bg-black/40 border border-white/12 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-cyan-400/60"
              />
              <input
                type="text"
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="https://..."
                className="flex-1 min-h-[36px] px-3 rounded-xl bg-black/40 border border-white/12 text-xs font-mono text-white placeholder:text-zinc-500 focus:outline-none focus:border-cyan-400/60"
              />
              <button
                type="submit"
                className="min-h-[36px] px-4 rounded-xl bg-cyan-500 text-zinc-950 text-xs font-bold hover:bg-cyan-400 transition-colors shrink-0"
              >
                Add in Web Box
              </button>
            </form>
          )}

          {/* Error Notice */}
          {(errorMsg || !chromeAvailable) && (
            <div className="mx-4 mt-3 px-3 py-2 rounded-xl border border-amber-400/30 bg-amber-500/10 text-amber-200 text-[11px] flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>
                {errorMsg ||
                  "Google Chrome was not found at the default path. Set CHROME_PATH in .env.local."}
              </span>
            </div>
          )}

          {/* Profile Cards Grid */}
          <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {profiles.map((p) => {
              const badge = BADGE_MAP[p.status] || BADGE_MAP.stopped;
              const isBusy = busyId === p.id;
              const isRunning =
                p.status === "running_hidden" ||
                p.status === "running_visible" ||
                p.status === "needs_human";

              return (
                <div
                  key={p.id}
                  className={`rounded-2xl border bg-[#121622] overflow-hidden flex flex-col ${
                    p.status === "needs_human"
                      ? "border-amber-400/50"
                      : "border-white/10"
                  }`}
                >
                  {/* Card Title & Status */}
                  <div className="px-3 py-2 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white truncate">
                      {p.label} · {p.category}
                    </span>
                    <span
                      className={`text-[9px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  {/* Live Preview Thumbnail */}
                  <button
                    type="button"
                    onClick={() => setZoomId(p.id)}
                    className="relative aspect-[16/10] w-full bg-[#090c13] border-y border-white/8 overflow-hidden group text-left"
                    title="Click to zoom preview"
                  >
                    {p.screenshotDataUrl && p.boxEnabled ? (
                      <img
                        src={p.screenshotDataUrl}
                        alt={`${p.label} live browser preview`}
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 px-3 text-center">
                        <Globe className="w-5 h-5 text-zinc-600" />
                        <span className="text-[10px] text-zinc-400">
                          {!p.boxEnabled
                            ? "Preview paused (Box: OFF)"
                            : isRunning
                            ? "Capturing live frame…"
                            : "Stopped — click Start in Box"}
                        </span>
                      </div>
                    )}
                    <span className="opacity-0 group-hover:opacity-100 transition-opacity absolute top-2 right-2 p-1.5 rounded-lg bg-black/70 text-white">
                      <Maximize2 className="w-3 h-3" />
                    </span>
                  </button>

                  {/* Status Copy + URL */}
                  <div className="px-3 pt-2 pb-1.5 space-y-0.5 min-h-[46px]">
                    <p
                      className={`text-[10px] leading-snug line-clamp-2 ${
                        p.status === "needs_human"
                          ? "text-amber-300 font-medium"
                          : "text-zinc-300"
                      }`}
                    >
                      {p.statusMessage}
                    </p>
                    <p className="text-[9px] font-mono text-zinc-500 truncate">
                      {truncateUrl(p.currentUrl || p.startUrl)}
                    </p>
                  </div>

                  {/* Card Footer Buttons (matching Screenshot 1) */}
                  <div className="px-2.5 pb-2.5 pt-1 flex items-center gap-1.5">
                    {p.isVisible ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => runAction(p.id, "hide")}
                        className="flex-1 min-h-[30px] px-2 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/30 text-[10px] font-semibold flex items-center justify-center gap-1 disabled:opacity-50"
                      >
                        <EyeOff className="w-3 h-3" />
                        <span>Hide</span>
                      </button>
                    ) : webOnlyMode ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openInWebChrome(p)}
                        className="flex-1 min-h-[30px] px-2 rounded-lg bg-white/[0.08] border border-white/12 text-zinc-100 hover:bg-white/[0.14] text-[10px] font-semibold flex items-center justify-center gap-1 disabled:opacity-50"
                      >
                        <Globe className="w-3 h-3" />
                        <span>Open in Web</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => runAction(p.id, "show")}
                        className="flex-1 min-h-[30px] px-2 rounded-lg bg-white/[0.08] border border-white/12 text-zinc-100 hover:bg-white/[0.14] text-[10px] font-semibold flex items-center justify-center gap-1 disabled:opacity-50"
                      >
                        <Eye className="w-3 h-3" />
                        <span>{isBusy ? "Opening…" : "Show Window"}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        isRunning
                          ? runAction(p.id, "toggle_box")
                          : runAction(p.id, "start_hidden")
                      }
                      className="min-h-[30px] px-2.5 rounded-lg bg-white/[0.06] border border-white/10 text-zinc-200 hover:bg-white/[0.12] text-[10px] font-semibold flex items-center gap-1 disabled:opacity-50 shrink-0"
                    >
                      {!isRunning ? (
                        <>
                          <Play className="w-2.5 h-2.5" />
                          <span>Bg</span>
                        </>
                      ) : (
                        <span>Box: {p.boxEnabled ? "ON" : "OFF"}</span>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy || !isRunning}
                      onClick={() => runAction(p.id, "stop")}
                      aria-label={`Stop ${p.label}`}
                      className="w-[30px] h-[30px] rounded-lg bg-white/[0.06] border border-white/10 text-zinc-400 hover:text-red-300 hover:border-red-400/40 flex items-center justify-center disabled:opacity-35 shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Interactive Chrome-Style Browser Modal */}
      {zoomedProfile && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-5xl rounded-2xl border border-[#3c4043] bg-[#202124] text-zinc-100 overflow-hidden shadow-[0_24px_90px_rgba(0,0,0,0.8)] flex flex-col max-h-[92vh]">
            {/* Chrome Tab Strip */}
            <div className="px-3 pt-2 bg-[#17181b] flex items-end justify-between gap-2 select-none">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex items-center gap-1.5 pb-2.5 pl-1 shrink-0">
                  <button
                    type="button"
                    aria-label="Close Chrome view"
                    onClick={() => setZoomId(null)}
                    className="w-3 h-3 rounded-full bg-[#ff5f57] hover:brightness-110"
                  />
                  <span className="w-3 h-3 rounded-full bg-[#febc2e]/70" />
                  <span className="w-3 h-3 rounded-full bg-[#28c840]/70" />
                </div>
                <div className="flex items-center gap-2 px-3 py-2 rounded-t-xl bg-[#202124] border-t border-x border-[#3c4043]/60 max-w-[340px] min-w-[160px]">
                  <Globe className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                  <span className="text-xs font-medium text-zinc-100 truncate">
                    {zoomedProfile.title || `${zoomedProfile.label} · ${zoomedProfile.category}`}
                  </span>
                  <span
                    className={`ml-auto text-[9px] font-bold px-1.5 py-0.5 rounded-full border shrink-0 ${
                      BADGE_MAP[zoomedProfile.status].className
                    }`}
                  >
                    {interacting ? "SYNC" : BADGE_MAP[zoomedProfile.status].label}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 pb-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    runAction(
                      zoomedProfile.id,
                      zoomedProfile.isVisible ? "hide" : "show"
                    )
                  }
                  className="px-2.5 py-1 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/10 text-[11px] font-medium text-zinc-200 flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span className="hidden sm:inline">
                    {zoomedProfile.isVisible ? "Hide Desktop" : "Desktop Chrome"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setZoomId(null)}
                  className="p-1.5 rounded-lg hover:bg-white/10 text-zinc-300"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Chrome Toolbar / Omnibox */}
            <div className="px-2.5 py-2 bg-[#202124] border-b border-[#3c4043]/70 flex items-center gap-1.5">
              <button
                type="button"
                title="Back"
                onClick={() => sendInteract(zoomedProfile.id, { type: "back" })}
                className="w-8 h-8 rounded-full hover:bg-white/10 text-zinc-300 flex items-center justify-center shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                title="Forward"
                onClick={() => sendInteract(zoomedProfile.id, { type: "forward" })}
                className="w-8 h-8 rounded-full hover:bg-white/10 text-zinc-300 flex items-center justify-center shrink-0"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                title="Reload"
                onClick={() => sendInteract(zoomedProfile.id, { type: "reload" })}
                className="w-8 h-8 rounded-full hover:bg-white/10 text-zinc-300 flex items-center justify-center shrink-0"
              >
                <RotateCw className={`w-3.5 h-3.5 ${interacting ? "animate-spin" : ""}`} />
              </button>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (navUrl.trim()) runAction(zoomedProfile.id, "navigate", navUrl.trim());
                }}
                className="flex-1 flex items-center gap-2 h-8 px-3 rounded-full bg-[#303134] border border-transparent focus-within:border-cyan-400/60"
              >
                <Lock className="w-3 h-3 text-emerald-400 shrink-0" />
                <input
                  type="text"
                  value={navUrl}
                  onChange={(e) => setNavUrl(e.target.value)}
                  placeholder="Search or enter URL..."
                  className="flex-1 bg-transparent text-xs font-mono text-zinc-100 focus:outline-none min-w-0"
                />
                <button
                  type="submit"
                  className="text-[11px] font-semibold text-cyan-300 hover:text-cyan-200 px-1.5"
                >
                  Go
                </button>
              </form>
            </div>

            {/* Interactive Live Chrome Viewport */}
            <div
              ref={viewportRef}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.metaKey || e.ctrlKey || e.altKey) return;
                const mappedKeys = [
                  "Enter",
                  "Backspace",
                  "Tab",
                  "Escape",
                  "ArrowLeft",
                  "ArrowRight",
                  "ArrowUp",
                  "ArrowDown",
                  "Delete",
                  " ",
                ];
                if (mappedKeys.includes(e.key)) {
                  e.preventDefault();
                  sendInteract(zoomedProfile.id, { type: "key", key: e.key });
                } else if (e.key.length === 1) {
                  e.preventDefault();
                  sendInteract(zoomedProfile.id, { type: "type", text: e.key });
                }
              }}
              className="flex-1 bg-[#121316] overflow-auto flex items-center justify-center p-2 min-h-[340px] focus:outline-none focus:ring-1 focus:ring-inset focus:ring-cyan-500/30"
            >
              {zoomedProfile.screenshotDataUrl ? (
                <div className="relative inline-block max-w-full">
                  <img
                    src={zoomedProfile.screenshotDataUrl}
                    alt={`${zoomedProfile.label} live Chrome viewport`}
                    draggable={false}
                    onClick={(e) => {
                      viewportRef.current?.focus();
                      const rect = e.currentTarget.getBoundingClientRect();
                      const xNorm = (e.clientX - rect.left) / rect.width;
                      const yNorm = (e.clientY - rect.top) / rect.height;
                      setClickRipple({ x: xNorm * 100, y: yNorm * 100 });
                      window.setTimeout(() => setClickRipple(null), 450);
                      sendInteract(zoomedProfile.id, { type: "click", xNorm, yNorm });
                    }}
                    onWheel={(e) => {
                      e.preventDefault();
                      const rect = e.currentTarget.getBoundingClientRect();
                      pendingScrollRef.current.dx += e.deltaX;
                      pendingScrollRef.current.dy += e.deltaY;
                      pendingScrollRef.current.xNorm = (e.clientX - rect.left) / rect.width;
                      pendingScrollRef.current.yNorm = (e.clientY - rect.top) / rect.height;
                      if (scrollTimerRef.current) return;
                      scrollTimerRef.current = window.setTimeout(() => {
                        const { dx, dy, xNorm, yNorm } = pendingScrollRef.current;
                        pendingScrollRef.current = { dx: 0, dy: 0, xNorm, yNorm };
                        scrollTimerRef.current = null;
                        sendInteract(zoomedProfile.id, {
                          type: "scroll",
                          xNorm,
                          yNorm,
                          deltaX: dx,
                          deltaY: dy,
                        });
                      }, 120);
                    }}
                    className="max-w-full max-h-[68vh] rounded-md border border-white/10 shadow-lg cursor-pointer select-none block"
                  />
                  {clickRipple && (
                    <span
                      style={{ left: `${clickRipple.x}%`, top: `${clickRipple.y}%` }}
                      className="pointer-events-none absolute w-5 h-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-cyan-300 bg-cyan-400/25 animate-ping"
                    />
                  )}
                </div>
              ) : (
                <div className="text-center space-y-2 py-12">
                  <Globe className="w-8 h-8 mx-auto text-zinc-500 animate-pulse" />
                  <p className="text-xs text-zinc-300">
                    {zoomedProfile.statusMessage}
                  </p>
                  <button
                    type="button"
                    onClick={() => runAction(zoomedProfile.id, "start_hidden")}
                    className="mt-2 px-3.5 py-1.5 rounded-full bg-cyan-500 text-zinc-950 text-xs font-bold hover:bg-cyan-400"
                  >
                    Start Chrome Session
                  </button>
                </div>
              )}
            </div>

            {/* Bottom Quick-Type / Paste Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!typeDraft) return;
                sendInteract(zoomedProfile.id, { type: "type", text: typeDraft });
                setTypeDraft("");
              }}
              className="px-3 py-2 bg-[#17181b] border-t border-[#3c4043]/60 flex items-center gap-2"
            >
              <span className="text-[10px] text-zinc-400 shrink-0 hidden sm:inline">
                Click/scroll page directly or type:
              </span>
              <input
                type="text"
                value={typeDraft}
                onChange={(e) => setTypeDraft(e.target.value)}
                placeholder="Type text into active field inside Chrome…"
                className="flex-1 min-h-[30px] px-3 rounded-full bg-[#303134] border border-white/10 text-xs text-zinc-100 focus:outline-none focus:border-cyan-400/60"
              />
              <button
                type="submit"
                disabled={!typeDraft || interacting}
                className="min-h-[30px] px-3 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/30 text-[11px] font-semibold flex items-center gap-1 disabled:opacity-40"
              >
                <Send className="w-3 h-3" />
                <span>Send</span>
              </button>
              <button
                type="button"
                onClick={() => sendInteract(zoomedProfile.id, { type: "key", key: "Enter" })}
                className="min-h-[30px] px-2.5 rounded-full bg-white/[0.07] border border-white/10 text-[11px] text-zinc-200 hover:bg-white/[0.14]"
              >
                Enter
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Floating Bottom-Right Pill Button (matching Screenshot 2) */}
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className={`fixed right-5 bottom-5 z-40 min-h-[44px] px-4 rounded-full bg-[#111520]/95 backdrop-blur-xl text-zinc-100 text-xs font-semibold flex items-center gap-2.5 transition-all hover:scale-[1.03] active:scale-[0.98] ${
          isOpen
            ? "border border-cyan-400/90 shadow-[0_0_0_2px_rgba(34,211,238,0.22),0_10px_28px_rgba(0,0,0,0.5)]"
            : needsHumanCount > 0
            ? "border border-amber-400/80 shadow-[0_0_0_2px_rgba(251,191,36,0.22),0_10px_28px_rgba(0,0,0,0.45)]"
            : "border border-cyan-400/50 shadow-[0_0_0_1px_rgba(34,211,238,0.18),0_10px_28px_rgba(0,0,0,0.45)]"
        }`}
      >
        <span
          className={`w-2 h-2 rounded-full ${
            needsHumanCount > 0
              ? "bg-amber-400 animate-pulse"
              : activeCount > 0
              ? "bg-emerald-400 animate-pulse"
              : "bg-zinc-500"
          }`}
        />
        <span>Live Boxes</span>
        <span className="min-w-[20px] h-[20px] px-1.5 rounded-full bg-white/10 text-[10px] font-bold flex items-center justify-center">
          {activeCount || profiles.length}
        </span>
      </button>
    </>
  );
};
