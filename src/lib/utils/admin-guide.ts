import type { PublicRoomState, TurnPhase } from "@/lib/types";

export function getSimpleAdminGuide(state: PublicRoomState) {
  const phase = state.phase;
  return [
    {
      step: 1,
      title: "Öğrenci Çağır",
      done: !["BEKLEME", "TUR_TAMAMLANDI"].includes(phase),
    },
    {
      step: 2,
      title: "Spin Çevir",
      done: ["CARK_DONUYOR", "CEVAP_BEKLENIYOR", "PUANLAMA", "TUR_TAMAMLANDI"].includes(phase),
    },
    {
      step: 3,
      title: "Puan Ver",
      done: ["PUANLAMA", "TUR_TAMAMLANDI"].includes(phase),
    },
    {
      step: 4,
      title: "Sonraki Tur",
      done: false,
    },
  ];
}

export function getSimpleStatusText(phase: TurnPhase, timerExpired: boolean): string {
  if (timerExpired && phase === "CEVAP_BEKLENIYOR") {
    return "⏰ Süre doldu — siz puan verin";
  }
  const map: Record<TurnPhase, string> = {
    BEKLEME: "Bekliyor — 1️⃣ Sıradaki öğrenciyi çağırın",
    SIRA_SENDE: "Öğrenciye soruluyor: Hazır mısın?",
    SPIN_TALEBI: "Öğrenci hazır — 🎡 Evet, Çevir! butonuna basın",
    ADMIN_ONAYLADI: "Hazırlanıyor...",
    CARK_DONUYOR: "2️⃣ Çark dönüyor...",
    CEVAP_BEKLENIYOR: "3️⃣ Öğrenci cevaplıyor — puan verin",
    PUANLAMA: "Puan verildi — 4️⃣ Sonraki tura geçin",
    TUR_TAMAMLANDI: "Tur bitti — 4️⃣ Sonraki tura geç (otomatik sıradaki çağrılır)",
    OGRETMEN_GOSTER: "👨‍🏫 Sıra öğretmende — kelime gösteriliyor",
  };
  return map[phase] ?? "";
}
