"use client";

import React, { useState, useEffect } from "react";
import QRCode from "qrcode";
import { X, Cloud, QrCode, Copy, Check, Download, Upload, Key } from "lucide-react";
import { StudyState } from "@/types/tracker";
import { exportStateToFile, saveStateLocally } from "@/lib/storage";

interface SyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  state: StudyState;
  onUpdateState: (newState: StudyState) => void;
  onPushCloud: () => Promise<void>;
  onPullCloud: (code: string) => Promise<boolean>;
  isSyncing: boolean;
}

export const SyncModal: React.FC<SyncModalProps> = ({
  isOpen,
  onClose,
  state,
  onUpdateState,
  onPushCloud,
  onPullCloud,
  isSyncing
}) => {
  const [inputCode, setInputCode] = useState(state.syncCode || "");
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [statusMsg, setStatusMsg] = useState<string>("");

  useEffect(() => {
    if (typeof window !== "undefined" && state.syncCode) {
      const shareUrl = `${window.location.origin}?sync=${encodeURIComponent(state.syncCode)}`;
      QRCode.toDataURL(shareUrl, {
        width: 180,
        margin: 1,
        color: { dark: "#09090b", light: "#ffffff" }
      })
        .then((url) => setQrDataUrl(url))
        .catch((err) => console.error("QR Code error:", err));
    }
  }, [state.syncCode, isOpen]);

  if (!isOpen) return null;

  const copySyncCode = () => {
    if (state.syncCode) {
      navigator.clipboard.writeText(state.syncCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const copyShareLink = () => {
    if (typeof window !== "undefined" && state.syncCode) {
      const shareUrl = `${window.location.origin}?sync=${encodeURIComponent(state.syncCode)}`;
      navigator.clipboard.writeText(shareUrl);
      setStatusMsg("✓ Direct pairing link copied to clipboard!");
      setTimeout(() => setStatusMsg(""), 3000);
    }
  };

  const handleConnectCode = async () => {
    if (!inputCode.trim()) return;
    setStatusMsg("Connecting...");
    const success = await onPullCloud(inputCode.trim().toUpperCase());
    if (success) {
      setStatusMsg("✓ Successfully connected and synced!");
      setTimeout(() => setStatusMsg(""), 3000);
    } else {
      setStatusMsg("⚠️ No saved data found for this code yet.");
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (parsed && typeof parsed === "object") {
          onUpdateState(parsed);
          saveStateLocally(parsed);
          setStatusMsg("✓ Backup restored successfully!");
          setTimeout(() => setStatusMsg(""), 3000);
        }
      } catch {
        setStatusMsg("Error parsing JSON backup file.");
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
      <div className="clean-card rounded-xl w-full max-w-md p-5 shadow-2xl relative max-h-[90vh] overflow-y-auto space-y-4">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1 rounded-md text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
        >
          <X className="w-4 h-4" />
        </button>

        <div>
          <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
            Cross-Device Sync
          </h3>
          <p className="text-xs text-zinc-500 font-sans">
            Zero-database instant sync across mobile, laptop & tablet.
          </p>
        </div>

        {statusMsg && (
          <div className="p-2 rounded bg-zinc-100 dark:bg-zinc-800 border clean-border text-xs text-zinc-800 dark:text-zinc-200 font-mono">
            {statusMsg}
          </div>
        )}

        {/* QR Code */}
        <div className="p-3 clean-subtle rounded-lg border clean-border flex items-center gap-4">
          {qrDataUrl ? (
            <div className="bg-white p-1 rounded border border-zinc-200 flex-shrink-0">
              <img src={qrDataUrl} alt="Pairing QR" className="w-24 h-24" />
            </div>
          ) : (
            <div className="w-24 h-24 bg-zinc-200 dark:bg-zinc-800 rounded flex items-center justify-center text-xs text-zinc-400">
              Generating...
            </div>
          )}

          <div className="flex-1 space-y-1.5 text-xs">
            <span className="font-bold text-zinc-900 dark:text-zinc-100 block">
              Scan with Phone Camera
            </span>
            <p className="text-[11px] text-zinc-500 leading-snug">
              Point your mobile camera to instantly open and pair this tracker.
            </p>
            <button
              onClick={copyShareLink}
              className="text-[11px] font-mono text-zinc-600 dark:text-zinc-300 underline block"
            >
              Copy direct pairing URL
            </button>
          </div>
        </div>

        {/* Room Code */}
        <div className="space-y-2">
          <label className="text-[11px] font-mono text-zinc-400 block">
            Your Active Sync Room Code:
          </label>
          <div className="flex items-center gap-2">
            <div className="flex-1 clean-subtle border clean-border rounded px-2.5 py-1.5 font-mono font-bold text-xs text-zinc-900 dark:text-zinc-100">
              {state.syncCode}
            </div>
            <button
              onClick={copySyncCode}
              className="px-2.5 py-1.5 clean-card border clean-border rounded text-xs font-mono text-zinc-700 dark:text-zinc-300"
            >
              {copied ? "Copied" : "Copy"}
            </button>
            <button
              onClick={onPushCloud}
              disabled={isSyncing}
              className="px-3 py-1.5 rounded bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 font-mono text-xs font-semibold disabled:opacity-50"
            >
              Push
            </button>
          </div>
        </div>

        {/* Connect Code */}
        <div className="pt-2 border-t clean-border space-y-2">
          <label className="text-[11px] font-mono text-zinc-400 block">
            Connect Another Device:
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="e.g. TRACK-1234"
              value={inputCode}
              onChange={(e) => setInputCode(e.target.value.toUpperCase())}
              className="flex-1 clean-subtle border clean-border rounded px-2.5 py-1.5 text-xs font-mono uppercase text-zinc-900 dark:text-zinc-100 focus:outline-none"
            />
            <button
              onClick={handleConnectCode}
              disabled={isSyncing || !inputCode.trim()}
              className="px-3 py-1.5 clean-card border clean-border rounded text-xs font-mono text-zinc-700 dark:text-zinc-300"
            >
              Connect
            </button>
          </div>
        </div>

        {/* Export / Import */}
        <div className="pt-2 border-t clean-border flex gap-2 font-mono text-xs">
          <button
            onClick={() => exportStateToFile(state)}
            className="flex-1 py-1.5 clean-subtle border clean-border rounded text-center text-zinc-700 dark:text-zinc-300"
          >
            Export Backup (.json)
          </button>
          <label className="flex-1 py-1.5 clean-subtle border clean-border rounded text-center text-zinc-700 dark:text-zinc-300 cursor-pointer">
            Restore Backup
            <input type="file" accept="application/json,.json" onChange={handleFileUpload} className="hidden" />
          </label>
        </div>
      </div>
    </div>
  );
};
