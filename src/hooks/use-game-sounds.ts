"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import type { PublicRoomState } from "@/lib/types";
import {
  loadSoundSettings,
  saveSoundSettings,
  playGameSound,
  type SoundSettings,
  type GameSoundId,
} from "@/lib/sounds/game-sounds";

interface UseGameSoundsOptions {
  state: PublicRoomState | null;
  studentId?: string | null;
  enabled?: boolean;
}

export function useGameSounds({ state, studentId, enabled = true }: UseGameSoundsOptions) {
  const [settings, setSettings] = useState<SoundSettings>({ muted: false, volume: 0.7 });
  const prevPhase = useRef<string | null>(null);
  const prevResult = useRef<string | null>(null);
  const wasMyTurn = useRef(false);
  const lastTimerSecond = useRef<number | null>(null);

  useEffect(() => {
    setSettings(loadSoundSettings());
  }, []);

  const play = useCallback(
    (id: GameSoundId) => {
      if (!enabled || settings.muted) return;
      playGameSound(id, settings.volume);
    },
    [enabled, settings.muted, settings.volume]
  );

  useEffect(() => {
    if (!state || !enabled) return;

    const phase = state.phase;
    const isMyTurn = !!studentId && state.selectedStudentId === studentId;

    if (phase === "CARK_DONUYOR" && prevPhase.current !== "CARK_DONUYOR") {
      play("spin");
    }

    if (phase === "SIRA_SENDE" && isMyTurn && !wasMyTurn.current) {
      play("turn");
    }
    wasMyTurn.current = isMyTurn && phase === "SIRA_SENDE";

    if (phase === "PUANLAMA" && prevPhase.current !== "PUANLAMA" && state.lastResult) {
      if (state.lastResult === "correct" || state.lastResult === "partial") {
        play("correct");
      } else if (state.lastResult === "wrong") {
        play("wrong");
      }
    }

    if (
      state.timerRemaining !== null &&
      state.timerRemaining <= 5 &&
      state.timerRemaining > 0 &&
      phase === "CEVAP_BEKLENIYOR" &&
      isMyTurn &&
      lastTimerSecond.current !== state.timerRemaining
    ) {
      lastTimerSecond.current = state.timerRemaining;
      play("timer");
    }

    if (phase !== "CEVAP_BEKLENIYOR") {
      lastTimerSecond.current = null;
    }

    prevPhase.current = phase;
    prevResult.current = state.lastResult;
  }, [state, studentId, enabled, play]);

  const updateSettings = useCallback((next: Partial<SoundSettings>) => {
    setSettings((prev) => {
      const merged = { ...prev, ...next };
      saveSoundSettings(merged);
      return merged;
    });
  }, []);

  return { settings, updateSettings, play };
}
