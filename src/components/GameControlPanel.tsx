"use client";

import { SpinWheel } from "@/components/SpinWheel";
import { ResultBadge } from "@/components/Shared";
import { getAdminScoreButtons } from "@/lib/config/scoring";
import { getSimpleAdminGuide, getSimpleStatusText } from "@/lib/utils/admin-guide";
import type { PublicRoomState, ScoreResult } from "@/lib/types";
import type { Socket } from "socket.io-client";

export function GameControlPanel({
  state,
  socket,
  currentWord,
  selectedStudent,
  requestStudent,
}: {
  state: PublicRoomState;
  socket: Socket;
  currentWord: { german: string; translation: string } | null | undefined;
  selectedStudent: { firstName: string; lastName: string } | null | undefined;
  requestStudent: { firstName: string; lastName: string } | null | undefined;
}) {
  const guide = getSimpleAdminGuide(state);
  const statusText = getSimpleStatusText(state.phase, state.timerExpired);
  const scoreButtons = getAdminScoreButtons(state.scoreConfig);
  const canScore = state.phase === "CEVAP_BEKLENIYOR";
  const canCallNext = ["BEKLEME", "TUR_TAMAMLANDI"].includes(state.phase);
  const hasQueue = state.queue.length > 0 || state.students.some((s) => !s.kicked && s.connected);
  const queueNames = state.queue
    .slice(0, 5)
    .map((id) => {
      const s = state.students.find((st) => st.id === id);
      return s ? `${s.firstName} ${s.lastName.charAt(0)}.` : null;
    })
    .filter(Boolean);

  return (
    <div className="space-y-4">
      {/* Basit adım rehberi */}
      <div className="grid grid-cols-4 gap-2">
        {guide.map((g) => (
          <div
            key={g.step}
            className={`rounded-xl px-3 py-2 text-center border-2 transition-all ${
              g.done
                ? "bg-emerald-50 border-emerald-300 dark:bg-emerald-950/30"
                : g.step === guide.find((x) => !x.done)?.step
                  ? "bg-violet-50 border-violet-400 ring-2 ring-violet-300 dark:bg-violet-950/30"
                  : "bg-gray-50 border-gray-200 dark:bg-gray-800/50"
            }`}
          >
            <p className="text-lg font-black text-violet-600">{g.step}</p>
            <p className="text-xs font-bold leading-tight">{g.title}</p>
          </div>
        ))}
      </div>

      {/* Durum çubuğu */}
      <div className="bg-violet-600 text-white rounded-xl px-4 py-3 text-center font-semibold text-sm">
        {statusText}
      </div>

      {/* Spin talebi VEYA öğretmen manuel başlat */}
      {(state.phase === "SPIN_TALEBI" || state.phase === "SIRA_SENDE") && selectedStudent && (
        <div className="bg-amber-100 border-2 border-amber-400 rounded-xl p-4 space-y-3">
          <p className="font-bold text-amber-900 text-center sm:text-left">
            {state.phase === "SPIN_TALEBI"
              ? `✅ ${selectedStudent.firstName} ${selectedStudent.lastName} hazır!`
              : `📢 ${selectedStudent.firstName} ${selectedStudent.lastName} — sırası (hazır bekleniyor)`}
          </p>
          <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
            {state.phase === "SPIN_TALEBI" && (
              <button
                onClick={() => socket.emit("spin:approve")}
                className="px-6 py-2.5 bg-emerald-600 text-white rounded-xl font-bold hover:bg-emerald-700"
              >
                🎡 Evet, Çevir!
              </button>
            )}
            <button
              onClick={() => socket.emit("spin:force")}
              className="px-6 py-2.5 bg-violet-600 text-white rounded-xl font-bold hover:bg-violet-700"
            >
              ⚡ Manuel Başlat
            </button>
            {state.phase === "SPIN_TALEBI" && (
              <button
                onClick={() => socket.emit("spin:reject")}
                className="px-4 py-2.5 bg-gray-400 text-white rounded-xl font-bold"
              >
                Hayır
              </button>
            )}
          </div>
          <p className="text-xs text-amber-800/80 text-center sm:text-left">
            Öğrenci hazır demese bile &quot;Manuel Başlat&quot; ile çarkı çevirebilirsiniz.
          </p>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-4">
        {/* Sol: kelime + öğrenci + süre */}
        <div className="bg-gradient-to-br from-violet-50 to-purple-50 dark:from-violet-950/30 dark:to-purple-950/30 rounded-2xl p-6 text-center">
          {currentWord ? (
            <>
              <p className="text-xs text-gray-500 uppercase tracking-widest mb-1">Kelime</p>
              <p className="text-5xl font-black text-violet-700 dark:text-violet-300">
                {currentWord.german}
              </p>
              {currentWord.translation && (
                <p className="text-gray-500 mt-1 text-lg">{currentWord.translation}</p>
              )}
            </>
          ) : (
            <p className="text-gray-400 py-6 text-lg">Henüz kelime yok</p>
          )}

          {selectedStudent && (
            <p className="mt-4 pt-4 border-t border-violet-200 dark:border-violet-800 text-xl font-bold">
              👤 {selectedStudent.firstName} {selectedStudent.lastName}
            </p>
          )}

          {/* Sayaç */}
          {canScore && (
            <div className="mt-4">
              {state.timerExpired ? (
                <p className="text-3xl font-black text-amber-600 animate-pulse">
                  ⏰ Süre Doldu
                </p>
              ) : state.timerRemaining !== null ? (
                <p
                  className={`text-6xl font-black ${
                    state.timerRemaining <= 10 ? "text-red-500 animate-pulse" : "text-violet-600"
                  }`}
                >
                  {state.timerRemaining}
                </p>
              ) : null}
              <p className="text-xs text-gray-500 mt-1">saniye</p>
            </div>
          )}

          {state.lastResult && state.phase !== "CEVAP_BEKLENIYOR" && (
            <div className="mt-4">
              <ResultBadge result={state.lastResult} delta={state.lastScoreDelta} />
            </div>
          )}
        </div>

        {/* Sağ: aksiyonlar */}
        <div className="space-y-3">
          {/* Adım 1: Sıra */}
          <button
            onClick={() => socket.emit("queue:call-next")}
            disabled={!canCallNext || !hasQueue}
            className="w-full py-4 bg-sky-600 hover:bg-sky-700 disabled:opacity-40 text-white rounded-2xl font-black text-lg shadow-md transition-all active:scale-[0.98]"
          >
            1️⃣ Sıradakini Çağır
          </button>

          {queueNames.length > 0 && (
            <p className="text-xs text-center text-gray-500">
              Sıra: {queueNames.join(" → ")}
              {state.queue.length > 5 && ` (+${state.queue.length - 5})`}
            </p>
          )}

          {/* Adım 3: Puan butonları — süre dolsa da aktif */}
          {canScore && (
            <div className="space-y-2">
              <p className="text-sm font-bold text-gray-600 dark:text-gray-300 text-center">
                3️⃣ Puan Ver (siz karar verin)
              </p>
              <div className="grid grid-cols-2 gap-2">
                {scoreButtons.map((btn) => (
                  <button
                    key={btn.result}
                    onClick={() => socket.emit("score:submit", btn.result as ScoreResult)}
                    className={`py-3 px-2 ${btn.color} text-white rounded-xl font-bold transition-all active:scale-95 shadow-sm`}
                  >
                    <span className="block text-base">{btn.emoji} {btn.label}</span>
                    <span className="block text-xs opacity-90 font-semibold">{btn.sublabel}</span>
                  </button>
                ))}
              </div>

              {/* Ekstra süre */}
              <div className="flex gap-2 pt-1">
                <button
                  onClick={() => socket.emit("timer:add", 15)}
                  className="flex-1 py-2 bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 rounded-xl text-sm font-bold hover:bg-blue-200"
                >
                  +15 sn
                </button>
                <button
                  onClick={() => socket.emit("timer:add", 30)}
                  className="flex-1 py-2 bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 rounded-xl text-sm font-bold hover:bg-blue-200"
                >
                  +30 sn
                </button>
                <button
                  onClick={() => socket.emit("timer:add", 60)}
                  className="flex-1 py-2 bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 rounded-xl text-sm font-bold hover:bg-blue-200"
                >
                  +60 sn
                </button>
              </div>
            </div>
          )}

          {/* Adım 4: Yeni tur */}
          {state.phase === "TUR_TAMAMLANDI" && (
            <button
              onClick={() => socket.emit("round:next")}
              className="w-full py-4 bg-violet-600 hover:bg-violet-700 text-white rounded-2xl font-black text-lg"
            >
              4️⃣ Sonraki Tura Geç
            </button>
          )}

          {state.phase === "PUANLAMA" && (
            <p className="text-center text-sm text-gray-500 animate-pulse">
              Puan kaydedildi, tur tamamlanıyor...
            </p>
          )}

          {state.spinAnimation && state.phase === "CARK_DONUYOR" && (
            <SpinWheel
              items={state.spinAnimation.items}
              targetId={state.spinAnimation.targetId}
              spinning={true}
              label="2️⃣ Çark dönüyor..."
            />
          )}
        </div>
      </div>
    </div>
  );
}
