"use client";

import { useState, useEffect } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useRoom } from "@/lib/use-socket";
import { setAdminSessionToken, getRoomAdminToken, setRoomAdminToken } from "@/lib/auth/client-session";
import { CopyButton, ConnectionStatus } from "@/components/Shared";
import type { Word } from "@/lib/types";
import { AdminMainContent } from "@/components/admin/AdminMainContent";
import { useWakeLock } from "@/hooks/use-wake-lock";

export default function AdminPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const roomId = params.roomId as string;
  const tokenFromUrl = searchParams.get("token");
  const [adminToken, setAdminToken] = useState(tokenFromUrl ?? "");
  const [tokenReady, setTokenReady] = useState(!!tokenFromUrl);

  useWakeLock(tokenReady);

  useEffect(() => {
    const saved = getRoomAdminToken(roomId);
    const token = tokenFromUrl || saved || "";
    if (tokenFromUrl) setRoomAdminToken(roomId, tokenFromUrl);
    setAdminToken(token);
    setTokenReady(true);
    if (token && !tokenFromUrl) {
      window.history.replaceState(
        null,
        "",
        `/admin/${roomId}?token=${encodeURIComponent(token)}`
      );
    }
  }, [roomId, tokenFromUrl]);

  const { state, error, connected, socket } = useRoom(
    tokenReady ? roomId : null,
    "admin",
    adminToken || undefined
  );

  useEffect(() => {
    fetch("/api/auth/session", { credentials: "include" })
      .then((r) => r.json())
      .then((data) => {
        if (data.ok && data.sessionToken) setAdminSessionToken(data.sessionToken);
      });
  }, []);

  const [wordGerman, setWordGerman] = useState("");
  const [wordTranslation, setWordTranslation] = useState("");
  const [addingTo, setAddingTo] = useState<"student" | "teacher">("student");
  const [editId, setEditId] = useState<string | null>(null);
  const [roomName, setRoomName] = useState("");

  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <p className="text-red-500 text-xl">❌ {error}</p>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-violet-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  const currentWord = [...state.studentWords, ...state.teacherWords].find(
    (w) => w.id === state.currentWordId
  );
  const selectedStudent = state.students.find((s) => s.id === state.selectedStudentId);
  const requestStudent = state.spinRequest
    ? state.students.find((s) => s.id === state.spinRequest!.studentId)
    : null;

  const poolWords = state.studentWords.filter(
    (w) => w.status !== "archived" && w.status !== "excluded_today"
  );
  const teacherPool = state.teacherWords.filter((w) => w.status !== "archived");
  const teacherCurrentWord =
    state.phase === "OGRETMEN_GOSTER" && state.spinTarget === "teacher" ? currentWord : null;
  const isTeacherSpinning = state.phase === "CARK_DONUYOR" && state.spinTarget === "teacher";
  const canTeacherSpin =
    !state.settings.paused &&
    state.phase !== "CARK_DONUYOR" &&
    (teacherPool.length > 0 || !!state.teacherManualWordId);

  const addWord = () => {
    if (!wordGerman.trim()) return;
    socket.emit("word:add", { german: wordGerman, translation: wordTranslation, pool: addingTo }, () => {
      setWordGerman("");
      setWordTranslation("");
    });
  };

  const saveEdit = () => {
    if (!editId) return;
    socket.emit("word:update", { id: editId, german: wordGerman, translation: wordTranslation });
    setEditId(null);
    setWordGerman("");
    setWordTranslation("");
  };

  const startEdit = (w: Word) => {
    setEditId(w.id);
    setWordGerman(w.german);
    setWordTranslation(w.translation);
    setAddingTo(w.pool);
  };

  const bulkImport = (entries: { german: string; translation: string }[], pool: "student" | "teacher") => {
    socket.emit("word:import", { entries, pool });
  };

  return (
    <div className="h-screen flex flex-col bg-gray-100 dark:bg-gray-950 overflow-hidden">
      <header className="bg-gradient-to-r from-violet-700 to-purple-700 text-white px-5 py-3 shrink-0 shadow-lg">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-lg font-black truncate">🎡 {state.name}</h1>
            <p className="text-violet-200 text-xs flex items-center gap-2 flex-wrap">
              <span>
                Kod: <span className="font-mono font-bold text-white">{state.code}</span>
              </span>
              <CopyButton text={state.code} label="Kod" variant="header" />
              <CopyButton text={roomId} label="Oda ID" variant="header" />
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <ConnectionStatus connected={connected} />
            <button
              onClick={() => socket.emit(state.settings.paused ? "room:resume" : "room:pause")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold ${state.settings.paused ? "bg-emerald-500" : "bg-amber-500"}`}
            >
              {state.settings.paused ? "▶ Devam" : "⏸ Durdur"}
            </button>
          </div>
        </div>
      </header>

      {state.pendingStudents && state.pendingStudents.length > 0 && (
        <div className="bg-amber-500 text-white px-5 py-3 shrink-0">
          <p className="text-sm font-bold mb-2">⏳ Onay bekleyen ({state.pendingStudents.length})</p>
          <div className="flex flex-wrap gap-2">
            {state.pendingStudents.map((p) => (
              <div key={p.id} className="flex items-center gap-2 bg-white/20 rounded-lg px-3 py-1.5 text-sm">
                <span>{p.firstName} {p.lastName}</span>
                <button onClick={() => socket.emit("student:approve", p.id)} className="px-2 py-0.5 bg-emerald-600 rounded text-xs font-bold">✓ Al</button>
                <button onClick={() => socket.emit("student:reject", p.id)} className="px-2 py-0.5 bg-red-600 rounded text-xs font-bold">✕</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {state.phase === "SIRA_SENDE" && selectedStudent && (
        <div className="bg-sky-500 text-white px-5 py-2 text-sm font-medium shrink-0 text-center">
          📢 {selectedStudent.firstName} {selectedStudent.lastName} — Hazır mısın?
        </div>
      )}

      <div className="flex-1 min-h-0 p-4 overflow-y-auto">
        <AdminMainContent
          state={state}
          socket={socket}
          currentWord={currentWord}
          selectedStudent={selectedStudent}
          requestStudent={requestStudent}
          poolWords={poolWords}
          teacherPool={teacherPool}
          teacherCurrentWord={teacherCurrentWord}
          isTeacherSpinning={isTeacherSpinning}
          canTeacherSpin={canTeacherSpin}
          wordGerman={wordGerman}
          setWordGerman={setWordGerman}
          wordTranslation={wordTranslation}
          setWordTranslation={setWordTranslation}
          addingTo={addingTo}
          setAddingTo={setAddingTo}
          editId={editId}
          addWord={addWord}
          saveEdit={saveEdit}
          startEdit={startEdit}
          bulkImport={bulkImport}
        />
      </div>

      <footer className="bg-white dark:bg-gray-900 border-t px-5 py-2 shrink-0 flex items-center justify-between gap-4 text-xs overflow-x-auto">
        <div className="flex items-center gap-4 shrink-0">
          <input
            value={roomName || state.name}
            onChange={(e) => setRoomName(e.target.value)}
            className="px-2 py-1 rounded border w-32 dark:bg-gray-800"
            placeholder="Oda adı"
          />
          <button onClick={() => socket.emit("room:rename", roomName || state.name)} className="px-2 py-1 bg-violet-600 text-white rounded">
            Kaydet
          </button>
          <label className="flex items-center gap-1">
            <input type="checkbox" checked={state.settings.locked} onChange={(e) => socket.emit("room:settings", { locked: e.target.checked })} />
            Kilit
          </label>
          <label className="flex items-center gap-1">
            <input
              type="checkbox"
              checked={state.settings.studentButtonsLocked}
              onChange={(e) => socket.emit("room:settings", { studentButtonsLocked: e.target.checked })}
            />
            Buton kilidi
          </label>
          <span className="text-gray-500">
            Süre:
            <input
              type="number"
              min={10}
              max={120}
              value={state.settings.answerTimeSeconds}
              onChange={(e) => socket.emit("room:settings", { answerTimeSeconds: parseInt(e.target.value) || 30 })}
              className="w-12 ml-1 px-1 py-0.5 rounded border dark:bg-gray-800"
            />
            sn
          </span>
        </div>
        <div className="flex gap-2 shrink-0">
          <CopyButton text={`${baseUrl}/student/${roomId}`} label="Öğrenci" />
          <CopyButton text={`${baseUrl}/display/${roomId}`} label="Yayın" />
        </div>
      </footer>
    </div>
  );
}
