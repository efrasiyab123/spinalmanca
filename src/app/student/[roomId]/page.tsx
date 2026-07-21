"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useRoom } from "@/lib/use-socket";
import { ConnectionStatus, ResultBadge, Scoreboard } from "@/components/Shared";
import { CountdownTimer } from "@/components/CountdownTimer";
import { SpinWheel } from "@/components/SpinWheel";
import { SoundControl } from "@/components/SoundControl";
import { useGameSounds } from "@/hooks/use-game-sounds";
import { useWakeLock } from "@/hooks/use-wake-lock";
import {
  getStudentStatusMessage,
  canRespondTurn,
  canPassAnswer,
  getQueuePreview,
} from "@/lib/utils/phase-messages";

export default function StudentPage() {
  const params = useParams();
  const roomId = params.roomId as string;

  const {
    state,
    error,
    studentId,
    pendingApproval,
    kicked,
    restoring,
    connected,
    joinAsStudent,
    respondReady,
    respondPass,
    passAnswer,
  } = useRoom(roomId, "student");

  // Mobil ekran kilidini engelle (ders sırasında)
  useWakeLock(!!studentId || pendingApproval || restoring);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const { settings: soundSettings, updateSettings: updateSound } = useGameSounds({
    state,
    studentId,
    enabled: !!studentId,
  });

  if (kicked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-red-950 text-white">
        <div className="text-center p-8">
          <p className="text-6xl mb-4">🚫</p>
          <h1 className="text-2xl font-bold">Odadan atıldınız</h1>
        </div>
      </div>
    );
  }

  if (restoring) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-violet-700 via-purple-700 to-fuchsia-700">
        <div className="text-center text-white">
          <div className="animate-spin w-10 h-10 border-4 border-white border-t-transparent rounded-full mx-auto mb-4" />
          <p className="font-semibold">Oturum geri yükleniyor...</p>
        </div>
      </div>
    );
  }

  if (!studentId && !pendingApproval) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-violet-700 via-purple-700 to-fuchsia-700 p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            joinAsStudent(firstName, lastName);
          }}
          className="bg-white/95 backdrop-blur rounded-3xl p-8 shadow-2xl w-full max-w-md"
        >
          <div className="text-center mb-6">
            <p className="text-5xl mb-3">🎡</p>
            <h1 className="text-2xl font-black text-gray-900">Derse Katıl</h1>
            {state && (
              <p className="text-gray-500 text-sm mt-1">
                {state.name} · {state.code}
              </p>
            )}
          </div>
          {error && <p className="text-red-500 text-sm mb-3 text-center">{error}</p>}
          <div className="space-y-4">
            <input
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              required
              placeholder="Adınız"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 text-gray-900 focus:ring-2 focus:ring-violet-500 outline-none"
            />
            <input
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              required
              placeholder="Soyadınız"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 text-gray-900 focus:ring-2 focus:ring-violet-500 outline-none"
            />
            <button
              type="submit"
              className="w-full py-3 bg-violet-600 text-white rounded-xl font-bold text-lg hover:bg-violet-700"
            >
              Katıl
            </button>
          </div>
        </form>
      </div>
    );
  }

  if (pendingApproval && !studentId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-violet-700 via-purple-700 to-fuchsia-700 p-4">
        <div className="bg-white/95 backdrop-blur rounded-3xl p-10 shadow-2xl w-full max-w-md text-center text-gray-900">
          <p className="text-6xl mb-4 animate-pulse">⏳</p>
          <h1 className="text-2xl font-black mb-2">Onay Bekleniyor</h1>
          <p className="text-gray-600">
            Öğretmen sizi odaya alacak. Lütfen bekleyin...
          </p>
          {state && (
            <p className="text-sm text-violet-600 mt-4">{state.name}</p>
          )}
          {error && <p className="text-red-500 text-sm mt-4">{error}</p>}
        </div>
      </div>
    );
  }

  if (!state || !studentId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-950">
        <div className="animate-spin w-10 h-10 border-4 border-violet-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  const me = state.students.find((s) => s.id === studentId);
  const isMyTurn = state.selectedStudentId === studentId;
  const selectedStudent = state.students.find((s) => s.id === state.selectedStudentId);
  const currentWord = state.currentWord;
  const statusMsg = getStudentStatusMessage(state, studentId);
  const showTurnButtons = canRespondTurn(state, studentId);
  const showPassAnswer = canPassAnswer(state, studentId);
  const queuePreview = getQueuePreview(state);
  const isSpinning = state.phase === "CARK_DONUYOR";
  const isTeacherTurn =
    state.phase === "OGRETMEN_GOSTER" ||
    (isSpinning && state.spinTarget === "teacher");

  const handleReady = () => {
    setLoading(true);
    setActionError(null);
    respondReady((ok, err) => {
      setLoading(false);
      if (!ok) setActionError(err ?? "Gönderilemedi");
    });
  };

  const handlePass = () => {
    setLoading(true);
    respondPass((ok, err) => {
      setLoading(false);
      if (!ok) setActionError(err ?? "Gönderilemedi");
    });
  };

  const handlePassAnswer = () => {
    setLoading(true);
    passAnswer(() => setLoading(false));
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-950 via-violet-950 to-gray-950 text-white flex flex-col overflow-hidden">
      <header className="px-5 py-4 flex items-center justify-between border-b border-white/10 shrink-0">
        <div>
          <p className="font-bold text-lg">
            {me?.firstName} {me?.lastName}
          </p>
          <div className="flex gap-4 text-sm text-violet-300">
            <span>
              Puan:{" "}
              <strong className={`text-lg ${(me?.score ?? 0) >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                {me?.score ?? 0}
              </strong>
            </span>
            {me && me.rank > 0 && <span>Sıralama: #{me.rank}</span>}
          </div>
        </div>
        <ConnectionStatus connected={connected} />
        <SoundControl settings={soundSettings} onChange={updateSound} compact />
      </header>

      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        <main className="flex-1 flex flex-col items-center justify-center px-4 py-6 gap-5 min-h-0 overflow-y-auto">
          {queuePreview.length > 0 && state.phase === "BEKLEME" && (
            <div className="bg-white/5 rounded-2xl px-6 py-3 text-center border border-white/10">
              <p className="text-xs text-violet-400 uppercase tracking-widest mb-1">Sıradakiler</p>
              <p className="text-violet-200">{queuePreview.join(" → ")}</p>
            </div>
          )}

          <p className="text-center text-lg font-semibold text-violet-200 max-w-md leading-snug">
            {statusMsg}
          </p>

          {isTeacherTurn && (
            <div className="bg-emerald-500/20 border border-emerald-400/40 rounded-2xl px-8 py-4 text-center">
              <p className="text-2xl font-black text-emerald-300">👨‍🏫 Sıra öğretmende</p>
            </div>
          )}

          {!isTeacherTurn && !isMyTurn && selectedStudent && ["SIRA_SENDE", "SPIN_TALEBI", "CEVAP_BEKLENIYOR"].includes(state.phase) && (
            <div className="bg-white/10 rounded-2xl px-8 py-4 text-center border border-white/10">
              <p className="text-xs text-violet-400 uppercase tracking-widest mb-1">Şu an sıra</p>
              <p className="text-2xl font-black">
                {selectedStudent.firstName} {selectedStudent.lastName}
              </p>
            </div>
          )}

          {isSpinning && state.spinAnimation && (
            <div className="w-full max-w-md px-2">
              {isTeacherTurn && (
                <p className="text-center text-emerald-300 font-bold mb-3">👨‍🏫 Sıra öğretmende</p>
              )}
              <SpinWheel
                items={state.spinAnimation.items}
                targetId={state.spinAnimation.targetId}
                spinning={true}
                size="large"
                label="🎡 Kelime seçiliyor..."
              />
            </div>
          )}

          {state.phase === "OGRETMEN_GOSTER" && currentWord && (
            <div className="text-center">
              <p className="text-emerald-400 text-sm uppercase tracking-[0.3em] mb-3">Öğretmen kelimesi</p>
              <p className="text-6xl md:text-7xl font-black bg-gradient-to-r from-emerald-300 to-teal-400 bg-clip-text text-transparent">
                {currentWord.german}
              </p>
            </div>
          )}

          {currentWord && !isSpinning && !isTeacherTurn && !["BEKLEME", "SIRA_SENDE", "SPIN_TALEBI"].includes(state.phase) && (
            <div className="text-center">
              <p className="text-violet-400 text-sm uppercase tracking-[0.3em] mb-3">Kelime</p>
              <p className="text-6xl md:text-7xl font-black bg-gradient-to-r from-yellow-300 to-orange-400 bg-clip-text text-transparent">
                {currentWord.german}
              </p>
            </div>
          )}

          {state.phase === "CEVAP_BEKLENIYOR" && isMyTurn && (
            state.timerExpired ? (
              <p className="text-4xl font-black text-amber-500 animate-pulse">⏰ Süre Doldu</p>
            ) : (
              <CountdownTimer remaining={state.timerRemaining} size="large" />
            )
          )}

          {isMyTurn && state.phase === "CEVAP_BEKLENIYOR" && (
            <div className="bg-yellow-400 text-yellow-950 px-10 py-4 rounded-full font-black text-2xl animate-pulse shadow-lg shadow-yellow-400/30">
              🔔 SIRA SENDE!
            </div>
          )}

          {showTurnButtons && (
            <div className="flex flex-col sm:flex-row gap-4 w-full max-w-md">
              <button
                onClick={handleReady}
                disabled={loading}
                className="flex-1 py-5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl font-black text-xl shadow-lg shadow-emerald-500/30 active:scale-95 transition-all disabled:opacity-50"
              >
                ✅ Hazırım!
              </button>
              <button
                onClick={handlePass}
                disabled={loading}
                className="flex-1 py-5 bg-gray-600 hover:bg-gray-500 text-white rounded-2xl font-bold text-lg active:scale-95 transition-all disabled:opacity-50"
              >
                ⏭️ Pas Geç
              </button>
            </div>
          )}

          {showPassAnswer && (
            <button
              onClick={handlePassAnswer}
              disabled={loading}
              className="px-8 py-4 bg-gray-700 hover:bg-gray-600 rounded-2xl font-bold text-lg border border-white/20"
            >
              Cevaplamıyorum / Pas
            </button>
          )}

          {state.phase === "SPIN_TALEBI" && isMyTurn && (
            <div className="flex items-center gap-3 text-amber-300 animate-pulse">
              <span className="text-3xl">⏳</span>
              <span className="text-lg font-medium">Öğretmen onayı bekleniyor...</span>
            </div>
          )}

          {(state.phase === "PUANLAMA" || state.phase === "TUR_TAMAMLANDI") && (
            <div className="text-center space-y-4">
              <ResultBadge result={state.lastResult} delta={state.lastScoreDelta} />
              {currentWord?.translation && (
                <p className="text-violet-300 text-lg">
                  {currentWord.german} = {currentWord.translation}
                </p>
              )}
            </div>
          )}

          {actionError && <p className="text-rose-400 text-sm">{actionError}</p>}
          {state.settings.paused && (
            <p className="text-amber-400 font-medium">⏸ Oyun durduruldu</p>
          )}
        </main>

        {/* Skor tablosu — yayın ekranı gibi */}
        {state.students.filter((s) => !s.kicked).length > 0 && (
          <aside className="lg:w-72 shrink-0 border-t lg:border-t-0 lg:border-l border-white/10 bg-black/30 p-4 max-h-56 lg:max-h-none overflow-y-auto">
            <h3 className="font-bold text-violet-300 mb-3 uppercase tracking-wider text-xs">
              🏆 Sıralama
            </h3>
            <Scoreboard
              state={state}
              highlightId={state.selectedStudentId}
              compact
            />
          </aside>
        )}
      </div>
    </div>
  );
}
