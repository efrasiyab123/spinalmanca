"use client";

import type { PublicHistoryItem } from "@/lib/types";
import { SCORE_LABELS } from "@/lib/config/scoring";

export function LessonHistoryPanel({ items }: { items: PublicHistoryItem[] }) {
  if (items.length === 0) {
    return (
      <p className="text-gray-400 text-sm text-center py-8">
        Henüz tur kaydı yok — öğrenci cevapladıkça burada görünür
      </p>
    );
  }

  return (
    <div className="overflow-y-auto max-h-[320px] space-y-1.5">
      {items.map((item) => {
        const badge = SCORE_LABELS[item.result];
        return (
          <div
            key={item.id}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 rounded-xl bg-gray-50 dark:bg-gray-800/60 text-sm"
          >
            <span className="text-gray-400 text-xs shrink-0 w-14">
              {new Date(item.timestamp).toLocaleTimeString("tr-TR", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
            <span className="font-bold text-violet-700 dark:text-violet-300 min-w-[80px]">
              {item.studentName}
            </span>
            <span className="font-semibold flex-1 min-w-[100px]">{item.german}</span>
            {item.translation && (
              <span className="text-gray-500 text-xs hidden sm:inline">{item.translation}</span>
            )}
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-bold text-white shrink-0 ${badge.color}`}
            >
              {badge.emoji} {badge.label}
              {item.scoreDelta !== 0 && (
                <span className="ml-1 opacity-90">
                  ({item.scoreDelta > 0 ? "+" : ""}
                  {item.scoreDelta})
                </span>
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}
