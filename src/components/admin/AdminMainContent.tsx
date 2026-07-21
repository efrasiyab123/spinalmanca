"use client";

import type { Socket } from "socket.io-client";
import type { PublicRoomState, WordAction, Word } from "@/lib/types";
import { Scoreboard } from "@/components/Shared";
import { BulkImportPanel } from "@/components/BulkImportPanel";
import { GameControlPanel } from "@/components/GameControlPanel";
import { LessonHistoryPanel } from "@/components/admin/LessonHistoryPanel";
import { WORD_STATUS_LABELS, WORD_STATUS_COLORS } from "@/lib/store/word-store";

function WordList({
  words,
  onSelect,
  selectedId,
  onEdit,
  onDelete,
  onRepool,
  alwaysSelectable,
  emptyLabel,
}: {
  words: Word[];
  onSelect?: (id: string) => void;
  selectedId?: string | null;
  onEdit?: (w: Word) => void;
  onDelete?: (id: string) => void;
  onRepool?: (id: string) => void;
  alwaysSelectable?: boolean;
  emptyLabel?: string;
}) {
  if (words.length === 0) {
    return <p className="text-gray-400 text-sm text-center py-6">{emptyLabel ?? "Kelime yok"}</p>;
  }
  return (
    <div className="space-y-1.5 overflow-y-auto max-h-full">
      {words.map((w) => (
        <div
          key={w.id}
          className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-sm ${
            selectedId === w.id
              ? "bg-violet-100 ring-2 ring-violet-400 dark:bg-violet-900/40"
              : "bg-gray-50 dark:bg-gray-800/60"
          }`}
        >
          <div className="min-w-0 flex-1">
            <span className="font-semibold truncate block">{w.german}</span>
            {w.translation && <span className="text-gray-500 text-xs">{w.translation}</span>}
            <span className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] ${WORD_STATUS_COLORS[w.status]}`}>
              {WORD_STATUS_LABELS[w.status]}
            </span>
          </div>
          <div className="flex gap-1 shrink-0">
            {onSelect && (alwaysSelectable || (w.status !== "archived" && w.status !== "excluded_today")) && (
              <button onClick={() => onSelect(w.id)} className="px-2 py-1 text-xs bg-violet-600 text-white rounded-md">Seç</button>
            )}
            {onRepool && w.lastShownAt && (
              <button onClick={() => onRepool(w.id)} className="px-2 py-1 text-xs bg-emerald-100 text-emerald-700 rounded-md">↩</button>
            )}
            {onEdit && <button onClick={() => onEdit(w)} className="px-2 py-1 text-xs bg-blue-100 rounded-md">✏️</button>}
            {onDelete && <button onClick={() => onDelete(w.id)} className="px-2 py-1 text-xs bg-red-100 rounded-md">🗑</button>}
          </div>
        </div>
      ))}
    </div>
  );
}

function Panel({
  title,
  icon,
  children,
  className = "",
  accent = "violet",
}: {
  title: string;
  icon: string;
  children: React.ReactNode;
  className?: string;
  accent?: "violet" | "amber" | "sky" | "emerald";
}) {
  const accents = {
    violet: "border-violet-200 dark:border-violet-800/50",
    amber: "border-amber-200 dark:border-amber-800/50",
    sky: "border-sky-200 dark:border-sky-800/50",
    emerald: "border-emerald-200 dark:border-emerald-800/50",
  };
  return (
    <div className={`bg-white dark:bg-gray-900 rounded-2xl border shadow-sm flex flex-col min-h-0 overflow-hidden ${accents[accent]} ${className}`}>
      <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800 shrink-0">
        <h2 className="font-bold text-sm flex items-center gap-2"><span>{icon}</span> {title}</h2>
      </div>
      <div className="p-4 flex-1 min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}

export function AdminMainContent({
  state,
  socket,
  currentWord,
  selectedStudent,
  requestStudent,
  poolWords,
  teacherPool,
  teacherCurrentWord,
  isTeacherSpinning,
  canTeacherSpin,
  wordGerman,
  setWordGerman,
  wordTranslation,
  setWordTranslation,
  addingTo,
  setAddingTo,
  editId,
  addWord,
  saveEdit,
  startEdit,
  bulkImport,
}: {
  state: PublicRoomState;
  socket: Socket;
  currentWord: Word | null | undefined;
  selectedStudent: { firstName: string; lastName: string } | null | undefined;
  requestStudent: { firstName: string; lastName: string } | null | undefined;
  poolWords: Word[];
  teacherPool: Word[];
  teacherCurrentWord: Word | null | undefined;
  isTeacherSpinning: boolean;
  canTeacherSpin: boolean;
  wordGerman: string;
  setWordGerman: (v: string) => void;
  wordTranslation: string;
  setWordTranslation: (v: string) => void;
  addingTo: "student" | "teacher";
  setAddingTo: (v: "student" | "teacher") => void;
  editId: string | null;
  addWord: () => void;
  saveEdit: () => void;
  startEdit: (w: Word) => void;
  bulkImport: (entries: { german: string; translation: string }[], pool: "student" | "teacher") => void;
}) {
  return (
    <div className="max-w-[1600px] mx-auto space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4">
          <Panel title="Sıralama" icon="🏆" accent="amber" className="!flex-none">
            <Scoreboard state={state} highlightId={state.selectedStudentId} compact />
          </Panel>
        </div>
        <div className="lg:col-span-4">
          <Panel title={`Kuyruk (${state.queue.length})`} icon="📋" accent="sky" className="!flex-none max-h-[220px]">
            {state.queue.length === 0 ? (
              <p className="text-gray-400 text-sm text-center py-4">Sıra boş</p>
            ) : (
              <div className="space-y-1 overflow-y-auto max-h-[140px]">
                {state.queue.map((id, i) => {
                  const s = state.students.find((st) => st.id === id);
                  if (!s || s.kicked) return null;
                  return (
                    <div key={id} className="flex items-center justify-between text-sm px-2 py-1.5 bg-gray-50 dark:bg-gray-800 rounded-lg">
                      <span><span className="text-amber-500 font-bold mr-2">#{i + 1}</span>{s.firstName} {s.lastName}</span>
                      {["BEKLEME", "TUR_TAMAMLANDI"].includes(state.phase) && s.connected && (
                        <button onClick={() => socket.emit("queue:call-student", id)} className="px-2 py-0.5 bg-sky-100 text-sky-700 rounded text-[10px] font-bold">Çağır</button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            <div className="mt-2 pt-2 border-t space-y-1 max-h-[72px] overflow-y-auto">
              {state.students.filter((s) => !s.kicked).map((s) => (
                <div key={s.id} className="flex items-center justify-between text-[10px] text-gray-500 px-1">
                  <span className={!s.connected ? "opacity-40" : ""}>
                    {s.firstName} {s.lastName}
                    {"ipAddress" in s && <span className="ml-1">({(s as { ipAddress: string }).ipAddress})</span>}
                  </span>
                  <button onClick={() => socket.emit("student:kick", s.id)} className="text-red-500">At</button>
                </div>
              ))}
            </div>
          </Panel>
        </div>
        <div className="lg:col-span-4">
          <Panel title="Seçilen Kelime" icon="🎯" accent="amber" className="!flex-none">
            {state.selectedWord ? (
              <div className="text-center py-2">
                <p className="text-3xl font-black text-amber-600">{state.selectedWord.german}</p>
                <p className="text-gray-500 text-sm">{state.selectedWord.translation}</p>
                <button onClick={() => socket.emit("word:select", null)} className="mt-2 px-3 py-1 text-xs bg-gray-200 dark:bg-gray-700 rounded-lg">Rastgele</button>
              </div>
            ) : (
              <p className="text-gray-400 text-sm text-center py-6">Havuzdan seçin</p>
            )}
          </Panel>
        </div>
      </div>

      <Panel title="Ders Akışı" icon="🎮" className="!flex-none">
        <GameControlPanel state={state} socket={socket} currentWord={currentWord} selectedStudent={selectedStudent} requestStudent={requestStudent} />
      </Panel>

      <Panel title="Öğretmen Çevir" icon="👨‍🏫" accent="emerald" className="!flex-none">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="space-y-2">
            {state.teacherSelectedWord && <p className="text-sm"><span className="text-emerald-600 font-bold">Seçili:</span> {state.teacherSelectedWord.german}</p>}
            {teacherCurrentWord && <p className="text-2xl font-black text-emerald-600">{teacherCurrentWord.german}</p>}
            <div className="flex gap-2">
              <button onClick={() => socket.emit("teacher:spin")} disabled={!canTeacherSpin} className="flex-1 py-2.5 bg-emerald-600 text-white rounded-xl font-bold text-sm disabled:opacity-40">
                {isTeacherSpinning ? "Dönüyor..." : "Öğretmen Çevir"}
              </button>
              {state.phase === "OGRETMEN_GOSTER" && (
                <button onClick={() => socket.emit("teacher:dismiss")} className="flex-1 py-2.5 bg-gray-600 text-white rounded-xl font-bold text-sm">Öğrencilere Dön</button>
              )}
            </div>
          </div>
          <div className="lg:col-span-2 flex flex-col max-h-[160px]">
            <div className="flex gap-1 mb-2">
              <input value={addingTo === "teacher" ? wordGerman : ""} onChange={(e) => { setAddingTo("teacher"); setWordGerman(e.target.value); }} placeholder="Almanca" className="flex-1 px-2 py-1 rounded-lg border text-xs dark:bg-gray-800" onFocus={() => setAddingTo("teacher")} />
              <input value={addingTo === "teacher" ? wordTranslation : ""} onChange={(e) => setWordTranslation(e.target.value)} placeholder="TR" className="w-14 px-2 py-1 rounded-lg border text-xs dark:bg-gray-800" />
              <button onClick={() => { setAddingTo("teacher"); addWord(); }} className="px-2 py-1 bg-emerald-600 text-white rounded-lg text-xs">+</button>
            </div>
            <WordList words={teacherPool} onSelect={(id) => socket.emit("teacher:word:select", id)} selectedId={state.teacherManualWordId} onDelete={(id) => socket.emit("word:delete", id)} onRepool={(id) => socket.emit("teacher:repool", id)} alwaysSelectable emptyLabel="Öğretmen kelimesi yok" />
          </div>
        </div>
      </Panel>

      <Panel title={`Ders Geçmişi (${state.lessonHistory?.length ?? 0})`} icon="📜" accent="sky" className="!flex-none">
        <LessonHistoryPanel items={state.lessonHistory ?? []} />
      </Panel>

      <details className="group">
        <summary className="cursor-pointer list-none flex items-center gap-2 px-4 py-3 bg-white dark:bg-gray-900 rounded-2xl border font-bold text-sm">
          <span>📚</span> Kelime Yönetimi
          <span className="text-gray-400 font-normal text-xs ml-auto">▼</span>
        </summary>
        <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Panel title={`Öğrenci Havuzu (${poolWords.length})`} icon="📚" className="min-h-[200px] max-h-[320px]">
            <div className="flex gap-1.5 mb-3">
              <input value={addingTo === "student" ? wordGerman : ""} onChange={(e) => { setAddingTo("student"); setWordGerman(e.target.value); }} placeholder="Almanca" className="flex-1 px-2 py-1.5 rounded-lg border text-xs dark:bg-gray-800" onFocus={() => setAddingTo("student")} />
              <input value={addingTo === "student" ? wordTranslation : ""} onChange={(e) => setWordTranslation(e.target.value)} placeholder="TR" className="w-16 px-2 py-1.5 rounded-lg border text-xs dark:bg-gray-800" />
              <button onClick={() => { setAddingTo("student"); editId ? saveEdit() : addWord(); }} className="px-2 py-1.5 bg-violet-600 text-white rounded-lg text-xs">+</button>
            </div>
            <WordList words={poolWords} onSelect={(id) => socket.emit("word:select", id)} selectedId={state.manualWordId} onEdit={startEdit} onDelete={(id) => socket.emit("word:delete", id)} />
          </Panel>
          <div className="space-y-4">
            <BulkImportPanel onImport={bulkImport} studentCount={state.studentWords.length} teacherCount={state.teacherWords.length} />
            {(state.securityLog?.length ?? 0) > 0 && (
              <Panel title={`Güvenlik (${state.securityLog!.length})`} icon="🛡️" accent="amber">
                <div className="max-h-32 overflow-y-auto space-y-1 text-xs">
                  {state.securityLog!.slice(0, 10).map((ev) => (
                    <div key={ev.id} className="px-2 py-1.5 bg-gray-50 dark:bg-gray-800 rounded">
                      <span className="font-bold text-amber-600">{ev.type}</span> {ev.message} <span className="text-gray-400">({ev.ipAddress})</span>
                    </div>
                  ))}
                </div>
              </Panel>
            )}
          </div>
        </div>
      </details>
    </div>
  );
}
