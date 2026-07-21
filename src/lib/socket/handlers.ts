import { Server as HttpServer } from "http";
import { Server, Socket } from "socket.io";
import type {
  ClientRole,
  ScoreResult,
  WordAction,
  CreateRoomPayload,
  RoomSettings,
  ScoreConfig,
} from "../types";
import {
  createRoom,
  getRoom,
  verifyAdmin,
  exportRoomState,
  addPendingStudent,
  approvePendingStudent,
  rejectPendingStudent,
  kickStudent,
  updateRoomName,
  updateRoomSettings,
  updateScoreConfig,
  pauseGame,
  resumeGame,
  callNextInQueue,
  callStudent,
  addToQueue,
} from "../store/room-store";
import {
  addWord,
  updateWord,
  deleteWord,
  bulkImportWords,
  applyWordAction,
  repoolTeacherWord,
} from "../store/word-store";
import {
  studentRespondReady,
  studentRespondPass,
  studentPassDuringAnswer,
  approveSpinRequest,
  rejectSpinRequest,
  startSpin,
  startTeacherSpin,
  dismissTeacherSpin,
  finishSpin,
  applyScore,
  completeRound,
  advanceToNextRound,
  handleTimerExpired,
  addExtraTime,
  adminDirectSpin,
  forceStartSpin,
} from "../store/turn-store";
import {
  verifyAdminSession,
  getAdminSessionFromCookie,
} from "../auth/admin-auth";
import { validateStudentName } from "../security/profanity";
import { getClientIp, logSecurityEvent } from "../security/security-log";

interface SocketMeta {
  roomId: string;
  role: ClientRole;
  studentId?: string;
  adminToken?: string;
  adminSession?: string;
}

const socketMeta = new Map<string, SocketMeta>();
const spinTimers = new Map<string, ReturnType<typeof setTimeout>>();
const timerIntervals = new Map<string, ReturnType<typeof setInterval>>();
/** Mobil ekran kilidi vb. kısa kopmalarda öğrenciyi hemen düşürme */
const disconnectGraceTimers = new Map<string, ReturnType<typeof setTimeout>>();
const DISCONNECT_GRACE_MS = 90_000;

function studentGraceKey(roomId: string, studentId: string): string {
  return `${roomId}:${studentId}`;
}

function clearDisconnectGrace(roomId: string, studentId: string) {
  const key = studentGraceKey(roomId, studentId);
  const t = disconnectGraceTimers.get(key);
  if (t) {
    clearTimeout(t);
    disconnectGraceTimers.delete(key);
  }
}

function scheduleDisconnectGrace(
  io: Server,
  roomId: string,
  studentId: string,
  oldSocketId: string
) {
  clearDisconnectGrace(roomId, studentId);
  const key = studentGraceKey(roomId, studentId);
  disconnectGraceTimers.set(
    key,
    setTimeout(() => {
      disconnectGraceTimers.delete(key);
      const room = getRoom(roomId);
      if (!room) return;
      const student = room.students.find((s) => s.id === studentId && !s.kicked);
      if (!student) return;
      // Yeni socket ile geri döndüyse dokunma
      if (student.socketId !== oldSocketId) return;
      student.connected = false;
      broadcastRoom(io, roomId);
    }, DISCONNECT_GRACE_MS)
  );
}

function clearSpinTimer(roomId: string) {
  const t = spinTimers.get(roomId);
  if (t) {
    clearTimeout(t);
    spinTimers.delete(roomId);
  }
}

function scheduleSpinFinish(io: Server, roomId: string) {
  clearSpinTimer(roomId);
  spinTimers.set(
    roomId,
    setTimeout(() => {
      const room = getRoom(roomId);
      if (room?.phase === "CARK_DONUYOR") {
        finishSpin(room);
        broadcastRoom(io, roomId);
        startTimerPoll(io, roomId);
      }
      spinTimers.delete(roomId);
    }, 5800)
  );
}

function startTimerPoll(io: Server, roomId: string) {
  if (timerIntervals.has(roomId)) return;
  const interval = setInterval(() => {
    const room = getRoom(roomId);
    if (!room) {
      clearInterval(interval);
      timerIntervals.delete(roomId);
      return;
    }
    if (room.phase === "CEVAP_BEKLENIYOR" && handleTimerExpired(room)) {
      broadcastRoom(io, roomId);
    }
    if (room.phase !== "CEVAP_BEKLENIYOR") {
      clearInterval(interval);
      timerIntervals.delete(roomId);
    } else {
      broadcastRoom(io, roomId);
    }
  }, 1000);
  timerIntervals.set(roomId, interval);
}

function broadcastRoom(io: Server, roomId: string) {
  const room = getRoom(roomId);
  if (!room) return;

  io.sockets.sockets.forEach((socket) => {
    const meta = socketMeta.get(socket.id);
    if (!meta || meta.roomId !== roomId) return;
    const role = meta.role === "admin" ? "admin" : meta.role === "display" ? "display" : "student";
    socket.emit("room:state", exportRoomState(room, role));
  });
}

function isAdminAuthenticated(socket: Socket, adminSession?: string | null): boolean {
  const cookieToken = getAdminSessionFromCookie(socket.handshake.headers.cookie);
  const token = adminSession || cookieToken;
  return verifyAdminSession(token);
}

function getAdminRoom(socket: Socket) {
  const meta = socketMeta.get(socket.id);
  if (!meta || meta.role !== "admin") return null;
  if (!isAdminAuthenticated(socket, meta.adminSession)) return null;
  return verifyAdmin(meta.roomId, meta.adminToken!);
}

export function initSocketServer(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.ALLOWED_ORIGIN ?? true,
      methods: ["GET", "POST"],
      credentials: true,
    },
    path: "/api/socket",
  });

  io.on("connection", (socket: Socket) => {
    socket.on(
      "room:create",
      (
        payload: CreateRoomPayload & { adminSession?: string },
        cb?: (data: { roomId?: string; code?: string; adminToken?: string; error?: string }) => void
      ) => {
        if (!isAdminAuthenticated(socket, payload?.adminSession)) {
          cb?.({ error: "Öğretmen girişi gerekli" });
          return;
        }
        const room = createRoom(payload?.name ?? "Yeni Ders");
        socketMeta.set(socket.id, {
          roomId: room.id,
          role: "admin",
          adminToken: room.adminToken,
          adminSession: payload?.adminSession,
        });
        socket.join(room.id);
        cb?.({ roomId: room.id, code: room.code, adminToken: room.adminToken });
        broadcastRoom(io, room.id);
      }
    );

    socket.on(
      "room:join",
      (
        data: { roomId: string; role: ClientRole; adminToken?: string; adminSession?: string },
        cb?: (ok: boolean, error?: string) => void
      ) => {
        const room = getRoom(data.roomId);
        if (!room) return cb?.(false, "Oda bulunamadı");

        if (data.role === "admin") {
          if (!isAdminAuthenticated(socket, data.adminSession)) {
            return cb?.(false, "Öğretmen girişi gerekli");
          }
          if (!data.adminToken || room.adminToken !== data.adminToken) {
            return cb?.(false, "Geçersiz admin anahtarı");
          }
        }

        socketMeta.set(socket.id, {
          roomId: data.roomId,
          role: data.role,
          adminToken: data.adminToken,
          adminSession: data.adminSession,
        });
        socket.join(data.roomId);
        cb?.(true);
        const role = data.role === "admin" ? "admin" : data.role === "display" ? "display" : "student";
        socket.emit("room:state", exportRoomState(room, role));
      }
    );

    socket.on(
      "student:join",
      (
        data: { roomId: string; firstName: string; lastName: string },
        cb?: (ok: boolean, studentId?: string, error?: string, pending?: boolean) => void
      ) => {
        const room = getRoom(data.roomId);
        if (!room) return cb?.(false, undefined, "Oda bulunamadı");

        const firstName = data.firstName.trim();
        const lastName = data.lastName.trim();
        if (!firstName || !lastName) {
          return cb?.(false, undefined, "Ad ve soyad gerekli");
        }

        const nameError = validateStudentName(firstName, lastName);
        const ip = getClientIp(socket);
        if (nameError) {
          logSecurityEvent(room, {
            type: "profanity",
            ipAddress: ip,
            message: `Uygunsuz isim denemesi: ${firstName} ${lastName}`,
            studentName: `${firstName} ${lastName}`,
          });
          broadcastRoom(io, data.roomId);
          return cb?.(false, undefined, nameError);
        }

        const existing = room.students.find(
          (s) =>
            !s.kicked &&
            s.firstName.toLowerCase() === firstName.toLowerCase() &&
            s.lastName.toLowerCase() === lastName.toLowerCase()
        );
        if (existing) {
          clearDisconnectGrace(data.roomId, existing.id);
          existing.socketId = socket.id;
          existing.connected = true;
          existing.ipAddress = ip;
          socketMeta.set(socket.id, {
            roomId: data.roomId,
            role: "student",
            studentId: existing.id,
          });
          socket.join(data.roomId);
          cb?.(true, existing.id);
          broadcastRoom(io, data.roomId);
          return;
        }

        const { pending, error } = addPendingStudent(room, socket.id, firstName, lastName, ip);
        if (error) return cb?.(false, undefined, error);

        socketMeta.set(socket.id, {
          roomId: data.roomId,
          role: "student",
        });
        socket.join(data.roomId);
        // pending iken id = pending.id (F5 sonrası rejoin için)
        cb?.(true, pending.id, undefined, true);
        broadcastRoom(io, data.roomId);
      }
    );

    socket.on(
      "student:rejoin",
      (
        data: { roomId: string; studentId?: string; pendingId?: string },
        cb?: (ok: boolean, studentId?: string, error?: string, pending?: boolean) => void
      ) => {
        const room = getRoom(data.roomId);
        if (!room) return cb?.(false, undefined, "Oda bulunamadı");
        const ip = getClientIp(socket);

        if (data.studentId) {
          const student = room.students.find((s) => s.id === data.studentId && !s.kicked);
          if (!student) return cb?.(false, undefined, "Oturum bulunamadı — tekrar katılın");
          clearDisconnectGrace(data.roomId, student.id);
          student.socketId = socket.id;
          student.connected = true;
          student.ipAddress = ip;
          socketMeta.set(socket.id, {
            roomId: data.roomId,
            role: "student",
            studentId: student.id,
          });
          socket.join(data.roomId);
          cb?.(true, student.id);
          broadcastRoom(io, data.roomId);
          return;
        }

        if (data.pendingId) {
          const pending = room.pendingStudents.find((p) => p.id === data.pendingId);
          if (!pending) return cb?.(false, undefined, "Onay bekleyen kayıt yok — tekrar katılın");
          pending.socketId = socket.id;
          pending.ipAddress = ip;
          socketMeta.set(socket.id, {
            roomId: data.roomId,
            role: "student",
          });
          socket.join(data.roomId);
          cb?.(true, pending.id, undefined, true);
          broadcastRoom(io, data.roomId);
          return;
        }

        cb?.(false, undefined, "Geçersiz oturum");
      }
    );

    socket.on("student:approve", (pendingId: string) => {
      const room = getAdminRoom(socket);
      if (!room) return;
      const student = approvePendingStudent(room, pendingId);
      if (!student) return;

      io.sockets.sockets.forEach((s) => {
        if (s.id === student.socketId) {
          socketMeta.set(s.id, {
            roomId: room.id,
            role: "student",
            studentId: student.id,
          });
          s.emit("student:approved", student.id);
        }
      });
      broadcastRoom(io, room.id);
    });

    socket.on("student:reject", (pendingId: string) => {
      const room = getAdminRoom(socket);
      if (!room) return;
      const pending = rejectPendingStudent(room, pendingId);
      if (!pending) return;

      logSecurityEvent(room, {
        type: "join_rejected",
        ipAddress: pending.ipAddress,
        message: `Katılım reddedildi: ${pending.firstName} ${pending.lastName}`,
        studentName: `${pending.firstName} ${pending.lastName}`,
      });

      io.sockets.sockets.forEach((s) => {
        if (s.id === pending.socketId) {
          s.emit("student:rejected", "Öğretmen katılımınızı onaylamadı");
          socketMeta.delete(s.id);
        }
      });
      broadcastRoom(io, room.id);
    });

    socket.on("room:rename", (name: string) => {
      const room = getAdminRoom(socket);
      if (!room) return;
      updateRoomName(room, name);
      broadcastRoom(io, room.id);
    });

    socket.on("room:settings", (settings: Partial<RoomSettings>) => {
      const room = getAdminRoom(socket);
      if (!room) return;
      updateRoomSettings(room, settings);
      broadcastRoom(io, room.id);
    });

    socket.on("room:pause", () => {
      const room = getAdminRoom(socket);
      if (!room) return;
      pauseGame(room);
      broadcastRoom(io, room.id);
    });

    socket.on("room:resume", () => {
      const room = getAdminRoom(socket);
      if (!room) return;
      resumeGame(room);
      broadcastRoom(io, room.id);
    });

    socket.on("score:config", (config: Partial<ScoreConfig>) => {
      const room = getAdminRoom(socket);
      if (!room) return;
      updateScoreConfig(room, config);
      broadcastRoom(io, room.id);
    });

    socket.on(
      "word:add",
      (
        data: { german: string; translation: string; pool?: "student" | "teacher" },
        cb?: (ok: boolean) => void
      ) => {
        const room = getAdminRoom(socket);
        if (!room) return cb?.(false);
        cb?.(!!addWord(room, data.german, data.translation, data.pool ?? "student"));
        broadcastRoom(io, room.id);
      }
    );

    socket.on(
      "word:update",
      (data: { id: string; german?: string; translation?: string }) => {
        const room = getAdminRoom(socket);
        if (!room) return;
        updateWord(room, data.id, data);
        broadcastRoom(io, room.id);
      }
    );

    socket.on("word:delete", (wordId: string) => {
      const room = getAdminRoom(socket);
      if (!room) return;
      deleteWord(room, wordId);
      broadcastRoom(io, room.id);
    });

    socket.on(
      "word:import",
      (data: { entries: { german: string; translation: string }[]; pool?: "student" | "teacher" }) => {
        const room = getAdminRoom(socket);
        if (!room) return;
        bulkImportWords(room, data.entries, data.pool ?? "student");
        broadcastRoom(io, room.id);
      }
    );

    socket.on("word:action", (wordId: string, action: WordAction) => {
      const room = getAdminRoom(socket);
      if (!room) return;
      applyWordAction(room, wordId, action);
      broadcastRoom(io, room.id);
    });

    socket.on("spin:mode", (mode: "random" | "manual") => {
      const room = getAdminRoom(socket);
      if (!room) return;
      room.spinMode = mode;
      broadcastRoom(io, room.id);
    });

    socket.on("word:select", (wordId: string | null) => {
      const room = getAdminRoom(socket);
      if (!room) return;
      room.manualWordId = wordId;
      broadcastRoom(io, room.id);
    });

    socket.on("teacher:word:select", (wordId: string | null) => {
      const room = getAdminRoom(socket);
      if (!room) return;
      room.teacherManualWordId = wordId;
      broadcastRoom(io, room.id);
    });

    socket.on("teacher:spin", () => {
      const room = getAdminRoom(socket);
      if (!room) return;
      if (startTeacherSpin(room)) {
        scheduleSpinFinish(io, room.id);
        broadcastRoom(io, room.id);
      }
    });

    socket.on("teacher:dismiss", () => {
      const room = getAdminRoom(socket);
      if (!room || !dismissTeacherSpin(room)) return;
      broadcastRoom(io, room.id);
    });

    socket.on("teacher:repool", (wordId: string) => {
      const room = getAdminRoom(socket);
      if (!room || !repoolTeacherWord(room, wordId)) return;
      broadcastRoom(io, room.id);
    });

    socket.on("queue:call-next", () => {
      const room = getAdminRoom(socket);
      if (!room || !callNextInQueue(room)) return;
      broadcastRoom(io, room.id);
    });

    socket.on("queue:call-student", (studentId: string) => {
      const room = getAdminRoom(socket);
      if (!room || !callStudent(room, studentId)) return;
      broadcastRoom(io, room.id);
    });

    socket.on("queue:add", (studentId: string) => {
      const room = getAdminRoom(socket);
      if (!room || !addToQueue(room, studentId)) return;
      broadcastRoom(io, room.id);
    });

    socket.on("turn:ready", (cb?: (ok: boolean, error?: string) => void) => {
      const meta = socketMeta.get(socket.id);
      if (!meta?.studentId) return cb?.(false, "Yetkisiz");
      const room = getRoom(meta.roomId);
      if (!room) return cb?.(false, "Oda bulunamadı");
      if (studentRespondReady(room, meta.studentId)) {
        cb?.(true);
        broadcastRoom(io, room.id);
      } else {
        cb?.(false, "Hazır yanıtı gönderilemedi");
      }
    });

    socket.on("turn:pass", (cb?: (ok: boolean, error?: string) => void) => {
      const meta = socketMeta.get(socket.id);
      if (!meta?.studentId) return cb?.(false, "Yetkisiz");
      const room = getRoom(meta.roomId);
      if (!room) return cb?.(false, "Oda bulunamadı");
      if (studentRespondPass(room, meta.studentId)) {
        cb?.(true);
        broadcastRoom(io, room.id);
      } else {
        cb?.(false, "Pas gönderilemedi");
      }
    });

    socket.on("turn:pass-answer", (cb?: (ok: boolean) => void) => {
      const meta = socketMeta.get(socket.id);
      if (!meta?.studentId) return cb?.(false);
      const room = getRoom(meta.roomId);
      if (!room) return cb?.(false);
      if (studentPassDuringAnswer(room, meta.studentId)) {
        cb?.(true);
        broadcastRoom(io, room.id);
        setTimeout(() => {
          const r = getRoom(room.id);
          if (r?.phase === "PUANLAMA") {
            completeRound(r);
            broadcastRoom(io, room.id);
          }
        }, 2500);
      } else {
        cb?.(false);
      }
    });

    socket.on("spin:approve", () => {
      const room = getAdminRoom(socket);
      if (!room || !approveSpinRequest(room)) return;
      broadcastRoom(io, room.id);
      if (startSpin(room, "student")) {
        scheduleSpinFinish(io, room.id);
        broadcastRoom(io, room.id);
      }
    });

    socket.on("spin:reject", () => {
      const room = getAdminRoom(socket);
      if (!room || !rejectSpinRequest(room)) return;
      broadcastRoom(io, room.id);
    });

    /** Öğretmen manuel: hazır beklemeden çevir */
    socket.on("spin:force", (wordId?: string) => {
      const room = getAdminRoom(socket);
      if (!room) return;
      if (forceStartSpin(room, wordId ?? room.manualWordId)) {
        scheduleSpinFinish(io, room.id);
        broadcastRoom(io, room.id);
      }
    });

    socket.on("spin:admin", (data: { studentId: string; wordId?: string }) => {
      const room = getAdminRoom(socket);
      if (!room) return;
      if (adminDirectSpin(room, data.studentId, data.wordId)) {
        scheduleSpinFinish(io, room.id);
        broadcastRoom(io, room.id);
      }
    });

    socket.on("timer:add", (seconds: number) => {
      const room = getAdminRoom(socket);
      if (!room || !addExtraTime(room, seconds)) return;
      broadcastRoom(io, room.id);
    });

    socket.on("score:submit", (result: ScoreResult) => {
      const room = getAdminRoom(socket);
      if (!room || !applyScore(room, result)) return;
      broadcastRoom(io, room.id);
      setTimeout(() => {
        const r = getRoom(room.id);
        if (r?.phase === "PUANLAMA") {
          completeRound(r);
          broadcastRoom(io, room.id);
        }
      }, 2500);
    });

    socket.on("round:next", () => {
      const room = getAdminRoom(socket);
      if (!room || room.phase !== "TUR_TAMAMLANDI") return;
      advanceToNextRound(room);
      broadcastRoom(io, room.id);
    });

    socket.on("student:kick", (studentId: string) => {
      const room = getAdminRoom(socket);
      if (!room) return;
      const student = room.students.find((s) => s.id === studentId);
      if (!student || !kickStudent(room, studentId)) return;
      clearDisconnectGrace(room.id, studentId);

      logSecurityEvent(room, {
        type: "kick",
        ipAddress: student.ipAddress,
        message: `Öğrenci atıldı: ${student.firstName} ${student.lastName}`,
        studentName: `${student.firstName} ${student.lastName}`,
      });

      io.sockets.sockets.forEach((s) => {
        const m = socketMeta.get(s.id);
        if (m?.studentId === studentId) {
          s.emit("student:kicked");
          s.disconnect(true);
        }
      });
      broadcastRoom(io, room.id);
    });

    socket.on("disconnect", () => {
      const meta = socketMeta.get(socket.id);
      if (!meta) return;

      if (meta.role === "student" && meta.studentId) {
        // Hemen düşürme — mobil ekran kilidi / kısa kopma için süre tanı
        scheduleDisconnectGrace(io, meta.roomId, meta.studentId, socket.id);
      }
      socketMeta.delete(socket.id);
    });
  });

  return io;
}
