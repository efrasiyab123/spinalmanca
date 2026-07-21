"use client";

import { useSocket, createRoom } from "@/lib/use-socket";
import { setAdminSessionToken, clearAdminSessionToken, setRoomAdminToken, getRoomAdminToken } from "@/lib/auth/client-session";
import { useSearchParams } from "next/navigation";
import { useState, useEffect, Suspense } from "react";

function AdminLoginContent() {
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect") ?? "";
  const { socket, connected } = useSocket();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [roomName, setRoomName] = useState("");
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const ctrl = new AbortController();
    const timeout = window.setTimeout(() => ctrl.abort(), 8000);

    fetch("/api/auth/session", { credentials: "include", signal: ctrl.signal })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (data.ok) {
          if (data.sessionToken) setAdminSessionToken(data.sessionToken);
          setAuthenticated(true);
          if (redirect.startsWith("/admin/")) {
            const pathOnly = redirect.split("?")[0];
            const roomId = pathOnly.split("/")[2];
            const savedToken = roomId ? getRoomAdminToken(roomId) : undefined;
            window.location.replace(savedToken ? `${pathOnly}?token=${savedToken}` : redirect);
            return;
          }
        }
      })
      .catch(() => {
        // timeout / ağ — login formunu göster
      })
      .finally(() => {
        window.clearTimeout(timeout);
        if (!cancelled) setChecking(false);
      });

    return () => {
      cancelled = true;
      ctrl.abort();
      window.clearTimeout(timeout);
    };
  }, [redirect]);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    // iOS Safari autofill: görsel dolu ama React state / value boş kalabiliyor
    const fd = new FormData(e.currentTarget);
    const user = String(fd.get("username") ?? "").trim() || username.trim();
    const pass = String(fd.get("password") ?? "") || password;
    if (!user || !pass) {
      setError("Kullanıcı adı ve şifre gerekli");
      return;
    }
    setUsername(user);
    setPassword(pass);
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username: user, password: pass }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Giriş başarısız");
        return;
      }
      if (data.sessionToken) setAdminSessionToken(data.sessionToken);
      if (redirect.startsWith("/admin/")) {
        window.location.assign(redirect);
        return;
      }
      setAuthenticated(true);
    } catch {
      setError("Bağlantı hatası");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateRoom = async () => {
    if (!connected) {
      setError("Sunucuya bağlanılamadı — biraz bekleyip tekrar deneyin");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { roomId, adminToken } = await createRoom(
        socket,
        roomName.trim() || "Almanca Dersi"
      );
      setRoomAdminToken(roomId, adminToken);
      window.location.href = `/admin/${roomId}?token=${adminToken}`;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Oda oluşturulamadı");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    clearAdminSessionToken();
    setAuthenticated(false);
    setUsername("");
    setPassword("");
  };

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-950">
        <div className="animate-spin w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-900 via-teal-900 to-gray-950 flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        <div className="text-center mb-8 text-white">
          <p className="text-6xl mb-3">👨‍🏫</p>
          <h1 className="text-3xl font-black">Öğretmen Paneli</h1>
          <p className="text-emerald-200 mt-2">Sadece yetkili öğretmen girişi</p>
        </div>

        {!authenticated ? (
          <form
            onSubmit={handleLogin}
            className="bg-white rounded-3xl p-8 shadow-2xl space-y-4 text-gray-900"
          >
            <input
              name="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              onInput={(e) => setUsername((e.target as HTMLInputElement).value)}
              placeholder="Kullanıcı adı"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              enterKeyHint="next"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-emerald-500 outline-none text-base"
            />
            <input
              name="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onInput={(e) => setPassword((e.target as HTMLInputElement).value)}
              placeholder="Şifre"
              autoComplete="current-password"
              enterKeyHint="go"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-emerald-500 outline-none text-base"
            />
            {error && <p className="text-red-500 text-sm text-center">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-bold text-lg hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 touch-manipulation"
            >
              {loading ? "Giriş yapılıyor..." : "Giriş Yap"}
            </button>
          </form>
        ) : (
          <div className="bg-white rounded-3xl p-8 shadow-2xl space-y-4 text-gray-900">
            <p className="text-center text-emerald-700 font-semibold">✓ Giriş başarılı</p>
            <input
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              placeholder="Ders adı (ör: A1 Kelimeler)"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-emerald-500 outline-none"
            />
            <button
              type="button"
              onClick={handleCreateRoom}
              disabled={!connected || loading}
              className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-bold text-lg hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 touch-manipulation"
            >
              {loading ? "Oluşturuluyor..." : !connected ? "Bağlantı bekleniyor..." : "🚀 Yeni Ders Odası Oluştur"}
            </button>
            {error && <p className="text-red-500 text-sm text-center">{error}</p>}
            <button
              onClick={handleLogout}
              className="w-full py-2 text-gray-500 text-sm hover:text-gray-700"
            >
              Çıkış yap
            </button>
          </div>
        )}

        {!connected && (
          <p className="text-center text-white/60 text-sm mt-4 animate-pulse">
            Sunucuya bağlanılıyor...
          </p>
        )}
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-gray-950">
          <div className="animate-spin w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full" />
        </div>
      }
    >
      <AdminLoginContent />
    </Suspense>
  );
}
