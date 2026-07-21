import { nanoid } from "nanoid";
import type { Room, Word, WordStatus, WordAction, WordPool } from "../types";

export function getStudentWords(room: Room): Word[] {
  return room.words.filter((w) => w.pool === "student");
}

export function getTeacherWords(room: Room): Word[] {
  return room.words.filter((w) => w.pool === "teacher");
}

export function getTeacherPoolWords(room: Room): Word[] {
  // Öğretmen kelimeleri hep havuzda — sadece arşivlenenler çıkar
  return room.words.filter((w) => w.pool === "teacher" && w.status !== "archived");
}

export function getPoolWords(room: Room, pool: WordPool = "student"): Word[] {
  if (pool === "teacher") return getTeacherPoolWords(room);
  return room.words.filter(
    (w) =>
      w.pool === pool &&
      w.status !== "archived" &&
      w.status !== "excluded_today"
  );
}

export function getDrawnWords(room: Room, pool: WordPool = "student"): Word[] {
  return room.words.filter(
    (w) =>
      w.pool === pool &&
      ["shown", "correct", "wrong"].includes(w.status)
  );
}

export function addWord(
  room: Room,
  german: string,
  translation: string,
  pool: WordPool = "student"
): Word | null {
  const poolWords = room.words.filter((w) => w.pool === pool);
  if (poolWords.length >= 60) return null;

  const word: Word = {
    id: nanoid(8),
    german: german.trim(),
    translation: translation.trim(),
    status: "never_shown",
    lastShownAt: null,
    pool,
  };
  room.words.push(word);
  return word;
}

export function updateWord(
  room: Room,
  wordId: string,
  data: { german?: string; translation?: string }
): boolean {
  const word = room.words.find((w) => w.id === wordId);
  if (!word) return false;
  if (data.german !== undefined) word.german = data.german.trim();
  if (data.translation !== undefined) word.translation = data.translation.trim();
  return true;
}

export function deleteWord(room: Room, wordId: string): boolean {
  const idx = room.words.findIndex((w) => w.id === wordId);
  if (idx === -1) return false;
  if (room.currentWordId === wordId) room.currentWordId = null;
  if (room.manualWordId === wordId) room.manualWordId = null;
  if (room.teacherManualWordId === wordId) room.teacherManualWordId = null;
  room.words.splice(idx, 1);
  return true;
}

export function bulkImportWords(
  room: Room,
  entries: { german: string; translation: string }[],
  pool: WordPool = "student"
): number {
  let added = 0;
  for (const entry of entries) {
    if (room.words.filter((w) => w.pool === pool).length >= 60) break;
    if (!entry.german.trim()) continue;
    if (addWord(room, entry.german, entry.translation, pool)) added++;
  }
  return added;
}

export function pickWord(
  room: Room,
  pool: WordPool = "student",
  manualWordId?: string | null
): Word | null {
  const poolWords = getPoolWords(room, pool);
  if (poolWords.length === 0) return null;

  const selectedId =
    manualWordId ??
    (pool === "student" ? room.manualWordId : room.teacherManualWordId);

  if (selectedId) {
    return poolWords.find((w) => w.id === selectedId) ?? null;
  }
  if (pool === "student" && room.spinMode === "manual" && room.manualWordId) {
    return poolWords.find((w) => w.id === room.manualWordId) ?? null;
  }
  return poolWords[Math.floor(Math.random() * poolWords.length)];
}

export function markWordShown(room: Room, wordId: string): void {
  const word = room.words.find((w) => w.id === wordId);
  if (!word) return;
  // Öğretmen kelimeleri havuzda kalır — sadece son gösterim zamanı
  if (word.pool === "teacher") {
    word.lastShownAt = Date.now();
    return;
  }
  word.status = "shown";
  word.lastShownAt = Date.now();
}

export function repoolTeacherWord(room: Room, wordId: string): boolean {
  const word = room.words.find((w) => w.id === wordId && w.pool === "teacher");
  if (!word) return false;
  word.status = "never_shown";
  word.lastShownAt = null;
  return true;
}

export function applyWordAction(room: Room, wordId: string, action: WordAction): boolean {
  const word = room.words.find((w) => w.id === wordId);
  if (!word) return false;

  switch (action) {
    case "archive":
      word.status = "archived";
      break;
    case "repool":
      word.status = "never_shown";
      break;
    case "next_lesson":
      word.status = "ask_again";
      break;
    case "exclude_today":
      word.status = "excluded_today";
      break;
  }
  return true;
}

export function updateWordStatusAfterScore(
  room: Room,
  wordId: string,
  result: "correct" | "partial" | "pass" | "wrong"
): void {
  const word = room.words.find((w) => w.id === wordId);
  if (!word) return;
  if (result === "correct" || result === "partial") word.status = "correct";
  else if (result === "wrong") word.status = "wrong";
}

export const WORD_STATUS_LABELS: Record<WordStatus, string> = {
  never_shown: "Hiç çıkmadı",
  shown: "Çıktı",
  correct: "Doğru",
  wrong: "Yanlış",
  archived: "Arşiv",
  ask_again: "Tekrar sor",
  excluded_today: "Bugün yok",
};

export const WORD_STATUS_COLORS: Record<WordStatus, string> = {
  never_shown: "bg-slate-100 text-slate-600",
  shown: "bg-sky-100 text-sky-700",
  correct: "bg-emerald-100 text-emerald-700",
  wrong: "bg-rose-100 text-rose-700",
  archived: "bg-gray-200 text-gray-500",
  ask_again: "bg-amber-100 text-amber-700",
  excluded_today: "bg-orange-100 text-orange-700",
};
