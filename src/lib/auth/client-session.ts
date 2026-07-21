export const ADMIN_SESSION_KEY = "admin_session_token";

/** iOS private mode vb. storage patlatırsa bellek yedeği */
const memoryStore = new Map<string, string>();

function storageGet(key: string): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    return localStorage.getItem(key) ?? sessionStorage.getItem(key) ?? memoryStore.get(key);
  } catch {
    return memoryStore.get(key);
  }
}

function storageSet(key: string, value: string): void {
  if (typeof window === "undefined") return;
  memoryStore.set(key, value);
  try {
    localStorage.setItem(key, value);
  } catch {
    try {
      sessionStorage.setItem(key, value);
    } catch {
      // private mode — sadece bellek
    }
  }
}

function storageRemove(key: string): void {
  if (typeof window === "undefined") return;
  memoryStore.delete(key);
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
  try {
    sessionStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function getAdminSessionToken(): string | undefined {
  return storageGet(ADMIN_SESSION_KEY);
}

export function setAdminSessionToken(token: string): void {
  storageSet(ADMIN_SESSION_KEY, token);
}

export function clearAdminSessionToken(): void {
  storageRemove(ADMIN_SESSION_KEY);
}

export function setRoomAdminToken(roomId: string, token: string): void {
  storageSet(`room_admin_${roomId}`, token);
}

export function getRoomAdminToken(roomId: string): string | undefined {
  return storageGet(`room_admin_${roomId}`);
}

export function clearRoomAdminToken(roomId: string): void {
  storageRemove(`room_admin_${roomId}`);
}

export interface StudentSession {
  studentId?: string;
  pendingId?: string;
  firstName: string;
  lastName: string;
}

function studentKey(roomId: string): string {
  return `student_session_${roomId}`;
}

export function getStudentSession(roomId: string): StudentSession | undefined {
  const raw = storageGet(studentKey(roomId));
  if (!raw) return undefined;
  try {
    const data = JSON.parse(raw) as StudentSession;
    if (!data.firstName || !data.lastName) return undefined;
    return data;
  } catch {
    return undefined;
  }
}

export function setStudentSession(roomId: string, data: StudentSession): void {
  storageSet(studentKey(roomId), JSON.stringify(data));
}

export function clearStudentSession(roomId: string): void {
  storageRemove(studentKey(roomId));
}

export async function createRoomViaApi(
  name: string
): Promise<{ roomId: string; code: string; adminToken: string }> {
  const res = await fetch("/api/room/create", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ name }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error ?? "Oda oluşturulamadı");
  }
  return data;
}
