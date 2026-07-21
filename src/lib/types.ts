export type TurnPhase =
  | "BEKLEME"
  | "SIRA_SENDE"
  | "SPIN_TALEBI"
  | "ADMIN_ONAYLADI"
  | "CARK_DONUYOR"
  | "CEVAP_BEKLENIYOR"
  | "PUANLAMA"
  | "TUR_TAMAMLANDI"
  | "OGRETMEN_GOSTER";

export type WordStatus =
  | "never_shown"
  | "shown"
  | "correct"
  | "wrong"
  | "archived"
  | "ask_again"
  | "excluded_today";

export type WordAction =
  | "archive"
  | "repool"
  | "next_lesson"
  | "exclude_today";

export type ScoreResult = "correct" | "partial" | "pass" | "wrong";

export type WordPool = "student" | "teacher";

export type SpinTarget = "student" | "teacher";

export interface ScoreConfig {
  correct: number;
  partial: number;
  pass: number;
  wrong: number;
}

export interface Word {
  id: string;
  german: string;
  translation: string;
  status: WordStatus;
  lastShownAt: number | null;
  pool: WordPool;
}

export interface Student {
  id: string;
  socketId: string;
  firstName: string;
  lastName: string;
  score: number;
  kicked: boolean;
  connected: boolean;
  ipAddress: string;
}

export interface PendingStudent {
  id: string;
  socketId: string;
  firstName: string;
  lastName: string;
  ipAddress: string;
  requestedAt: number;
}

export type SecurityEventType = "profanity" | "kick" | "join_rejected" | "suspicious";

export interface SecurityEvent {
  id: string;
  type: SecurityEventType;
  ipAddress: string;
  message: string;
  studentName?: string;
  timestamp: number;
}

export interface SpinRequest {
  studentId: string;
  requestedAt: number;
  response: "ready" | "pass";
}

export interface RoomSettings {
  locked: boolean;
  paused: boolean;
  studentButtonsLocked: boolean;
  answerTimeSeconds: number;
}

export interface SpinAnimation {
  targetId: string;
  items: { id: string; label: string }[];
  spinTarget: SpinTarget;
}

export interface HistoryEntry {
  id: string;
  wordId: string;
  studentId: string | null;
  result: ScoreResult | null;
  scoreDelta: number;
  timestamp: number;
  spinTarget: SpinTarget;
}

export interface Room {
  id: string;
  code: string;
  name: string;
  adminToken: string;
  words: Word[];
  students: Student[];
  pendingStudents: PendingStudent[];
  queue: string[];
  phase: TurnPhase;
  spinMode: "random" | "manual";
  manualWordId: string | null;
  teacherManualWordId: string | null;
  currentWordId: string | null;
  selectedStudentId: string | null;
  spinRequest: SpinRequest | null;
  spinTarget: SpinTarget;
  lastResult: ScoreResult | null;
  lastScoreDelta: number;
  spinAnimation: SpinAnimation | null;
  timerEndsAt: number | null;
  scoreConfig: ScoreConfig;
  settings: RoomSettings;
  history: HistoryEntry[];
  timerExpired: boolean;
  phaseBeforeTeacher: TurnPhase | null;
  securityLog: SecurityEvent[];
  createdAt: number;
}

export type ClientRole = "admin" | "student" | "display";

export interface PublicStudent extends Omit<Student, "socketId" | "ipAddress"> {
  rank: number;
  queuePosition: number;
  ipAddress?: string;
}

export interface PublicPendingStudent extends Omit<PendingStudent, "socketId"> {}

export interface PublicHistoryItem {
  id: string;
  studentName: string;
  german: string;
  translation: string;
  result: ScoreResult;
  scoreDelta: number;
  timestamp: number;
}

export interface PublicRoomState {
  id: string;
  code: string;
  name: string;
  studentWords: Word[];
  teacherWords: Word[];
  students: PublicStudent[];
  pendingStudents: PublicPendingStudent[];
  queue: string[];
  phase: TurnPhase;
  spinMode: "random" | "manual";
  manualWordId: string | null;
  teacherManualWordId: string | null;
  currentWordId: string | null;
  selectedStudentId: string | null;
  spinRequest: SpinRequest | null;
  spinTarget: SpinTarget;
  lastResult: ScoreResult | null;
  lastScoreDelta: number;
  spinAnimation: SpinAnimation | null;
  timerEndsAt: number | null;
  timerRemaining: number | null;
  scoreConfig: ScoreConfig;
  settings: RoomSettings;
  history: HistoryEntry[];
  poolWordCount: number;
  selectedWord: Word | null;
  drawnWords: Word[];
  timerExpired: boolean;
  teacherSelectedWord: Word | null;
  teacherPoolCount: number;
  /** Sadece o anki kelime — öğrenci havuzunu görmez */
  currentWord: { german: string; translation: string } | null;
  lessonHistory?: PublicHistoryItem[];
  securityLog?: SecurityEvent[];
}

export interface CreateRoomPayload {
  name: string;
}

export interface CreateRoomResponse {
  roomId: string;
  code: string;
  adminToken: string;
}
