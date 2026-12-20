"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowLeft,
  Radio,
  Sparkles,
  Download,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Clock,
  PlayCircle,
  Send,
  Layers,
  Bell,
  Video,
  Zap,
  Cloud,
  Check,
  Plus,
  Trash2,
} from "lucide-react";
import {
  AutomationConfig,
  AutomationErrorAlert,
  AutomationPost,
  AutomationPostStatus,
  BrandVoicePreset,
  DailyTrackingRecord,
  StudyState,
} from "@/types/tracker";
import {
  BRAND_VOICE_PRESETS,
  buildBrandedCardSvg,
  buildDailySocialPost,
  createDefaultAutomationConfig,
  createQueuedPostsForToday,
  downloadSvgAsPng,
  formatMinutesToHM,
} from "@/lib/automationEngine";
import { LiveProfileBoxes } from "@/components/LiveProfileBoxes";
import { getApiUrl } from "@/lib/apiBase";
import type { ChromeProfileInfo } from "@/types/tracker";
import { calculateDailyScore, calculateStreak } from "@/lib/scoring";
import { isSupabaseConfigured } from "@/lib/supabaseClient";

type PanelTab = "overview" | "queue" | "channels" | "streams";

interface AutomationControlPanelProps {
  state: StudyState;
  record: DailyTrackingRecord;
  onBackToTodo: () => void;
  onUpdateAutomation: (updates: Partial<AutomationConfig>) => void;
  onUpdateRecord: (updates: Partial<DailyTrackingRecord>) => void;
  onSyncNow: () => Promise<void>;
  isSyncing: boolean;
  onOpenQuickLog?: () => void;
}

const STATUS_STYLES: Record<
  AutomationPostStatus,
  { label: string; className: string }
> = {
  published: {
    label: "Published",
    className:
      "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/20",
  },
  scheduled: {
    label: "Scheduled",
    className:
      "bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/20",
  },
  failed: {
    label: "Failed",
    className:
      "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/20",
  },
  dead_letter: {
    label: "Dead Letter",
    className:
      "bg-red-500/12 text-red-700 dark:text-red-300 border-red-500/20",
  },
};

export const AutomationControlPanel: React.FC<AutomationControlPanelProps> = ({
  state,
  record,
  onBackToTodo,
  onUpdateAutomation,
  onUpdateRecord,
  onSyncNow,
  isSyncing,
  onOpenQuickLog,
}) => {
  const [activeTab, setActiveTab] = useState<PanelTab>("overview");
  const [previewPlatform, setPreviewPlatform] = useState<
    "x" | "linkedin" | "reddit" | "substack"
  >("x");
  const [queueFilter, setQueueFilter] = useState<"all" | AutomationPostStatus>("all");
  const [isDownloadingPng, setIsDownloadingPng] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [newStreamTitle, setNewStreamTitle] = useState("");
  const [newStreamMinutes, setNewStreamMinutes] = useState("60");
  const [newStreamUrl, setNewStreamUrl] = useState("");
  const [polishedDraft, setPolishedDraft] = useState<{
    key: string;
    text: string;
  } | null>(null);
  const [isPolishing, setIsPolishing] = useState(false);
  const [isSyncingYoutube, setIsSyncingYoutube] = useState(false);
  const [stagingKey, setStagingKey] = useState<string | null>(null);

  const config: AutomationConfig = useMemo(
    () => ({
      ...createDefaultAutomationConfig(),
      ...(state.automation || {}),
      platforms: {
        ...createDefaultAutomationConfig().platforms,
        ...(state.automation?.platforms || {}),
      },
    }),
    [state.automation]
  );

  const score = useMemo(
    () => calculateDailyScore(record),
    [record]
  );
  const streak = useMemo(
    () => calculateStreak(state.dailyRecords, record.date),
    [state.dailyRecords, record.date]
  );

  const previewPost = useMemo(
    () =>
      buildDailySocialPost({
        record,
        score,
        streak,
        config,
        platform: previewPlatform,
      }),
    [record, score, streak, config, previewPlatform]
  );

  const cardSvg = useMemo(
    () =>
      buildBrandedCardSvg({
        record,
        score,
        streak,
        cardTitle: previewPost.cardTitle,
        handle:
          previewPlatform === "x"
            ? config.xHandle || "@yourhandle"
            : previewPlatform === "linkedin"
            ? config.linkedinHandle || "LinkedIn · Build in Public"
            : previewPlatform === "reddit"
            ? config.redditHandle || "r/Dailylogs"
            : config.substackHandle || "Dailylogs · Substack",
      }),
    [record, score, streak, previewPost.cardTitle, previewPlatform, config.xHandle, config.linkedinHandle]
  );

  const unreadAlerts = useMemo(
    () => config.alerts.filter((a) => !a.read),
    [config.alerts]
  );
  const failedCount = useMemo(
    () =>
      config.posts.filter((p) => p.status === "failed" || p.status === "dead_letter")
        .length,
    [config.posts]
  );

  const filteredPosts = useMemo(() => {
    const sorted = [...config.posts].sort((a, b) =>
      (b.scheduledFor || b.date).localeCompare(a.scheduledFor || a.date)
    );
    if (queueFilter === "all") return sorted;
    return sorted.filter((p) => p.status === queueFilter);
  }, [config.posts, queueFilter]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  const draftKey = `${record.date}:${previewPlatform}:${config.activePreset}`;
  const displayedDraft =
    polishedDraft?.key === draftKey ? polishedDraft.text : previewPost.content;

  const handleStageInChrome = async (
    platform: "x" | "linkedin" | "reddit" | "substack",
    text: string,
    title?: string,
    key?: string
  ) => {
    setStagingKey(key || platform);
    try {
      const res = await fetch(getApiUrl(`/api/profiles/${platform}/stage`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, title, visible: false }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        note?: string;
        error?: string;
      };
      if (!res.ok) {
        showToast(data.error || `Could not stage ${platform} in Web Box.`);
        return;
      }
      showToast(data.note || `Staged ${platform} composer in Web Box.`);
    } catch {
      showToast("Failed to stage post in Chrome.");
    } finally {
      setStagingKey(null);
    }
  };

  const handleCopyClipCommand = async (url: string, speed: number, seconds: number) => {
    const cmd = `node scripts/clip-youtube-stream.mjs --url "${url}" --speed ${speed} --seconds ${seconds}`;
    try {
      await navigator.clipboard.writeText(cmd);
      showToast("Clip command copied — paste in terminal to render MP4.");
    } catch {
      showToast(cmd);
    }
  };

  const handleQueueToday = () => {
    const nextPosts = createQueuedPostsForToday({
      record,
      score,
      streak,
      config,
    }).map((p) =>
      p.platform === previewPlatform && polishedDraft?.key === draftKey
        ? { ...p, content: polishedDraft.text }
        : p
    );
    if (nextPosts.length === 0) {
      showToast("Enable at least one platform in Channels.");
      return;
    }
    onUpdateAutomation({
      posts: [...nextPosts, ...config.posts].slice(0, 60),
      lastRunAt: new Date().toISOString(),
    });
    showToast(`Queued ${nextPosts.length} post(s) for auto-publish.`);
  };

  const handlePolishWithGemini = async () => {
    setIsPolishing(true);
    try {
      const res = await fetch(getApiUrl("/api/gemini/polish"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: previewPost.content,
          platform: previewPlatform,
          preset: config.activePreset,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        polished?: string;
        error?: string;
      };
      if (!res.ok || !data.polished) {
        showToast(data.error || "Gemini polish failed.");
        return;
      }
      setPolishedDraft({ key: draftKey, text: data.polished });
      showToast("Caption polished with Gemini Flash Lite.");
    } catch {
      showToast("Could not reach Gemini polish API.");
    } finally {
      setIsPolishing(false);
    }
  };

  const handleSyncYouTubeFeed = async () => {
    setIsSyncingYoutube(true);
    try {
      const channelId = config.youtubeChannelId || "UCHdJYclIMwOqThhvJrwD7FQ";
      const res = await fetch(
        getApiUrl(`/api/youtube/feed?channelId=${encodeURIComponent(channelId)}`),
        { cache: "no-store" }
      );
      const data = (await res.json().catch(() => ({}))) as {
        channelTitle?: string;
        videos?: Array<{
          videoId: string;
          title: string;
          url: string;
          publishedAt: string;
        }>;
        error?: string;
      };
      if (!res.ok || !data.videos) {
        showToast(data.error || "Failed to fetch YouTube feed.");
        return;
      }
      const existingIds = new Set(
        config.streams.map((s) => s.videoId).filter(Boolean)
      );
      const fresh = data.videos
        .filter((v) => !existingIds.has(v.videoId))
        .map((v) => ({
          id: `yt-${v.videoId}`,
          videoId: v.videoId,
          title: v.title,
          url: v.url,
          startedAt: v.publishedAt,
          durationMinutes: 0,
          speedFactor: config.defaultClipSpeed,
          clipTargetSeconds: config.defaultClipDurationSec,
          status: "detected" as const,
        }));
      onUpdateAutomation({
        streams: [...fresh, ...config.streams].slice(0, 30),
        lastRunAt: new Date().toISOString(),
      });
      showToast(
        fresh.length > 0
          ? `Imported ${fresh.length} new stream(s) from ${data.channelTitle || "@Daiylogs"}.`
          : `${data.channelTitle || "@Daiylogs"} is up to date (${data.videos.length} checked).`
      );
    } catch {
      showToast("Could not reach YouTube RSS endpoint.");
    } finally {
      setIsSyncingYoutube(false);
    }
  };

  const handleRetryPost = (postId: string) => {
    const updated = config.posts.map((p): AutomationPost =>
      p.id === postId
        ? {
            ...p,
            status: "scheduled",
            errorMessage: undefined,
            scheduledFor: new Date().toISOString(),
          }
        : p
    );
    onUpdateAutomation({ posts: updated });
    showToast("Post moved back to retry queue.");
  };

  const handleDeletePost = (postId: string) => {
    onUpdateAutomation({
      posts: config.posts.filter((p) => p.id !== postId),
    });
  };

  const handleDownloadCard = async () => {
    setIsDownloadingPng(true);
    try {
      await downloadSvgAsPng(cardSvg, `mytraker-card-${record.date}.png`);
      showToast("Summary card saved as PNG.");
    } catch {
      showToast("Could not export PNG card.");
    } finally {
      setIsDownloadingPng(false);
    }
  };

  const handleMarkAllAlertsRead = () => {
    onUpdateAutomation({
      alerts: config.alerts.map((a) => ({ ...a, read: true })),
    });
    showToast("All error alerts cleared.");
  };

  const handleSimulateError = () => {
    const alert: AutomationErrorAlert = {
      id: `alert-${Date.now()}`,
      platform: "x",
      title: "X API Token Expired (Test)",
      message:
        "Auto-post paused. Reconnect your X OAuth token in GitHub Secrets to resume.",
      createdAt: new Date().toISOString(),
      read: false,
    };
    const failedPost: AutomationPost = {
      id: `fail-${Date.now()}`,
      date: record.date,
      platform: "x",
      preset: config.activePreset,
      content: previewPost.content,
      cardTitle: previewPost.cardTitle,
      status: "failed",
      attempts: 1,
      errorMessage: "401 Unauthorized — OAuth token expired or missing.",
      scheduledFor: new Date().toISOString(),
    };
    onUpdateAutomation({
      alerts: [alert, ...config.alerts].slice(0, 40),
      posts: [failedPost, ...config.posts].slice(0, 60),
    });
    showToast("Test error logged — check To-Do banner & Alerts.");
  };

  const handleProfileNeedsHuman = (profile: ChromeProfileInfo) => {
    const alert: AutomationErrorAlert = {
      id: `human-${profile.id}-${Date.now()}`,
      platform:
        profile.platform === "gemini" || profile.platform === "custom"
          ? "system"
          : profile.platform,
      title: `${profile.label} needs login / interaction`,
      message: `Open Live Boxes → ${profile.label} → Show Window to sign in or finish verification.`,
      createdAt: new Date().toISOString(),
      read: false,
    };
    onUpdateAutomation({
      alerts: [alert, ...config.alerts].slice(0, 40),
    });
    showToast(`${profile.label} needs your interaction — tap Live Boxes.`);
  };

  const handleAddStream = () => {
    const mins = parseInt(newStreamMinutes, 10);
    if (!newStreamTitle.trim() || isNaN(mins) || mins <= 0) {
      showToast("Enter a stream title and valid minutes.");
      return;
    }
    const entry = {
      id: `stream-${Date.now()}`,
      title: newStreamTitle.trim(),
      url: newStreamUrl.trim() || undefined,
      startedAt: new Date().toISOString(),
      durationMinutes: mins,
      speedFactor: config.defaultClipSpeed,
      clipTargetSeconds: config.defaultClipDurationSec,
      status: "queued" as const,
      summary: record.streamSummary || undefined,
    };
    onUpdateAutomation({
      streams: [entry, ...config.streams].slice(0, 30),
    });
    onUpdateRecord({
      streamMinutes: (record.streamMinutes || 0) + mins,
      streamUrl: newStreamUrl.trim() || record.streamUrl,
    });
    setNewStreamTitle("");
    setNewStreamUrl("");
    showToast(`Logged ${formatMinutesToHM(mins)} stream & queued recap clip.`);
  };

  const supabaseReady = isSupabaseConfigured();

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* Sticky Top Header — #1 Priority: Effortless 1-Tap Return to To-Do */}
      <header className="sticky top-0 z-30 bg-[var(--bg-app)]/85 backdrop-blur-xl hairline-bottom">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToTodo}
            className="min-h-[44px] px-4 rounded-2xl bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold text-sm flex items-center gap-2 shadow-sm hover:opacity-90 active:scale-[0.98] transition-all shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>To-Do</span>
          </button>

          <div className="flex flex-col items-center min-w-0">
            <span className="text-xs font-bold tracking-tight truncate">
              Control Panel
            </span>
            <span className="text-[10px] text-[var(--text-tertiary)] flex items-center gap-1">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  config.enabled ? "bg-emerald-500 animate-pulse" : "bg-zinc-400"
                }`}
              />
              {config.enabled ? "Cloud Autopilot On" : "Autopilot Paused"}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenQuickLog && (
              <button
                type="button"
                onClick={onOpenQuickLog}
                aria-label="Open quick upload & log prompt"
                title="Write 1st log, 2nd log, what's in mind & pick platforms"
                className="min-h-[44px] px-3 rounded-2xl hairline-border bg-[var(--bg-card)] flex items-center justify-center gap-1.5 text-xs font-semibold hover:bg-[var(--bg-subtle)] transition-colors shrink-0"
              >
                <Bell className="w-3.5 h-3.5 text-indigo-500" />
                <span className="hidden sm:inline">Log</span>
              </button>
            )}
            <button
              type="button"
              onClick={onSyncNow}
              disabled={isSyncing}
              aria-label="Sync cloud state"
              className="min-h-[44px] min-w-[44px] px-3 rounded-2xl hairline-border bg-[var(--bg-card)] flex items-center justify-center gap-1.5 text-xs font-medium hover:bg-[var(--bg-subtle)] transition-colors disabled:opacity-50 shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Sync</span>
            </button>
          </div>
        </div>

        {/* Sub-Nav Tabs */}
        <div className="max-w-2xl mx-auto px-4 pb-2.5">
          <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-[var(--bg-subtle)]">
            {(
              [
                { id: "overview", label: "Overview", icon: Zap },
                {
                  id: "queue",
                  label: "Queue",
                  icon: Layers,
                  badge: failedCount > 0 ? failedCount : undefined,
                },
                { id: "channels", label: "Channels", icon: Radio },
                {
                  id: "streams",
                  label: "Streams",
                  icon: Video,
                  badge: unreadAlerts.length > 0 ? unreadAlerts.length : undefined,
                },
              ] as const
            ).map(({ id, label, icon: Icon, ...rest }) => {
              const badge = "badge" in rest ? rest.badge : undefined;
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`min-h-[36px] rounded-xl px-2 py-1.5 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-all ${
                    active
                      ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm hairline-border"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{label}</span>
                  {badge ? (
                    <span className="px-1.5 py-0.2 rounded-full bg-red-500 text-white text-[9px] font-bold">
                      {badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-2xl mx-auto px-4 py-4 pb-16 space-y-4">
        {toast && (
          <div className="px-4 py-2.5 rounded-2xl bg-[var(--accent)] text-[var(--accent-contrast)] text-xs font-medium flex items-center gap-2 shadow-sm">
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {/* Unread Error Alert Banner */}
        {unreadAlerts.length > 0 && (
          <div className="apple-card p-3.5 border-red-500/30 bg-red-500/[0.06] flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <AlertTriangle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-red-700 dark:text-red-300">
                  {unreadAlerts.length} Automation Error
                  {unreadAlerts.length > 1 ? "s" : ""}
                </p>
                <p className="text-[11px] text-red-600/90 dark:text-red-300/80 truncate">
                  {unreadAlerts[0].title}: {unreadAlerts[0].message}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab("streams")}
              className="text-[11px] font-semibold px-2.5 py-1.5 rounded-xl bg-red-500 text-white shrink-0"
            >
              Review
            </button>
          </div>
        )}

        {/* Status Summary Row */}
        <section className="grid grid-cols-3 gap-2.5">
          <div className="apple-card p-3 flex flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
              Today Score
            </span>
            <span className="text-lg font-bold tracking-tight">
              {score.totalScore}%
            </span>
            <span className="text-[10px] text-[var(--text-secondary)]">
              {streak}d streak
            </span>
          </div>
          <div className="apple-card p-3 flex flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
              Stream Time
            </span>
            <span className="text-lg font-bold tracking-tight">
              {formatMinutesToHM(record.streamMinutes || 0)}
            </span>
            <span className="text-[10px] text-[var(--text-secondary)]">
              {config.defaultClipSpeed}x recap ready
            </span>
          </div>
          <div className="apple-card p-3 flex flex-col gap-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)]">
              Cloud Link
            </span>
            <span className="text-sm font-bold tracking-tight flex items-center gap-1 mt-0.5">
              <Cloud className={`w-3.5 h-3.5 ${supabaseReady ? "text-emerald-500" : "text-amber-500"}`} />
              {supabaseReady ? "Supabase" : "Local"}
            </span>
            <span className="text-[10px] text-[var(--text-secondary)]">
              {config.alwaysOnFallback ? "Always-on" : "Log-only"}
            </span>
          </div>
        </section>

        {/* TAB 1: OVERVIEW */}
        {activeTab === "overview" && (
          <div className="space-y-4">
            {/* Quick Stream & Log Capture */}
            <div className="apple-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Today&apos;s Feed Inputs
                </h2>
                <span className="text-[11px] font-mono text-[var(--text-tertiary)]">
                  {record.date}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-[var(--bg-subtle)] space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-tertiary)]">
                    First Half Log
                  </span>
                  <p className="text-[var(--text-primary)] line-clamp-2">
                    {record.firstHalfLog || record.syllabusNotes || "No log yet — will use milestones or always-on post."}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[var(--bg-subtle)] space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-tertiary)]">
                    Second Half Log
                  </span>
                  <p className="text-[var(--text-primary)] line-clamp-2">
                    {record.secondHalfLog || record.sittingNotes || `${formatMinutesToHM(record.sittingMinutes)} deep focus logged.`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={record.streamSummary || ""}
                  onChange={(e) => onUpdateRecord({ streamSummary: e.target.value })}
                  placeholder="Optional stream highlight / what you built live..."
                  className="flex-1 min-h-[40px] px-3 rounded-xl bg-[var(--bg-subtle)] hairline-border text-xs focus:outline-none"
                />
                <input
                  type="number"
                  min={0}
                  max={1440}
                  value={record.streamMinutes || ""}
                  onChange={(e) =>
                    onUpdateRecord({
                      streamMinutes: Math.max(0, parseInt(e.target.value || "0", 10) || 0),
                    })
                  }
                  placeholder="min"
                  aria-label="Stream minutes"
                  className="w-20 min-h-[40px] px-2.5 rounded-xl bg-[var(--bg-subtle)] hairline-border text-xs font-mono text-center focus:outline-none"
                />
              </div>
            </div>

            {/* Live Post Preview */}
            <div className="apple-card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[var(--text-secondary)]" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    Auto-Post Preview
                  </h2>
                  {previewPost.isEvergreen && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/12 text-amber-700 dark:text-amber-300">
                      Always-On Fallback
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1 p-0.5 rounded-xl bg-[var(--bg-subtle)]">
                  {(["x", "linkedin", "reddit", "substack"] as const).map((plat) => (
                    <button
                      key={plat}
                      type="button"
                      onClick={() => setPreviewPlatform(plat)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition-colors ${
                        previewPlatform === plat
                          ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm"
                          : "text-[var(--text-secondary)]"
                      }`}
                    >
                      {plat === "x"
                        ? "X"
                        : plat === "linkedin"
                        ? "LinkedIn"
                        : plat === "reddit"
                        ? "Reddit"
                        : "Substack"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[var(--bg-subtle)] hairline-border whitespace-pre-wrap text-xs leading-relaxed font-normal">
                {displayedDraft}
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handlePolishWithGemini}
                  disabled={isPolishing}
                  className="min-h-[34px] px-3 rounded-xl hairline-border bg-[var(--bg-card)] text-[11px] font-semibold flex items-center gap-1.5 hover:bg-[var(--bg-subtle)] transition-colors disabled:opacity-50"
                >
                  <Sparkles className={`w-3.5 h-3.5 ${isPolishing ? "animate-pulse" : ""}`} />
                  <span>{isPolishing ? "Polishing…" : "Polish with Gemini"}</span>
                </button>
                {polishedDraft?.key === draftKey && (
                  <button
                    type="button"
                    onClick={() => setPolishedDraft(null)}
                    className="text-[11px] font-medium text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                  >
                    Reset to template
                  </button>
                )}
              </div>

              {/* Preset quick pills */}
              <div className="flex flex-wrap gap-1.5">
                {BRAND_VOICE_PRESETS.map((preset) => {
                  const selected = config.activePreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        onUpdateAutomation({ activePreset: preset.id as BrandVoicePreset })
                      }
                      className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-colors ${
                        selected
                          ? "bg-[var(--accent)] text-[var(--accent-contrast)] border-transparent"
                          : "bg-transparent border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleQueueToday}
                  className="w-full min-h-[44px] rounded-2xl bg-[var(--accent)] text-[var(--accent-contrast)] text-xs font-semibold flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.99] transition-all"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Queue Today&apos;s Posts</span>
                </button>
                <button
                  type="button"
                  disabled={stagingKey === "overview"}
                  onClick={() =>
                    handleStageInChrome(
                      previewPlatform,
                      displayedDraft,
                      previewPost.cardTitle,
                      "overview"
                    )
                  }
                  className="w-full min-h-[44px] rounded-2xl hairline-border bg-[var(--bg-subtle)] text-xs font-semibold flex items-center justify-center gap-2 hover:bg-[var(--bg-hover)] active:scale-[0.99] transition-all disabled:opacity-50"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>
                    {stagingKey === "overview"
                      ? "Opening Chrome…"
                      : `Stage in ${previewPlatform === "x" ? "X" : previewPlatform.charAt(0).toUpperCase() + previewPlatform.slice(1)}`}
                  </span>
                </button>
              </div>
            </div>

            {/* Branded Summary Card Preview (Zero-AI SVG -> PNG) */}
            <div className="apple-card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    Branded Summary Card
                  </h2>
                  <p className="text-[11px] text-[var(--text-tertiary)]">
                    Zero-AI SVG generator · attached automatically on cloud post
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadCard}
                  disabled={isDownloadingPng}
                  className="min-h-[36px] px-3 rounded-xl hairline-border bg-[var(--bg-subtle)] text-xs font-semibold flex items-center gap-1.5 hover:bg-[var(--bg-hover)] transition-colors disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isDownloadingPng ? "Saving…" : "PNG"}</span>
                </button>
              </div>
              <div
                className="w-full rounded-2xl overflow-hidden hairline-border bg-zinc-950"
                dangerouslySetInnerHTML={{ __html: cardSvg }}
              />
            </div>
          </div>
        )}

        {/* TAB 2: QUEUE & ERROR LOG */}
        {activeTab === "queue" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(["all", "scheduled", "published", "failed", "dead_letter"] as const).map(
                  (filter) => (
                    <button
                      key={filter}
                      type="button"
                      onClick={() => setQueueFilter(filter)}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-semibold capitalize border transition-colors ${
                        queueFilter === filter
                          ? "bg-[var(--accent)] text-[var(--accent-contrast)] border-transparent"
                          : "border-[var(--border-hairline)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {filter.replace("_", " ")}
                    </button>
                  )
                )}
              </div>
              <button
                type="button"
                onClick={handleSimulateError}
                className="px-3 py-1.5 rounded-xl hairline-border text-[11px] font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors"
              >
                Test Error Alert
              </button>
            </div>

            {filteredPosts.length === 0 ? (
              <div className="apple-card p-8 text-center space-y-2">
                <Clock className="w-6 h-6 mx-auto text-[var(--text-tertiary)]" />
                <p className="text-xs font-semibold">No posts in this view</p>
                <p className="text-[11px] text-[var(--text-tertiary)]">
                  Queue today&apos;s posts from Overview or wait for the daily cloud cron ({config.postingTimeIST} IST).
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredPosts.map((post) => {
                  const st = STATUS_STYLES[post.status];
                  return (
                    <div key={post.id} className="apple-card p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded-lg bg-[var(--bg-subtle)]">
                            {post.platform}
                          </span>
                          <span className="text-[11px] font-mono text-[var(--text-tertiary)]">
                            {post.date}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${st.className}`}
                          >
                            {st.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          {(post.platform === "x" ||
                            post.platform === "linkedin" ||
                            post.platform === "reddit" ||
                            post.platform === "substack") && (
                            <button
                              type="button"
                              disabled={stagingKey === post.id}
                              onClick={() =>
                                handleStageInChrome(
                                  post.platform as "x" | "linkedin" | "reddit" | "substack",
                                  post.content,
                                  post.cardTitle,
                                  post.id
                                )
                              }
                              className="px-2.5 py-1 rounded-lg hairline-border bg-[var(--bg-subtle)] text-[10px] font-semibold hover:bg-[var(--bg-hover)] disabled:opacity-50"
                            >
                              {stagingKey === post.id ? "Opening…" : "Stage"}
                            </button>
                          )}
                          {(post.status === "failed" ||
                            post.status === "dead_letter") && (
                            <button
                              type="button"
                              onClick={() => handleRetryPost(post.id)}
                              className="px-2.5 py-1 rounded-lg bg-[var(--accent)] text-[var(--accent-contrast)] text-[10px] font-semibold"
                            >
                              Retry
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeletePost(post.id)}
                            aria-label="Delete post"
                            className="p-1.5 rounded-lg text-[var(--text-tertiary)] hover:text-red-500 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] whitespace-pre-wrap line-clamp-3">
                        {post.content}
                      </p>
                      {post.errorMessage && (
                        <div className="px-2.5 py-1.5 rounded-xl bg-red-500/10 text-red-700 dark:text-red-300 text-[11px] flex items-start gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span>{post.errorMessage}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: CHANNELS & VOICE */}
        {activeTab === "channels" && (
          <div className="space-y-4">
            {/* Autopilot Toggles */}
            <div className="apple-card p-4 space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Cloud Autopilot Engine
              </h2>
              {[
                {
                  key: "enabled" as const,
                  title: "Fully Automatic Posting",
                  desc: "Cloud cron publishes directly to X & LinkedIn with zero manual approval.",
                },
                {
                  key: "alwaysOnFallback" as const,
                  title: "Always-On Internet Presence",
                  desc: "Automatically posts rotating evergreen check-ins even on days you don't log.",
                },
                {
                  key: "hybridGeminiCaptions" as const,
                  title: "Hybrid Gemini Free API",
                  desc: "Keeps stats/logs deterministic, uses Gemini only to polish hooks & captions.",
                },
              ].map((row) => (
                <div
                  key={row.key}
                  className="flex items-center justify-between gap-3 py-1"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold">{row.title}</p>
                    <p className="text-[11px] text-[var(--text-tertiary)]">
                      {row.desc}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={config[row.key]}
                    onClick={() =>
                      onUpdateAutomation({ [row.key]: !config[row.key] })
                    }
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                      config[row.key] ? "bg-emerald-500" : "bg-zinc-300 dark:bg-zinc-700"
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        config[row.key] ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              ))}
              <div className="flex items-center justify-between pt-2 hairline-top">
                <span className="text-xs font-semibold">Daily Post Time (IST)</span>
                <input
                  type="time"
                  value={config.postingTimeIST}
                  onChange={(e) =>
                    onUpdateAutomation({ postingTimeIST: e.target.value })
                  }
                  className="px-3 py-1.5 rounded-xl bg-[var(--bg-subtle)] hairline-border text-xs font-mono"
                />
              </div>
            </div>

            {/* Connected Platforms */}
            <div className="apple-card p-4 space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Connected Platforms
              </h2>

              <div className="space-y-2.5">
                <div className="p-3 rounded-xl bg-[var(--bg-subtle)] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold flex items-center gap-1.5">
                      <PlayCircle className="w-4 h-4 text-red-500" />
                      YouTube Channel (Live &amp; VOD Watcher)
                    </span>
                    <input
                      type="checkbox"
                      checked={config.platforms.youtube}
                      onChange={(e) =>
                        onUpdateAutomation({
                          platforms: { ...config.platforms, youtube: e.target.checked },
                        })
                      }
                      className="w-4 h-4 accent-zinc-900"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={config.youtubeChannelHandle}
                      onChange={(e) =>
                        onUpdateAutomation({ youtubeChannelHandle: e.target.value })
                      }
                      placeholder="@yourchannel"
                      className="min-h-[38px] px-3 rounded-xl bg-[var(--bg-card)] hairline-border text-xs"
                    />
                    <input
                      type="text"
                      value={config.youtubeChannelId || ""}
                      onChange={(e) =>
                        onUpdateAutomation({ youtubeChannelId: e.target.value })
                      }
                      placeholder="Channel ID (UC...)"
                      className="min-h-[38px] px-3 rounded-xl bg-[var(--bg-card)] hairline-border text-xs font-mono"
                    />
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[var(--bg-subtle)] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold">X (Twitter)</span>
                    <input
                      type="checkbox"
                      checked={config.platforms.x}
                      onChange={(e) =>
                        onUpdateAutomation({
                          platforms: { ...config.platforms, x: e.target.checked },
                        })
                      }
                      className="w-4 h-4 accent-zinc-900"
                    />
                  </div>
                  <input
                    type="text"
                    value={config.xHandle}
                    onChange={(e) => onUpdateAutomation({ xHandle: e.target.value })}
                    placeholder="@your_x_handle"
                    className="w-full min-h-[38px] px-3 rounded-xl bg-[var(--bg-card)] hairline-border text-xs"
                  />
                </div>

                <div className="p-3 rounded-xl bg-[var(--bg-subtle)] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold">LinkedIn</span>
                    <input
                      type="checkbox"
                      checked={config.platforms.linkedin}
                      onChange={(e) =>
                        onUpdateAutomation({
                          platforms: { ...config.platforms, linkedin: e.target.checked },
                        })
                      }
                      className="w-4 h-4 accent-zinc-900"
                    />
                  </div>
                  <input
                    type="text"
                    value={config.linkedinHandle}
                    onChange={(e) =>
                      onUpdateAutomation({ linkedinHandle: e.target.value })
                    }
                    placeholder="linkedin.com/in/you"
                    className="w-full min-h-[38px] px-3 rounded-xl bg-[var(--bg-card)] hairline-border text-xs"
                  />
                </div>

                <div className="p-3 rounded-xl bg-[var(--bg-subtle)] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold">Reddit</span>
                    <input
                      type="checkbox"
                      checked={Boolean(config.platforms.reddit)}
                      onChange={(e) =>
                        onUpdateAutomation({
                          platforms: { ...config.platforms, reddit: e.target.checked },
                        })
                      }
                      className="w-4 h-4 accent-zinc-900"
                    />
                  </div>
                  <input
                    type="text"
                    value={config.redditHandle || ""}
                    onChange={(e) =>
                      onUpdateAutomation({ redditHandle: e.target.value })
                    }
                    placeholder="u/your_username or r/subreddit"
                    className="w-full min-h-[38px] px-3 rounded-xl bg-[var(--bg-card)] hairline-border text-xs"
                  />
                </div>

                <div className="p-3 rounded-xl bg-[var(--bg-subtle)] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold">Substack</span>
                    <input
                      type="checkbox"
                      checked={Boolean(config.platforms.substack)}
                      onChange={(e) =>
                        onUpdateAutomation({
                          platforms: { ...config.platforms, substack: e.target.checked },
                        })
                      }
                      className="w-4 h-4 accent-zinc-900"
                    />
                  </div>
                  <input
                    type="text"
                    value={config.substackHandle || ""}
                    onChange={(e) =>
                      onUpdateAutomation({ substackHandle: e.target.value })
                    }
                    placeholder="yourname.substack.com"
                    className="w-full min-h-[38px] px-3 rounded-xl bg-[var(--bg-card)] hairline-border text-xs"
                  />
                </div>
              </div>
              <p className="text-[11px] text-[var(--text-tertiary)]">
                Use <strong>Live Boxes</strong> (bottom-right) to sign in to X, LinkedIn, YouTube (@Daiylogs), Reddit, Substack, and your dedicated <strong>Gemini</strong> Chrome profile for image/screenshot prompts.
              </p>
            </div>

            {/* Brand-Voice Presets */}
            <div className="apple-card p-4 space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Brand-Voice Presets
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {BRAND_VOICE_PRESETS.map((preset) => {
                  const active = config.activePreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        onUpdateAutomation({ activePreset: preset.id })
                      }
                      className={`text-left p-3 rounded-2xl border transition-all space-y-1 ${
                        active
                          ? "border-[var(--accent)] bg-[var(--bg-subtle)]"
                          : "border-[var(--border-hairline)] hover:bg-[var(--bg-subtle)]/60"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold">{preset.label}</span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--bg-card)] hairline-border">
                          {preset.badge}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        {preset.tagline}
                      </p>
                      <p className="text-[10px] font-mono text-[var(--text-tertiary)]">
                        &ldquo;{preset.sampleTone}&rdquo;
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: STREAMS & ERROR ALERTS */}
        {activeTab === "streams" && (
          <div className="space-y-4">
            {/* Fast-Forward Clip Defaults */}
            <div className="apple-card p-4 space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Cloud Stream Recap Clip Settings
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    Fast-Forward Speed
                  </span>
                  <select
                    value={config.defaultClipSpeed}
                    onChange={(e) =>
                      onUpdateAutomation({
                        defaultClipSpeed: parseInt(e.target.value, 10) || 12,
                      })
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[var(--bg-subtle)] hairline-border text-xs font-semibold"
                  >
                    {[4, 8, 12, 16, 24].map((x) => (
                      <option key={x} value={x}>
                        {x}x timelapse
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    Target Clip Length
                  </span>
                  <select
                    value={config.defaultClipDurationSec}
                    onChange={(e) =>
                      onUpdateAutomation({
                        defaultClipDurationSec: parseInt(e.target.value, 10) || 45,
                      })
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[var(--bg-subtle)] hairline-border text-xs font-semibold"
                  >
                    {[30, 45, 60, 90].map((s) => (
                      <option key={s} value={s}>
                        {s} seconds
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="pt-2 hairline-top space-y-2">
                <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  Log a Stream Manually
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={newStreamTitle}
                    onChange={(e) => setNewStreamTitle(e.target.value)}
                    placeholder="Stream title (e.g. Building Rust CLI live)"
                    className="flex-1 min-h-[40px] px-3 rounded-xl bg-[var(--bg-subtle)] hairline-border text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    value={newStreamMinutes}
                    onChange={(e) => setNewStreamMinutes(e.target.value)}
                    placeholder="mins"
                    className="w-full sm:w-20 min-h-[40px] px-3 rounded-xl bg-[var(--bg-subtle)] hairline-border text-xs font-mono"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={newStreamUrl}
                    onChange={(e) => setNewStreamUrl(e.target.value)}
                    placeholder="Optional YouTube Live / VOD URL"
                    className="flex-1 min-h-[40px] px-3 rounded-xl bg-[var(--bg-subtle)] hairline-border text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleAddStream}
                    className="min-h-[40px] px-4 rounded-xl bg-[var(--accent)] text-[var(--accent-contrast)] text-xs font-semibold flex items-center gap-1.5 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Stream Sessions */}
            <div className="apple-card p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Recent Stream Sessions
                </h2>
                <button
                  type="button"
                  onClick={handleSyncYouTubeFeed}
                  disabled={isSyncingYoutube}
                  className="min-h-[30px] px-2.5 rounded-xl hairline-border bg-[var(--bg-subtle)] text-[11px] font-semibold flex items-center gap-1.5 hover:bg-[var(--bg-hover)] disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${isSyncingYoutube ? "animate-spin" : ""}`} />
                  <span>{isSyncingYoutube ? "Syncing…" : "Sync @Daiylogs"}</span>
                </button>
              </div>
              {config.streams.length === 0 ? (
                <p className="text-xs text-[var(--text-tertiary)] py-3 text-center">
                  Tap <strong>Sync @Daiylogs</strong> to pull your latest YouTube live streams now.
                </p>
              ) : (
                config.streams.map((s) => (
                  <div
                    key={s.id}
                    className="p-3 rounded-xl bg-[var(--bg-subtle)] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      {s.url ? (
                        <a
                          href={s.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-semibold truncate block hover:underline"
                        >
                          {s.title}
                        </a>
                      ) : (
                        <p className="text-xs font-semibold truncate">{s.title}</p>
                      )}
                      <p className="text-[11px] text-[var(--text-tertiary)]">
                        {s.durationMinutes > 0
                          ? `${formatMinutesToHM(s.durationMinutes)} → `
                          : ""}
                        {s.speedFactor}x ({s.clipTargetSeconds}s clip)
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {s.url && (
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyClipCommand(
                              s.url!,
                              s.speedFactor,
                              s.clipTargetSeconds
                            )
                          }
                          className="text-[10px] font-semibold px-2 py-1 rounded-lg hairline-border bg-[var(--bg-card)] hover:bg-[var(--bg-hover)]"
                        >
                          Clip Cmd
                        </button>
                      )}
                      <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-[var(--bg-card)] hairline-border">
                        {s.status}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Error Alerts Inbox */}
            <div className="apple-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5" />
                  Error Alerts Inbox
                </h2>
                {unreadAlerts.length > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllAlertsRead}
                    className="text-[11px] font-semibold text-sky-600 dark:text-sky-400"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              {config.alerts.length === 0 ? (
                <div className="py-4 text-center space-y-1">
                  <CheckCircle2 className="w-5 h-5 mx-auto text-emerald-500" />
                  <p className="text-xs text-[var(--text-tertiary)]">
                    All platforms healthy — no errors reported.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {config.alerts.map((alert) => (
                    <div
                      key={alert.id}
                      className={`p-3 rounded-xl border text-xs space-y-1 ${
                        alert.read
                          ? "bg-[var(--bg-subtle)] border-transparent opacity-75"
                          : "bg-red-500/[0.06] border-red-500/25"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold flex items-center gap-1.5">
                          <span className="uppercase text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-card)] hairline-border">
                            {alert.platform}
                          </span>
                          {alert.title}
                        </span>
                        <span className="text-[10px] text-[var(--text-tertiary)] font-mono">
                          {new Date(alert.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        {alert.message}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Floating Bottom-Right Live Chrome Profile Boxes */}
      <LiveProfileBoxes onNeedsHuman={handleProfileNeedsHuman} />
    </div>
  );
};
