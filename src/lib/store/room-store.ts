import { nanoid, customAlphabet } from "nanoid";
import type {
  Room,
  RoomSettings,
  ScoreConfig,
  PublicRoomState,
  PublicStudent,
  PublicHistoryItem,
  Student,
  PendingStudent,
  Word,
  ClientRole,
} from "../types";
import { DEFAULT_SCORE_CONFIG } from "../config/scoring";
import { getPoolWords, getStudentWords, getTeacherWords, getDrawnWords, getTeacherPoolWords } from "./word-store";

/** Next.js API ve Socket aynı belleği paylaşsın (dev modda ayrı module instance olabiliyor) */
const globalRooms = globalThis as typeof globalThis & {
  __spinRooms?: Map<string, Room>;
};

const rooms = globalRooms.__spinRooms ?? new Map<string, Room>();
if (!globalRooms.__spinRooms) {
  globalRooms.__spinRooms = rooms;
}

const codeAlphabet = customAlphabet("ABCDEFGHJKLMNPQRSTUVWXYZ23456789", 6);

export function createRoom(name: string): Room {
  const id = nanoid(8);
  const room: Room = {
    id,
    code: codeAlphabet(),
    name: name.trim() || "Yeni Ders",
    adminToken: nanoid(16),
    words: [],
    students: [],
    pendingStudents: [],
    queue: [],
    phase: "BEKLEME",
    spinMode: "random",
    manualWordId: null,
    teacherManualWordId: null,
    currentWordId: null,
    selectedStudentId: null,
    spinRequest: null,
    spinTarget: "student",
    lastResult: null,
    lastScoreDelta: 0,
    spinAnimation: null,
    timerEndsAt: null,
    scoreConfig: { ...DEFAULT_SCORE_CONFIG },
    settings: defaultSettings(),
    history: [],
    timerExpired: false,
    phaseBeforeTeacher: null,
    securityLog: [],
    createdAt: Date.now(),
  };
  rooms.set(id, room);
  return room;
}

function defaultSettings(): RoomSettings {
  return {
    locked: false,
    paused: false,
    studentButtonsLocked: false,
    answerTimeSeconds: 30,
  };
}

export function getRoom(id: string): Room | undefined {
  return rooms.get(id);
}

export function verifyAdmin(roomId: string, token: string): Room | null {
  const room = rooms.get(roomId);
  if (!room || room.adminToken !== token) return null;
  return room;
}

function computeQueuePositions(queue: string[]): Map<string, number> {
  const map = new Map<string, number>();
  queue.forEach((id, i) => map.set(id, i + 1));
  return map;
}

function computeRanks(students: Student[], queue: string[]): PublicStudent[] {
  const active = students.filter((s) => !s.kicked);
  const sorted = [...active].sort((a, b) => b.score - a.score);
  const rankMap = new Map<string, number>();
  sorted.forEach((s, i) => rankMap.set(s.id, i + 1));
  const queueMap = computeQueuePositions(queue);

  return students.map(({ socketId: _, ...rest }) => ({
    ...rest,
    rank: rest.kicked ? 0 : (rankMap.get(rest.id) ?? 0),
    queuePosition: queueMap.get(rest.id) ?? 0,
  }));
}

export function buildLessonHistory(room: Room): PublicHistoryItem[] {
  return room.history
    .filter((h) => h.spinTarget === "student" && h.result && h.studentId)
    .map((h) => {
      const student = room.students.find((s) => s.id === h.studentId);
      const word = room.words.find((w) => w.id === h.wordId);
      return {
        id: h.id,
        studentName: student ? `${student.firstName} ${student.lastName}` : "?",
        german: word?.german ?? "?",
        translation: word?.translation ?? "",
        result: h.result!,
        scoreDelta: h.scoreDelta,
        timestamp: h.timestamp,
      };
    });
}

function resolveCurrentWord(room: Room): { german: string; translation: string } | null {
  if (!room.currentWordId) return null;
  const w = room.words.find((word) => word.id === room.currentWordId);
  if (!w) return null;
  return { german: w.german, translation: w.translation };
}

export function exportRoomState(room: Room, role: ClientRole = "student"): PublicRoomState {
  const now = Date.now();
  const timerRemaining = room.timerEndsAt
    ? Math.max(0, Math.ceil((room.timerEndsAt - now) / 1000))
    : null;

  const selectedWord = room.manualWordId
    ? room.words.find((w) => w.id === room.manualWordId) ?? null
    : null;

  const teacherSelectedWord = room.teacherManualWordId
    ? room.words.find((w) => w.id === room.teacherManualWordId) ?? null
    : null;

  const base: PublicRoomState = {
    id: room.id,
    code: room.code,
    name: room.name,
    studentWords: getStudentWords(room),
    teacherWords: getTeacherWords(room),
    students: computeRanks(room.students, room.queue),
    queue: room.queue,
    phase: room.phase,
    spinMode: room.spinMode,
    manualWordId: room.manualWordId,
    teacherManualWordId: room.teacherManualWordId,
    currentWordId: room.currentWordId,
    selectedStudentId: room.selectedStudentId,
    spinRequest: room.spinRequest,
    spinTarget: room.spinTarget,
    lastResult: room.lastResult,
    lastScoreDelta: room.lastScoreDelta,
    spinAnimation: room.spinAnimation,
    timerEndsAt: room.timerEndsAt,
    timerRemaining,
    scoreConfig: room.scoreConfig,
    settings: room.settings,
    history: room.history,
    poolWordCount: getPoolWords(room, "student").length,
    selectedWord,
    drawnWords: getDrawnWords(room, "student"),
    timerExpired: room.timerExpired,
    teacherSelectedWord,
    teacherPoolCount: getTeacherPoolWords(room).length,
    currentWord: resolveCurrentWord(room),
    pendingStudents: [],
  };

  if (role === "admin") {
    return {
      ...base,
      lessonHistory: buildLessonHistory(room),
      securityLog: room.securityLog,
      pendingStudents: room.pendingStudents.map(({ socketId: _, ...rest }) => rest),
    };
  }

  // Öğrenci / yayın: havuz ve hassas veriler gizli
  return {
    ...base,
    studentWords: [],
    teacherWords: [],
    drawnWords: [],
    history: [],
    pendingStudents: [],
    manualWordId: null,
    teacherManualWordId: null,
    selectedWord: null,
    teacherSelectedWord: null,
    students: computeRanks(room.students, room.queue).map(
      ({ ipAddress: _, ...rest }) => rest
    ),
  };
}

/** @deprecated use exportRoomState */
export function exportPublicState(room: Room): PublicRoomState {
  return exportRoomState(room, "admin");
}

export function updateRoomName(room: Room, name: string): void {
  room.name = name.trim() || room.name;
}

export function updateRoomSettings(room: Room, settings: Partial<RoomSettings>): void {
  room.settings = { ...room.settings, ...settings };
}

export function updateScoreConfig(room: Room, config: Partial<ScoreConfig>): void {
  room.scoreConfig = { ...room.scoreConfig, ...config };
}

export function addPendingStudent(
  room: Room,
  socketId: string,
  firstName: string,
  lastName: string,
  ipAddress: string
): { pending: PendingStudent; error?: string } {
  if (room.settings.locked) {
    return { pending: null as unknown as PendingStudent, error: "Oda kilitli" };
  }

  const existingPending = room.pendingStudents.find(
    (p) =>
      p.firstName.toLowerCase() === firstName.toLowerCase() &&
      p.lastName.toLowerCase() === lastName.toLowerCase()
  );
  if (existingPending) {
    existingPending.socketId = socketId;
    existingPending.ipAddress = ipAddress;
    return { pending: existingPending };
  }

  const pending: PendingStudent = {
    id: nanoid(8),
    socketId,
    firstName: firstName.trim(),
    lastName: lastName.trim(),
    ipAddress,
    requestedAt: Date.now(),
  };
  room.pendingStudents.push(pending);
  return { pending };
}

export function approvePendingStudent(room: Room, pendingId: string): Student | null {
  const idx = room.pendingStudents.findIndex((p) => p.id === pendingId);
  if (idx === -1) return null;

  const pending = room.pendingStudents[idx];
  room.pendingStudents.splice(idx, 1);

  const student: Student = {
    id: nanoid(8),
    socketId: pending.socketId,
    firstName: pending.firstName,
    lastName: pending.lastName,
    score: 0,
    kicked: false,
    connected: true,
    ipAddress: pending.ipAddress,
  };
  room.students.push(student);
  if (!room.queue.includes(student.id)) {
    room.queue.push(student.id);
  }
  return student;
}

export function rejectPendingStudent(room: Room, pendingId: string): PendingStudent | null {
  const idx = room.pendingStudents.findIndex((p) => p.id === pendingId);
  if (idx === -1) return null;
  const [pending] = room.pendingStudents.splice(idx, 1);
  return pending;
}

export function addStudent(
  room: Room,
  socketId: string,
  firstName: string,
  lastName: string,
  ipAddress = "unknown"
): { student: Student; error?: string } {
  if (room.settings.locked) {
    return { student: null as unknown as Student, error: "Oda kilitli" };
  }

  const existing = room.students.find(
    (s) =>
      !s.kicked &&
      s.firstName.toLowerCase() === firstName.toLowerCase() &&
      s.lastName.toLowerCase() === lastName.toLowerCase()
  );

  if (existing) {
    existing.socketId = socketId;
    existing.connected = true;
    existing.ipAddress = ipAddress;
    return { student: existing };
  }

  const student: Student = {
    id: nanoid(8),
    socketId,
    firstName: firstName.trim(),
    lastName: lastName.trim(),
    score: 0,
    kicked: false,
    connected: true,
    ipAddress,
  };
  room.students.push(student);
  if (!room.queue.includes(student.id)) {
    room.queue.push(student.id);
  }
  return { student };
}

export function addToQueue(room: Room, studentId: string): boolean {
  const student = room.students.find((s) => s.id === studentId && !s.kicked && s.connected);
  if (!student) return false;
  if (!room.queue.includes(studentId)) room.queue.push(studentId);
  return true;
}

export function removeFromQueue(room: Room, studentId: string): void {
  room.queue = room.queue.filter((id) => id !== studentId);
}

export function refillQueueIfEmpty(room: Room): void {
  if (room.queue.length > 0) return;
  for (const student of room.students) {
    if (!student.kicked && student.connected && !room.queue.includes(student.id)) {
      room.queue.push(student.id);
    }
  }
}

export function callNextInQueue(room: Room): Student | null {
  refillQueueIfEmpty(room);

  const nextId = room.queue.find((id) => {
    const s = room.students.find((st) => st.id === id);
    return s && !s.kicked && s.connected;
  });
  if (!nextId) return null;

  room.queue = room.queue.filter((id) => id !== nextId);
  room.selectedStudentId = nextId;
  room.phase = "SIRA_SENDE";
  room.spinRequest = null;
  room.spinTarget = "student";
  room.lastResult = null;
  room.lastScoreDelta = 0;
  room.currentWordId = null;
  room.spinAnimation = null;
  room.timerEndsAt = null;
  room.timerExpired = false;
  return room.students.find((s) => s.id === nextId) ?? null;
}

export function callStudent(room: Room, studentId: string): boolean {
  const student = room.students.find((s) => s.id === studentId && !s.kicked && s.connected);
  if (!student) return false;
  removeFromQueue(room, studentId);
  room.selectedStudentId = studentId;
  room.phase = "SIRA_SENDE";
  room.spinRequest = null;
  room.spinTarget = "student";
  return true;
}

export function kickStudent(room: Room, studentId: string): boolean {
  const student = room.students.find((s) => s.id === studentId);
  if (!student) return false;
  student.kicked = true;
  student.connected = false;
  removeFromQueue(room, studentId);

  if (room.selectedStudentId === studentId || room.spinRequest?.studentId === studentId) {
    room.selectedStudentId = null;
    room.spinRequest = null;
    if (["SIRA_SENDE", "SPIN_TALEBI"].includes(room.phase)) {
      room.phase = "BEKLEME";
    }
  }
  return true;
}

export function disconnectStudent(room: Room, socketId: string): void {
  const student = room.students.find((s) => s.socketId === socketId);
  if (student && !student.kicked) student.connected = false;
}

export function pauseGame(room: Room): void {
  room.settings.paused = true;
}

export function resumeGame(room: Room): void {
  room.settings.paused = false;
}

export function getQueueStudentNames(room: Room): { id: string; name: string; position: number }[] {
  return room.queue
    .map((id, i) => {
      const s = room.students.find((st) => st.id === id);
      if (!s || s.kicked) return null;
      return { id, name: `${s.firstName} ${s.lastName}`, position: i + 1 };
    })
    .filter(Boolean) as { id: string; name: string; position: number }[];
}

export function findWord(room: Room, wordId: string | null): Word | null {
  if (!wordId) return null;
  return room.words.find((w) => w.id === wordId) ?? null;
}
