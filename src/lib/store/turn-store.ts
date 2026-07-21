import { nanoid } from "nanoid";
import type { Room, ScoreResult, TurnPhase, SpinTarget, Student } from "../types";
import { getScoreDelta } from "../config/scoring";
import {
  getPoolWords,
  getTeacherPoolWords,
  pickWord,
  markWordShown,
  updateWordStatusAfterScore,
} from "./word-store";
import { callNextInQueue, removeFromQueue, addToQueue, refillQueueIfEmpty } from "./room-store";

export function canStudentRespond(room: Room, studentId: string): string | null {
  if (room.settings.paused) return "Oyun durduruldu";
  if (room.settings.studentButtonsLocked) return "Butonlar kilitli";
  if (room.phase !== "SIRA_SENDE") return "Sıranız değil";
  if (room.selectedStudentId !== studentId) return "Sıra sizde değil";
  return null;
}

export function studentRespondReady(room: Room, studentId: string): boolean {
  if (canStudentRespond(room, studentId)) return false;
  if (getPoolWords(room, "student").length === 0) return false;

  room.phase = "SPIN_TALEBI";
  room.spinRequest = {
    studentId,
    requestedAt: Date.now(),
    response: "ready",
  };
  return true;
}

export function studentRespondPass(room: Room, studentId: string): boolean {
  if (canStudentRespond(room, studentId)) return false;

  room.phase = "BEKLEME";
  room.selectedStudentId = null;
  room.spinRequest = null;
  removeFromQueue(room, studentId);
  return true;
}

export function studentPassDuringAnswer(room: Room, studentId: string): boolean {
  if (room.phase !== "CEVAP_BEKLENIYOR") return false;
  if (room.selectedStudentId !== studentId) return false;
  return applyScore(room, "pass");
}

export function approveSpinRequest(room: Room): boolean {
  if (room.phase !== "SPIN_TALEBI" || !room.spinRequest) return false;
  if (room.spinRequest.response !== "ready") return false;
  room.phase = "ADMIN_ONAYLADI";
  room.spinTarget = "student";
  return true;
}

export function rejectSpinRequest(room: Room): boolean {
  if (room.phase !== "SPIN_TALEBI") return false;
  room.phase = "SIRA_SENDE";
  room.spinRequest = null;
  return true;
}

export function startSpin(
  room: Room,
  target: SpinTarget = "student",
  manualWordId?: string | null
): boolean {
  if (target === "student") {
    const eligiblePhases: TurnPhase[] = ["ADMIN_ONAYLADI", "BEKLEME"];
    if (!eligiblePhases.includes(room.phase)) return false;
  } else if (room.phase === "CARK_DONUYOR") {
    // Öğretmen: dönen çark bitmeden yeni spin yok; OGRETMEN_GOSTER'dan tekrar çevrilebilir
    return false;
  }

  const pool = target;
  const targetWord = pickWord(room, pool, manualWordId);
  if (!targetWord) return false;

  const poolWords = getPoolWords(room, pool);
  let displayItems = poolWords.map((w) => ({ id: w.id, label: w.german }));
  if (displayItems.length > 24) {
    const others = displayItems.filter((i) => i.id !== targetWord.id);
    const shuffled = others.sort(() => Math.random() - 0.5).slice(0, 23);
    displayItems = [...shuffled, { id: targetWord.id, label: targetWord.german }];
    displayItems = displayItems.sort(() => Math.random() - 0.5);
  }

  room.phase = "CARK_DONUYOR";
  room.spinTarget = target;
  room.currentWordId = targetWord.id;
  room.spinAnimation = {
    targetId: targetWord.id,
    items: displayItems,
    spinTarget: target,
  };
  room.spinRequest = null;

  markWordShown(room, targetWord.id);

  return true;
}

/** Öğretmen çevirisinden sonra güvenli öğrenci fazına dön */
function safePhaseAfterTeacher(room: Room): TurnPhase {
  const prev = room.phaseBeforeTeacher;

  if (
    !prev ||
    prev === "ADMIN_ONAYLADI" ||
    prev === "CARK_DONUYOR" ||
    prev === "OGRETMEN_GOSTER" ||
    prev === "CEVAP_BEKLENIYOR" ||
    prev === "PUANLAMA"
  ) {
    return room.selectedStudentId ? "SIRA_SENDE" : "BEKLEME";
  }

  if (prev === "SPIN_TALEBI" && !room.spinRequest) {
    return room.selectedStudentId ? "SIRA_SENDE" : "BEKLEME";
  }

  return prev;
}

export function startTeacherSpin(room: Room): boolean {
  if (room.settings.paused) return false;
  if (room.phase === "CARK_DONUYOR") return false;
  if (!room.teacherManualWordId && getTeacherPoolWords(room).length === 0) return false;

  // İlk öğretmen girişinde dönüş fazını kaydet; tekrar çeviride koru
  if (room.phase !== "OGRETMEN_GOSTER") {
    room.phaseBeforeTeacher =
      room.phase === "ADMIN_ONAYLADI" || room.phase === "CARK_DONUYOR"
        ? room.selectedStudentId
          ? "SIRA_SENDE"
          : "BEKLEME"
        : room.phase;
  }

  return startSpin(room, "teacher", room.teacherManualWordId);
}

export function finishSpin(room: Room): void {
  if (room.phase !== "CARK_DONUYOR") return;

  if (room.spinTarget === "teacher") {
    room.phase = "OGRETMEN_GOSTER";
    room.spinAnimation = null;
    return;
  }

  room.phase = "CEVAP_BEKLENIYOR";
  room.spinAnimation = null;
  room.timerEndsAt = Date.now() + room.settings.answerTimeSeconds * 1000;
  room.timerExpired = false;
}

export function dismissTeacherSpin(room: Room): boolean {
  if (room.phase !== "OGRETMEN_GOSTER") return false;

  room.phase = safePhaseAfterTeacher(room);
  room.phaseBeforeTeacher = null;
  room.currentWordId = null;
  room.spinAnimation = null;
  room.spinTarget = "student";
  room.teacherManualWordId = null;
  room.timerEndsAt = null;
  room.timerExpired = false;
  return true;
}

export function applyScore(room: Room, result: ScoreResult): boolean {
  if (room.phase !== "CEVAP_BEKLENIYOR") return false;
  if (!room.selectedStudentId || !room.currentWordId) return false;

  const student = room.students.find((s) => s.id === room.selectedStudentId);
  if (!student) return false;

  const delta = getScoreDelta(result, room.scoreConfig);
  student.score += delta;

  room.lastResult = result;
  room.lastScoreDelta = delta;
  room.phase = "PUANLAMA";
  room.timerEndsAt = null;
  room.timerExpired = false;

  updateWordStatusAfterScore(room, room.currentWordId, result);

  room.history.unshift({
    id: nanoid(8),
    wordId: room.currentWordId,
    studentId: student.id,
    result,
    scoreDelta: delta,
    timestamp: Date.now(),
    spinTarget: "student",
  });
  if (room.history.length > 200) room.history.pop();

  return true;
}

export function completeRound(room: Room): void {
  // Tur biten öğrenciyi sıranın sonuna ekle (round-robin)
  if (room.selectedStudentId) {
    addToQueue(room, room.selectedStudentId);
  }
  room.phase = "TUR_TAMAMLANDI";
}

export function resetToWaiting(room: Room): void {
  room.phase = "BEKLEME";
  room.currentWordId = null;
  room.selectedStudentId = null;
  room.spinRequest = null;
  room.lastResult = null;
  room.lastScoreDelta = 0;
  room.spinAnimation = null;
  room.timerEndsAt = null;
  room.timerExpired = false;
  room.spinTarget = "student";
}

/** Sonraki tura geç: sırayı doldur ve sıradaki öğrenciyi otomatik çağır */
export function advanceToNextRound(room: Room): Student | null {
  resetToWaiting(room);
  refillQueueIfEmpty(room);
  return callNextInQueue(room);
}

export function handleTimerExpired(room: Room): boolean {
  if (room.phase !== "CEVAP_BEKLENIYOR") return false;
  if (!room.timerEndsAt || Date.now() < room.timerEndsAt) return false;
  // Süre doldu — otomatik puan YOK, öğretmen karar verir
  room.timerEndsAt = null;
  room.timerExpired = true;
  return true;
}

export function addExtraTime(room: Room, seconds: number): boolean {
  if (room.phase !== "CEVAP_BEKLENIYOR") return false;
  const base = room.timerEndsAt && room.timerEndsAt > Date.now()
    ? room.timerEndsAt
    : Date.now();
  room.timerEndsAt = base + seconds * 1000;
  room.timerExpired = false;
  return true;
}

export function adminDirectSpin(room: Room, studentId: string, manualWordId?: string): boolean {
  if (room.settings.paused) return false;
  if (!["BEKLEME", "TUR_TAMAMLANDI", "SIRA_SENDE", "SPIN_TALEBI"].includes(room.phase)) {
    return false;
  }

  const student = room.students.find(
    (s) => s.id === studentId && !s.kicked && s.connected
  );
  if (!student) return false;

  room.selectedStudentId = studentId;
  room.phase = "ADMIN_ONAYLADI";
  room.spinRequest = null;
  room.spinTarget = "student";
  return startSpin(room, "student", manualWordId);
}

/** Öğretmen, öğrenci hazır demeden çarkı başlatır */
export function forceStartSpin(room: Room, manualWordId?: string | null): boolean {
  if (room.settings.paused) return false;
  if (!["SIRA_SENDE", "SPIN_TALEBI"].includes(room.phase)) return false;
  if (!room.selectedStudentId) return false;

  room.phase = "ADMIN_ONAYLADI";
  room.spinRequest = null;
  room.spinTarget = "student";
  return startSpin(room, "student", manualWordId);
}

// Legacy - keep for compatibility but redirect to queue flow
export function canStudentRequestSpin(): string | null {
  return "Lütfen sıranızı bekleyin";
}

export function requestSpin(): boolean {
  return false;
}
