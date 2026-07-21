"use client";

import { useMemo, useState } from "react";

function parseBulkLines(text: string): { german: string; translation: string }[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split(/[,;\t|]/).map((s) => s.trim());
      const german = parts[0] ?? line;
      const translation = parts[1] ?? "";
      return { german, translation };
    })
    .filter((e) => e.german.length > 0);
}

export function BulkImportPanel({
  onImport,
  studentCount,
  teacherCount,
}: {
  onImport: (entries: { german: string; translation: string }[], pool: "student" | "teacher") => void;
  studentCount: number;
  teacherCount: number;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [pool, setPool] = useState<"student" | "teacher">("student");
  const [imported, setImported] = useState<number | null>(null);

  const entries = useMemo(() => parseBulkLines(text), [text]);
  const remaining = pool === "student" ? 60 - studentCount : 60 - teacherCount;
  const willImport = Math.min(entries.length, remaining);

  const handleImport = () => {
    if (entries.length === 0) return;
    onImport(entries, pool);
    setImported(willImport);
    setText("");
    setTimeout(() => setImported(null), 3000);
  };

  const fillExample = () => {
    setText(
      [
        "Haus, ev",
        "Auto, araba",
        "Schule, okul",
        "Buch, kitap",
        "Wasser, su",
        "Freund, arkadaş",
        "Stadt, şehir",
        "Zeit, zaman",
      ].join("\n")
    );
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="w-full py-3 bg-gradient-to-r from-violet-600 to-purple-600 text-white rounded-2xl font-bold text-sm shadow-md hover:from-violet-700 hover:to-purple-700 transition-all flex items-center justify-center gap-2"
      >
        📋 Toplu Kelime Ekle
      </button>
    );
  }

  return (
    <div className="bg-white dark:bg-gray-900 rounded-2xl border border-violet-200 dark:border-violet-800/50 shadow-sm overflow-hidden">
      <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
        <h2 className="font-bold text-sm flex items-center gap-2">
          <span>📋</span> Toplu Kelime Ekle
        </h2>
        <button
          onClick={() => setOpen(false)}
          className="text-gray-400 hover:text-gray-600 text-lg leading-none px-2"
        >
          ✕
        </button>
      </div>

      <div className="p-4 space-y-4">
        {/* Havuz seçimi */}
        <div className="flex gap-2">
          <button
            onClick={() => setPool("student")}
            className={`flex-1 py-2 rounded-xl text-sm font-bold transition-all ${
              pool === "student"
                ? "bg-violet-600 text-white"
                : "bg-gray-100 dark:bg-gray-800 text-gray-600"
            }`}
          >
            📚 Öğrenci Havuzu ({studentCount}/60)
          </button>
          <button
            onClick={() => setPool("teacher")}
            className={`flex-1 py-2 rounded-xl text-sm font-bold transition-all ${
              pool === "teacher"
                ? "bg-emerald-600 text-white"
                : "bg-gray-100 dark:bg-gray-800 text-gray-600"
            }`}
          >
            👨‍🏫 Öğretmen Havuzu ({teacherCount}/60)
          </button>
        </div>

        {/* Format açıklaması */}
        <div className="bg-violet-50 dark:bg-violet-950/30 rounded-xl px-4 py-3 text-xs text-gray-600 dark:text-gray-400 space-y-1">
          <p className="font-semibold text-violet-700 dark:text-violet-300">Format: Her satıra bir kelime</p>
          <p>
            <code className="bg-white dark:bg-gray-800 px-1.5 py-0.5 rounded">Almanca, Türkçe</code>{" "}
            veya{" "}
            <code className="bg-white dark:bg-gray-800 px-1.5 py-0.5 rounded">Almanca; Türkçe</code>
          </p>
          <p className="text-gray-400">Örnek: Haus, ev</p>
        </div>

        {/* Textarea */}
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={"Haus, ev\nAuto, araba\nSchule, okul\nBuch, kitap\n..."}
          rows={8}
          className="w-full px-4 py-3 rounded-xl border border-gray-200 dark:border-gray-700 text-sm text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-800 placeholder:text-gray-400 font-mono resize-y focus:ring-2 focus:ring-violet-500 outline-none"
        />

        {/* Önizleme */}
        <div className="flex items-center justify-between text-sm">
          <span className="text-gray-500">
            {entries.length > 0 ? (
              <>
                <strong className="text-violet-600">{entries.length}</strong> kelime algılandı
                {entries.length > remaining && (
                  <span className="text-amber-600 ml-2">
                    (max {remaining} eklenebilir)
                  </span>
                )}
              </>
            ) : (
              "Kelime yapıştırın veya örnek doldurun"
            )}
          </span>
          <button
            onClick={fillExample}
            className="text-violet-600 hover:text-violet-800 text-xs font-medium underline"
          >
            Örnek doldur
          </button>
        </div>

        {/* Önizleme listesi */}
        {entries.length > 0 && (
          <div className="max-h-32 overflow-y-auto rounded-xl border border-gray-100 dark:border-gray-800 divide-y divide-gray-100 dark:divide-gray-800">
            {entries.slice(0, 20).map((e, i) => (
              <div key={i} className="flex items-center gap-3 px-3 py-1.5 text-xs">
                <span className="text-gray-400 w-5 shrink-0">{i + 1}.</span>
                <span className="font-semibold text-gray-800 dark:text-gray-200">{e.german}</span>
                {e.translation && (
                  <span className="text-gray-400">— {e.translation}</span>
                )}
              </div>
            ))}
            {entries.length > 20 && (
              <p className="text-xs text-gray-400 text-center py-2">
                +{entries.length - 20} kelime daha...
              </p>
            )}
          </div>
        )}

        {/* Import butonu */}
        <div className="flex gap-3">
          <button
            onClick={handleImport}
            disabled={entries.length === 0 || remaining <= 0}
            className="flex-1 py-3 bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white rounded-xl font-bold text-sm transition-all"
          >
            {remaining <= 0
              ? "Havuz dolu (60/60)"
              : `✓ ${willImport} Kelime Ekle`}
          </button>
          <button
            onClick={() => setText("")}
            className="px-4 py-3 bg-gray-100 dark:bg-gray-800 text-gray-600 rounded-xl text-sm font-medium hover:bg-gray-200"
          >
            Temizle
          </button>
        </div>

        {imported !== null && (
          <p className="text-center text-emerald-600 font-semibold text-sm animate-bounce-in">
            ✅ {imported} kelime eklendi!
          </p>
        )}
      </div>
    </div>
  );
}
