import type { TurnPhase, PublicRoomState } from "../types";

export const PHASE_LABELS: Record<TurnPhase, string> = {
  BEKLEME: "Bekleme",
  SIRA_SENDE: "Sıra Sende",
  SPIN_TALEBI: "Hazır — Onay Bekliyor",
  ADMIN_ONAYLADI: "Onaylandı",
  CARK_DONUYOR: "Çark Dönüyor",
  CEVAP_BEKLENIYOR: "Cevap Bekleniyor",
  PUANLAMA: "Puanlama",
  TUR_TAMAMLANDI: "Tur Tamamlandı",
  OGRETMEN_GOSTER: "Sıra Öğretmende",
};

export function getStudentStatusMessage(
  state: PublicRoomState,
  studentId: string
): string {
  const isMyTurn = state.selectedStudentId === studentId;
  const myQueuePos = state.students.find((s) => s.id === studentId)?.queuePosition ?? 0;
  const timerExpired = state.timerExpired;
  const isTeacherTurn =
    state.phase === "OGRETMEN_GOSTER" ||
    (state.phase === "CARK_DONUYOR" && state.spinTarget === "teacher");

  if (isTeacherTurn) {
    return "👨‍🏫 Sıra öğretmende — öğretmen çeviriyor";
  }

  switch (state.phase) {
    case "BEKLEME":
    case "TUR_TAMAMLANDI":
      if (myQueuePos === 1) return "Sıradaki sensin! Öğretmen çağırmasını bekle.";
      if (myQueuePos > 1) {
        const ahead = state.queue.slice(0, myQueuePos - 1);
        const names = ahead
          .map((id) => {
            const s = state.students.find((st) => st.id === id);
            return s ? s.firstName : null;
          })
          .filter(Boolean);
        if (names.length > 0) {
          return `${names.join(", ")} sırasında. Sen ${myQueuePos}. sıradasın.`;
        }
        return `Sıra: ${myQueuePos}. Öğretmen seni çağıracak.`;
      }
      return "Sırada bekliyorsun...";

    case "SIRA_SENDE":
      if (isMyTurn) return "🎯 Sıra sende! Hazır mısın?";
      {
        const other = state.students.find((s) => s.id === state.selectedStudentId);
        const name = other ? `${other.firstName} ${other.lastName}` : "Bir öğrenci";
        return `Şu an sıra: ${name} — bekleniyor`;
      }

    case "SPIN_TALEBI":
      if (isMyTurn) return "Öğretmen onayı bekleniyor...";
      {
        const other = state.students.find((s) => s.id === state.selectedStudentId);
        const name = other ? `${other.firstName} ${other.lastName}` : "Öğrenci";
        return `${name} hazır — öğretmen çeviriyor`;
      }

    case "ADMIN_ONAYLADI":
    case "CARK_DONUYOR":
      return "🎡 Spin dönüyor!";

    case "CEVAP_BEKLENIYOR":
      if (isMyTurn && timerExpired) return "⏰ Süre doldu — öğretmen puan verecek";
      return isMyTurn ? "🔔 Sıra sende! Cevap ver veya pas geç" : "Cevap bekleniyor...";

    case "PUANLAMA":
      return "Puanlama yapılıyor...";

    default:
      return "";
  }
}

export function canRespondTurn(state: PublicRoomState, studentId: string): boolean {
  return (
    state.phase === "SIRA_SENDE" &&
    state.selectedStudentId === studentId &&
    !state.settings.studentButtonsLocked &&
    !state.settings.paused
  );
}

export function canPassAnswer(state: PublicRoomState, studentId: string): boolean {
  return (
    state.phase === "CEVAP_BEKLENIYOR" &&
    state.selectedStudentId === studentId &&
    !state.settings.paused
  );
}

export function getQueuePreview(state: PublicRoomState): string[] {
  return state.queue.slice(0, 3).map((id) => {
    const s = state.students.find((st) => st.id === id);
    return s ? `${s.firstName} ${s.lastName}` : "?";
  });
}
