"use client";

import type { SoundSettings } from "@/lib/sounds/game-sounds";

export function SoundControl({
  settings,
  onChange,
  compact = false,
}: {
  settings: SoundSettings;
  onChange: (next: Partial<SoundSettings>) => void;
  compact?: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-2 ${compact ? "text-xs" : "text-sm"} ${
        compact ? "bg-black/30 rounded-xl px-3 py-2" : "bg-white/10 rounded-xl px-4 py-3"
      }`}
    >
      <button
        type="button"
        onClick={() => onChange({ muted: !settings.muted })}
        className="shrink-0 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
        title={settings.muted ? "Sesi aç" : "Sesi kapat"}
      >
        {settings.muted ? "🔇" : "🔊"}
      </button>
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(settings.volume * 100)}
        disabled={settings.muted}
        onChange={(e) => onChange({ volume: parseInt(e.target.value, 10) / 100 })}
        className="w-20 sm:w-28 accent-violet-500 disabled:opacity-40"
        aria-label="Ses seviyesi"
      />
      {!compact && (
        <span className="text-white/60 whitespace-nowrap">
          {settings.muted ? "Sessiz" : `${Math.round(settings.volume * 100)}%`}
        </span>
      )}
    </div>
  );
}
