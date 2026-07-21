import { NextRequest, NextResponse } from "next/server";
import {
  verifyAdminCredentials,
  createAdminSession,
  ADMIN_SESSION_COOKIE,
} from "@/lib/auth/admin-auth";
import { checkLoginRateLimit } from "@/lib/auth/rate-limit";

function clientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

export async function POST(req: NextRequest) {
  try {
    const ip = clientIp(req);
    if (!checkLoginRateLimit(ip)) {
      return NextResponse.json(
        { ok: false, error: "Çok fazla deneme — 15 dakika sonra tekrar deneyin" },
        { status: 429 }
      );
    }

    const body = await req.json();
    const username = String(body.username ?? "").trim();
    const password = String(body.password ?? "");

    if (!verifyAdminCredentials(username, password)) {
      return NextResponse.json({ ok: false, error: "Kullanıcı adı veya şifre hatalı" }, { status: 401 });
    }

    const token = createAdminSession(username);
    const res = NextResponse.json({ ok: true, sessionToken: token });
    res.cookies.set(ADMIN_SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
    return res;
  } catch {
    return NextResponse.json({ ok: false, error: "Giriş hatası" }, { status: 500 });
  }
}
