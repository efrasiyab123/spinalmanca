"use client";

import { useParams } from "next/navigation";
import { useRoom } from "@/lib/use-socket";
import { SpinWheel } from "@/components/SpinWheel";
import { Scoreboard, ResultBadge } from "@/components/Shared";
import { CountdownTimer } from "@/components/CountdownTimer";
import { SoundControl } from "@/components/SoundControl";
import { useGameSounds } from "@/hooks/use-game-sounds";
import { useWakeLock } from "@/hooks/use-wake-lock";

export default function DisplayPage() {
  const params = useParams();
  const roomId = params.roomId as string;
  const { state, connected } = useRoom(roomId, "display");

  useWakeLock(true);
  const { settings: soundSettings, updateSettings: updateSound } = useGameSounds({
    state,
    enabled: true,
  });

  if (!state) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-900">
        <div className="animate-spin w-12 h-12 border-4 border-violet-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  const currentWord = state.currentWord;
  const selectedStudent = state.students.find((s) => s.id === state.selectedStudentId);
  const isSpinning = state.phase === "CARK_DONUYOR";
  const isTeacherTurn =
    state.phase === "OGRETMEN_GOSTER" ||
    (isSpinning && state.spinTarget === "teacher");

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-violet-950 to-purple-950 text-white overflow-hidden select-none">
      <div className="absolute top-0 left-0 right-0 px-10 py-5 flex items-center justify-between z-10">
        <div>
          <h1 className="text-2xl font-bold">{state.name}</h1>
          <p className="text-violet-300 text-sm">
            {state.poolWordCount} kelime ·{" "}
            {state.students.filter((s) => !s.kicked && s.connected).length} öğrenci
          </p>
        </div>
        <div className="flex items-center gap-4">
          <SoundControl settings={soundSettings} onChange={updateSound} compact />
          <div className="flex items-center gap-2">
          <span className={`w-3 h-3 rounded-full ${connected ? "bg-green-400 animate-pulse" : "bg-red-400"}`} />
          <span className="text-green-400 font-bold tracking-widest">CANLI</span>
          </div>
        </div>
      </div>

      <main className="min-h-screen flex items-center justify-center p-10 pt-24">
        {(state.phase === "BEKLEME" || state.phase === "TUR_TAMAMLANDI") && !isSpinning && !isTeacherTurn && (
          <div className="text-center">
            <p className="text-[10rem] leading-none mb-6">🎡</p>
            <p className="text-5xl font-black text-violet-300">{state.name}</p>
            <p className="text-2xl text-gray-400 mt-4">Ders başlamak üzere...</p>
          </div>
        )}

        {(state.phase === "SIRA_SENDE" || state.phase === "SPIN_TALEBI") && selectedStudent && (
          <div className="text-center">
            <p className="text-5xl font-bold mb-4">
              {selectedStudent.firstName} {selectedStudent.lastName}
            </p>
            <p className="text-2xl text-violet-300">
              {state.phase === "SIRA_SENDE" ? "Hazır mısın?" : "Onay bekleniyor..."}
            </p>
          </div>
        )}

        {isSpinning && state.spinAnimation && (
          <div className="flex flex-col items-center">
            {selectedStudent && state.spinTarget === "student" && (
              <p className="text-3xl font-bold mb-6 text-yellow-300">
                {selectedStudent.firstName} {selectedStudent.lastName}
              </p>
            )}
            {state.spinTarget === "teacher" && (
              <p className="text-4xl font-black mb-6 text-emerald-300">👨‍🏫 Sıra öğretmende</p>
            )}
            <SpinWheel
              items={state.spinAnimation.items}
              targetId={state.spinAnimation.targetId}
              spinning={true}
              size="large"
              label="Kelime Seçiliyor..."
            />
          </div>
        )}

        {state.phase === "OGRETMEN_GOSTER" && currentWord && (
          <div className="text-center max-w-5xl animate-fade-in">
            <p className="text-3xl font-bold text-emerald-300 mb-6">👨‍🏫 Sıra öğretmende</p>
            <p className="text-9xl font-black bg-gradient-to-r from-emerald-300 to-teal-400 bg-clip-text text-transparent mb-6">
              {currentWord.german}
            </p>
            {currentWord.translation && (
              <p className="text-4xl text-gray-300">= {currentWord.translation}</p>
            )}
          </div>
        )}

        {state.phase === "CEVAP_BEKLENIYOR" && currentWord && !isTeacherTurn && (
          <div className="text-center max-w-5xl animate-fade-in">
            <p className="text-9xl font-black bg-gradient-to-r from-yellow-300 to-orange-400 bg-clip-text text-transparent mb-8">
              {currentWord.german}
            </p>
            {selectedStudent && (
              <div className="bg-white/10 backdrop-blur rounded-3xl px-16 py-8 inline-block mb-8">
                <p className="text-violet-300 uppercase tracking-widest text-lg mb-2">Sıra</p>
                <p className="text-6xl font-black">
                  {selectedStudent.firstName} {selectedStudent.lastName}
                </p>
              </div>
            )}
            {state.timerExpired ? (
              <p className="text-5xl font-black text-amber-500 animate-pulse mb-8">⏰ Süre Doldu</p>
            ) : (
              <CountdownTimer remaining={state.timerRemaining} size="large" />
            )}
          </div>
        )}

        {(state.phase === "PUANLAMA" || state.phase === "TUR_TAMAMLANDI") && currentWord && (
          <div className="text-center animate-fade-in space-y-6">
            <p className="text-7xl font-black text-violet-300">
              {currentWord.german}
              {currentWord.translation && (
                <span className="text-3xl text-gray-400 ml-6">= {currentWord.translation}</span>
              )}
            </p>
            {selectedStudent && (
              <p className="text-4xl">
                {selectedStudent.firstName} {selectedStudent.lastName}
              </p>
            )}
            <ResultBadge result={state.lastResult} delta={state.lastScoreDelta} />
          </div>
        )}
      </main>

      {state.students.filter((s) => !s.kicked).length > 0 && (
        <div className="absolute bottom-8 right-8 w-80 bg-black/50 backdrop-blur-md rounded-2xl p-5 border border-white/10">
          <h3 className="font-bold text-violet-300 mb-4 uppercase tracking-wider text-sm">
            🏆 Skor Tablosu
          </h3>
          <Scoreboard state={state} highlightId={state.selectedStudentId} compact large />
        </div>
      )}
    </div>
  );
}
