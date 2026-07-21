"use client";

import { useState } from "react";
import type { PublicRoomState, ScoreResult } from "@/lib/types";
import { SCORE_LABELS } from "@/lib/config/scoring";

export function Scoreboard({
  state,
  highlightId,
  compact = false,
  large = false,
}: {
  state: PublicRoomState;
  highlightId?: string | null;
  compact?: boolean;
  large?: boolean;
}) {
  const sorted = [...state.students]
    .filter((s) => !s.kicked)
    .sort((a, b) => b.score - a.score);

  if (sorted.length === 0) {
    return <p className="text-gray-500 text-center py-4">Henüz öğrenci yok</p>;
  }

  return (
    <div className={`space-y-2 ${compact ? "" : "max-h-80 overflow-y-auto"}`}>
      {sorted.map((s, i) => (
        <div
          key={s.id}
          className={`flex items-center justify-between px-4 py-2 rounded-xl transition-all ${
            highlightId === s.id
              ? "bg-indigo-500/30 ring-2 ring-indigo-400 scale-[1.02]"
              : "bg-white/5"
          } ${!s.connected ? "opacity-50" : ""}`}
        >
          <div className="flex items-center gap-3">
            <span
              className={`flex items-center justify-center font-bold rounded-full ${
                large ? "w-10 h-10 text-lg" : "w-7 h-7 text-sm"
              } ${
                i === 0
                  ? "bg-yellow-400 text-yellow-900"
                  : i === 1
                    ? "bg-gray-300 text-gray-700"
                    : i === 2
                      ? "bg-amber-600 text-white"
                      : "bg-gray-600 text-gray-200"
              }`}
            >
              {i + 1}
            </span>
            <p className={`font-semibold ${large ? "text-xl" : ""}`}>
              {s.firstName} {s.lastName}
            </p>
          </div>
          <span
            className={`font-black ${large ? "text-2xl" : "text-lg"} ${
              s.score > 0 ? "text-green-400" : s.score < 0 ? "text-red-400" : "text-gray-400"
            }`}
          >
            {s.score}
          </span>
        </div>
      ))}
    </div>
  );
}

export function ResultBadge({
  result,
  delta,
}: {
  result: ScoreResult | null;
  delta?: number;
}) {
  if (!result) return null;
  const cfg = SCORE_LABELS[result];
  return (
    <span
      className={`inline-block px-6 py-3 rounded-full text-xl font-bold text-white ${cfg.color} animate-bounce-in`}
    >
      {cfg.emoji} {cfg.label}
      {delta !== undefined && ` (${delta > 0 ? "+" : ""}${delta})`}
    </span>
  );
}

export function CopyButton({
  text,
  label,
  variant = "default",
}: {
  text: string;
  label: string;
  variant?: "default" | "header";
}) {
  const [status, setStatus] = useState<"idle" | "ok" | "fail">("idle");

  const copy = async () => {
    const value = text.trim();
    if (!value) {
      setStatus("fail");
      window.setTimeout(() => setStatus("idle"), 2000);
      return;
    }

    let ok = false;
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
        ok = true;
      }
    } catch {
      ok = false;
    }

    if (!ok) {
      try {
        const ta = document.createElement("textarea");
        ta.value = value;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.top = "0";
        ta.style.left = "0";
        ta.style.width = "1px";
        ta.style.height = "1px";
        ta.style.padding = "0";
        ta.style.border = "none";
        ta.style.outline = "none";
        ta.style.boxShadow = "none";
        ta.style.background = "transparent";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        ta.setSelectionRange(0, value.length);
        ok = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }

    setStatus(ok ? "ok" : "fail");
    window.setTimeout(() => setStatus("idle"), 2000);
  };

  const className =
    variant === "header"
      ? "inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/15 hover:bg-white/25 active:bg-white/30 text-white text-xs font-semibold touch-manipulation"
      : "flex items-center justify-between w-full gap-2 px-3 py-2 text-sm bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 active:bg-gray-300 rounded-lg transition-colors touch-manipulation";

  return (
    <button type="button" onClick={() => void copy()} className={className}>
      <span className={variant === "default" ? "truncate text-left" : ""}>{label}</span>
      <span className="shrink-0">
        {status === "ok" ? "✓" : status === "fail" ? "✗" : "📋"}
      </span>
    </button>
  );
}

export function ConnectionStatus({ connected }: { connected: boolean }) {
  return (
    <div
      className={`flex items-center gap-2 text-sm ${connected ? "text-green-500" : "text-red-500"}`}
    >
      <span
        className={`w-2 h-2 rounded-full ${connected ? "bg-green-500 animate-pulse" : "bg-red-500"}`}
      />
      {connected ? "Canlı" : "Bağlantı kesildi"}
    </div>
  );
}

export function PhaseIndicator({ phase }: { phase: string }) {
  const phases = [
    "BEKLEME",
    "SIRA_SENDE",
    "SPIN_TALEBI",
    "ADMIN_ONAYLADI",
    "CARK_DONUYOR",
    "CEVAP_BEKLENIYOR",
    "PUANLAMA",
    "TUR_TAMAMLANDI",
  ];
  const idx = phases.indexOf(phase);

  return (
    <div className="flex gap-1 flex-wrap">
      {phases.map((p, i) => (
        <div
          key={p}
          className={`px-2 py-0.5 rounded text-xs ${
            i === idx
              ? "bg-indigo-600 text-white font-bold"
              : i < idx
                ? "bg-green-100 text-green-700"
                : "bg-gray-100 text-gray-400"
          }`}
        >
          {p.replace(/_/g, " ")}
        </div>
      ))}
    </div>
  );
}
