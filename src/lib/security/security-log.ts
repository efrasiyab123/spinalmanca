import type { SecurityEvent, Room } from "../types";

export function getClientIp(socket: { handshake: { headers: Record<string, string | string[] | undefined>; address?: string } }): string {
  const forwarded = socket.handshake.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length > 0) {
    return forwarded.split(",")[0].trim();
  }
  return socket.handshake.address ?? "unknown";
}

export function logSecurityEvent(
  room: Room,
  event: Omit<SecurityEvent, "id" | "timestamp">
): SecurityEvent {
  const entry: SecurityEvent = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: Date.now(),
    ...event,
  };
  room.securityLog.unshift(entry);
  if (room.securityLog.length > 100) room.securityLog.pop();
  return entry;
}
