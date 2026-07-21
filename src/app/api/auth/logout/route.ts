import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { revokeAdminSession, ADMIN_SESSION_COOKIE } from "@/lib/auth/admin-auth";

export async function POST() {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (token) revokeAdminSession(token);

  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}
