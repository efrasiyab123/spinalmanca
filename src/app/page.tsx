"use client";

import { useState } from "react";

export default function HomePage() {
  const [roomCode, setRoomCode] = useState("");

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-700 via-purple-700 to-pink-600 flex items-center justify-center p-4">
      <div className="max-w-lg w-full">
        <div className="text-center mb-10 text-white">
          <p className="text-7xl mb-4">🎡</p>
          <h1 className="text-4xl font-black mb-2">Almanca Kelime Spin</h1>
          <p className="text-indigo-200 text-lg">Canlı ders oyunlaştırma platformu</p>
        </div>

        <div className="bg-white rounded-3xl p-8 shadow-2xl space-y-5 text-gray-900">
          <div className="text-center">
            <p className="text-sm text-gray-500 mb-4">Öğrenci misiniz? Oda kodunu öğretmeninizden alın.</p>
            <input
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.trim())}
              placeholder="Oda ID (öğretmenden alın)"
              className="w-full px-4 py-3 rounded-xl border border-gray-200 text-gray-900 bg-white placeholder:text-gray-400 focus:ring-2 focus:ring-indigo-500 outline-none text-base"
            />
            <a
              href={roomCode ? `/student/${encodeURIComponent(roomCode)}` : undefined}
              onClick={(e) => {
                if (!roomCode) e.preventDefault();
              }}
              aria-disabled={!roomCode}
              className={`block w-full mt-3 py-4 rounded-2xl font-bold text-lg text-center touch-manipulation ${
                roomCode
                  ? "bg-indigo-600 text-white hover:bg-indigo-700 active:bg-indigo-800"
                  : "bg-indigo-600/50 text-white/70 pointer-events-none"
              }`}
            >
              👨‍🎓 Derse Katıl
            </a>
          </div>

          <div className="relative pointer-events-none">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-gray-200" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="px-4 bg-white text-gray-500">öğretmen</span>
            </div>
          </div>

          {/* Soft nav mobil/LAN'da takılabiliyor — tam sayfa yükleme */}
          <a
            href="/admin"
            className="block w-full py-3 bg-emerald-50 text-emerald-800 rounded-xl font-semibold hover:bg-emerald-100 active:bg-emerald-200 border border-emerald-200 text-center touch-manipulation"
          >
            👨‍🏫 Öğretmen Girişi (/admin)
          </a>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-3 text-center text-white/90 text-sm">
          {[
            ["👨‍🎓", "Öğrenci", "Öğretmen onayı ile katıl"],
            ["📺", "Yayın", "Zoom paylaşım ekranı"],
          ].map(([icon, title, desc]) => (
            <div key={title as string} className="bg-white/10 rounded-xl p-4 backdrop-blur">
              <p className="text-2xl mb-1">{icon}</p>
              <p className="font-semibold">{title}</p>
              <p className="text-xs text-white/60">{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
