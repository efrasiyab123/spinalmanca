import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyAdminSession, ADMIN_SESSION_COOKIE } from "@/lib/auth/admin-auth";
import { createRoom } from "@/lib/store/room-store";

export async function POST(req: NextRequest) {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (!verifyAdminSession(token)) {
    return NextResponse.json({ error: "Öğretmen girişi gerekli" }, { status: 401 });
  }

  let name = "Almanca Dersi";
  try {
    const body = await req.json();
    if (body?.name && typeof body.name === "string") {
      name = body.name.trim() || name;
    }
  } catch {
    // varsayılan ad
  }

  const room = createRoom(name);
  return NextResponse.json({
    roomId: room.id,
    code: room.code,
    adminToken: room.adminToken,
  });
}
