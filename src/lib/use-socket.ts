"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { io, Socket } from "socket.io-client";
import type { PublicRoomState, ClientRole } from "@/lib/types";
import { getAdminSessionToken, setAdminSessionToken } from "@/lib/auth/client-session";

let socket: Socket | null = null;

function getSocket(): Socket {
  if (!socket) {
    socket = io({ path: "/api/socket", autoConnect: false, withCredentials: true });
  }
  return socket;
}

export function useSocket() {
  const socketRef = useRef<Socket>(getSocket());
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const s = socketRef.current;
    if (!s.connected) s.connect();
    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);
    s.on("connect", onConnect);
    s.on("disconnect", onDisconnect);
    setConnected(s.connected);
    return () => {
      s.off("connect", onConnect);
      s.off("disconnect", onDisconnect);
    };
  }, []);

  return { socket: socketRef.current, connected };
}

export function useRoom(
  roomId: string | null,
  role: ClientRole,
  adminToken?: string
) {
  const { socket, connected } = useSocket();
  const [state, setState] = useState<PublicRoomState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [studentId, setStudentId] = useState<string | null>(null);
  const [pendingApproval, setPendingApproval] = useState(false);
  const [kicked, setKicked] = useState(false);

  useEffect(() => {
    if (!roomId || !connected) return;

    let cancelled = false;

    const onState = (s: PublicRoomState) => setState(s);
    const onKicked = () => setKicked(true);
    const onApproved = (id: string) => {
      setStudentId(id);
      setPendingApproval(false);
      setError(null);
    };
    const onRejected = (msg: string) => {
      setPendingApproval(false);
      setError(msg);
    };

    socket.on("room:state", onState);
    socket.on("student:kicked", onKicked);
    socket.on("student:approved", onApproved);
    socket.on("student:rejected", onRejected);

    async function joinRoom() {
      let adminSession: string | undefined;
      if (role === "admin") {
        adminSession = getAdminSessionToken();
        if (!adminSession) {
          try {
            const res = await fetch("/api/auth/session", { credentials: "include" });
            const data = await res.json();
            if (data.sessionToken) {
              setAdminSessionToken(data.sessionToken);
              adminSession = data.sessionToken;
            }
          } catch {
            // oturum alınamadı
          }
        }
      }

      if (cancelled) return;

      socket.emit(
        "room:join",
        { roomId, role, adminToken, adminSession },
        (ok: boolean, err?: string) => {
          if (!ok) setError(err ?? "Bağlantı hatası");
        }
      );
    }

    void joinRoom();

    return () => {
      cancelled = true;
      socket.off("room:state", onState);
      socket.off("student:kicked", onKicked);
      socket.off("student:approved", onApproved);
      socket.off("student:rejected", onRejected);
    };
  }, [roomId, role, adminToken, connected, socket]);

  const joinAsStudent = useCallback(
    (firstName: string, lastName: string) => {
      if (!roomId) return;
      socket.emit(
        "student:join",
        { roomId, firstName, lastName },
        (ok: boolean, id?: string, err?: string, pending?: boolean) => {
          if (ok && pending) {
            setPendingApproval(true);
            setError(null);
          } else if (ok && id) {
            setStudentId(id);
            setPendingApproval(false);
            setError(null);
          } else {
            setError(err ?? "Katılım hatası");
          }
        }
      );
    },
    [roomId, socket]
  );

  const requestSpin = useCallback(
    (cb?: (ok: boolean, err?: string) => void) => {
      socket.emit("spin:request", cb);
    },
    [socket]
  );

  const respondReady = useCallback(
    (cb?: (ok: boolean, err?: string) => void) => {
      socket.emit("turn:ready", cb);
    },
    [socket]
  );

  const respondPass = useCallback(
    (cb?: (ok: boolean, err?: string) => void) => {
      socket.emit("turn:pass", cb);
    },
    [socket]
  );

  const passAnswer = useCallback(
    (cb?: (ok: boolean) => void) => {
      socket.emit("turn:pass-answer", cb);
    },
    [socket]
  );

  return {
    state: state as PublicRoomState | null,
    error,
    studentId,
    pendingApproval,
    kicked,
    connected,
    socket,
    joinAsStudent,
    requestSpin,
    respondReady,
    respondPass,
    passAnswer,
  };
}

export async function createRoom(
  socket: Socket,
  name: string
): Promise<{ roomId: string; code: string; adminToken: string }> {
  let adminSession = getAdminSessionToken();
  if (!adminSession) {
    const res = await fetch("/api/auth/session", { credentials: "include" });
    const data = await res.json();
    if (data.sessionToken) {
      setAdminSessionToken(data.sessionToken);
      adminSession = data.sessionToken;
    }
  }
  if (!adminSession) {
    throw new Error("Öğretmen girişi gerekli — lütfen tekrar giriş yapın");
  }
  if (!socket.connected) {
    throw new Error("Sunucuya bağlanılamadı");
  }

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Zaman aşımı — sunucu yanıt vermedi")), 15000);
    socket.emit(
      "room:create",
      { name, adminSession },
      (data: { roomId?: string; code?: string; adminToken?: string; error?: string }) => {
        clearTimeout(timeout);
        if (data?.error) reject(new Error(data.error));
        else if (data?.roomId) resolve(data as { roomId: string; code: string; adminToken: string });
        else reject(new Error("Oda oluşturulamadı"));
      }
    );
  });
}
