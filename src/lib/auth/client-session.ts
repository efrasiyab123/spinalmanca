export const ADMIN_SESSION_KEY = "admin_session_token";

/** iOS private mode vb. sessionStorage patlatırsa bellek yedeği */
const memoryStore = new Map<string, string>();

function storageGet(key: string): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    return sessionStorage.getItem(key) ?? memoryStore.get(key);
  } catch {
    return memoryStore.get(key);
  }
}

function storageSet(key: string, value: string): void {
  if (typeof window === "undefined") return;
  memoryStore.set(key, value);
  try {
    sessionStorage.setItem(key, value);
  } catch {
    // private mode — sadece bellek
  }
}

function storageRemove(key: string): void {
  if (typeof window === "undefined") return;
  memoryStore.delete(key);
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
