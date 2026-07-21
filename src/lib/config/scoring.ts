import type { ScoreConfig, ScoreResult } from "../types";

export const DEFAULT_SCORE_CONFIG: ScoreConfig = {
  correct: 10,
  partial: 5,
  pass: 0,
  wrong: -5,
};

export function getScoreDelta(
  result: ScoreResult,
  config: ScoreConfig = DEFAULT_SCORE_CONFIG
): number {
  return config[result];
}

export const SCORE_LABELS: Record<
  ScoreResult,
  { label: string; emoji: string; color: string }
> = {
  correct: { label: "Doğru", emoji: "✅", color: "bg-green-600" },
  partial: { label: "Kısmen Doğru", emoji: "🟡", color: "bg-yellow-500" },
  pass: { label: "Pas", emoji: "⏭️", color: "bg-gray-500" },
  wrong: { label: "Yanlış", emoji: "❌", color: "bg-red-600" },
};

export function getAdminScoreButtons(config: ScoreConfig = DEFAULT_SCORE_CONFIG) {
  return [
    { result: "correct" as ScoreResult, label: "Doğru", sublabel: `+${config.correct} puan`, color: "bg-emerald-600 hover:bg-emerald-700", emoji: "✅" },
    { result: "partial" as ScoreResult, label: "Kısmen Doğru", sublabel: `+${config.partial} puan`, color: "bg-yellow-500 hover:bg-yellow-600", emoji: "🟡" },
    { result: "pass" as ScoreResult, label: "Pas", sublabel: `${config.pass} puan`, color: "bg-gray-500 hover:bg-gray-600", emoji: "⏭️" },
    { result: "wrong" as ScoreResult, label: "Yanlış", sublabel: `${config.wrong} puan`, color: "bg-rose-600 hover:bg-rose-700", emoji: "❌" },
  ];
}
