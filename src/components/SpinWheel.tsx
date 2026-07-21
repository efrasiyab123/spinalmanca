"use client";

import { useEffect, useMemo, useRef, useState } from "react";

interface SpinWheelProps {
  items: { id: string; label: string }[];
  targetId: string;
  spinning: boolean;
  onDone?: () => void;
  size?: "normal" | "large";
  label?: string;
}

const SPIN_MS = 5500;

export function SpinWheel({
  items,
  targetId,
  spinning,
  onDone,
  size = "normal",
  label,
}: SpinWheelProps) {
  const [offset, setOffset] = useState(0);
  const [done, setDone] = useState(false);
  const [highlight, setHighlight] = useState(false);
  const startedRef = useRef(false);

  const rowH = size === "large" ? 88 : 64;
  const visibleRows = 5;
  const viewportH = rowH * visibleRows;
  const targetIndex = items.findIndex((i) => i.id === targetId);
  const targetLabel = items[targetIndex]?.label ?? "";

  // Tekrarlanan liste: akıcı makara efekti
  const reel = useMemo(() => {
    if (items.length === 0) return [];
    const copies = Math.max(8, Math.ceil(40 / items.length));
    return Array.from({ length: copies }, () => items).flat();
  }, [items]);

  useEffect(() => {
    if (!spinning) {
      startedRef.current = false;
      return;
    }
    if (targetIndex < 0 || items.length === 0) return;
    if (startedRef.current) return;
    startedRef.current = true;
    setDone(false);
    setHighlight(false);
    setOffset(0);

    // Ortadaki satıra gelsin (visibleRows / 2)
    const centerPad = Math.floor(visibleRows / 2);
    const loops = 3;
    const finalIndex = loops * items.length + targetIndex;
    const finalOffset = finalIndex * rowH - centerPad * rowH;

    // Küçük delay ile CSS transition tetiklensin
    requestAnimationFrame(() => {
      requestAnimationFrame(() => setOffset(finalOffset));
    });

    const t = setTimeout(() => {
      setDone(true);
      setHighlight(true);
      onDone?.();
    }, SPIN_MS);

    return () => clearTimeout(t);
  }, [spinning, targetId, targetIndex, items, rowH, visibleRows, onDone]);

  if (items.length === 0) {
    return (
      <div className="text-center text-gray-400 py-8">Kelime yok</div>
    );
  }

  const fontSize = size === "large" ? "text-3xl md:text-4xl" : "text-xl md:text-2xl";

  return (
    <div className="flex flex-col items-center gap-5 w-full max-w-lg mx-auto">
      {label && (
        <p className="text-lg font-bold text-violet-300 animate-pulse">{label}</p>
      )}

      {/* Makara */}
      <div
        className="relative w-full overflow-hidden rounded-3xl border-4 border-yellow-400 shadow-2xl shadow-yellow-400/20 bg-gray-900"
        style={{ height: viewportH }}
      >
        {/* Üst/alt karartma */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-gray-900 to-transparent z-10" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-gray-900 to-transparent z-10" />

        {/* Orta seçim çerçevesi */}
        <div
          className="pointer-events-none absolute left-2 right-2 z-20 rounded-2xl border-2 border-yellow-400/80 bg-yellow-400/10"
          style={{
            top: Math.floor(visibleRows / 2) * rowH + 4,
            height: rowH - 8,
          }}
        />

        <div
          className="will-change-transform"
          style={{
            transform: `translateY(-${offset}px)`,
            transition: spinning && offset > 0
              ? `transform ${SPIN_MS}ms cubic-bezier(0.12, 0.75, 0.12, 1)`
              : "none",
          }}
        >
          {reel.map((item, i) => {
            const isTarget =
              done && highlight && item.id === targetId && i % items.length === targetIndex;
            return (
              <div
                key={`${item.id}-${i}`}
                className={`flex items-center justify-center px-4 font-black tracking-wide ${fontSize} ${
                  isTarget ? "text-yellow-300 scale-105" : "text-white/90"
                }`}
                style={{ height: rowH }}
              >
                {item.label}
              </div>
            );
          })}
        </div>
      </div>

      {/* Sonuç */}
      {done && targetLabel && (
        <div className="text-center animate-bounce-in">
          <p className="text-xs uppercase tracking-[0.3em] text-violet-400 mb-1">Seçilen</p>
          <p
            className={`font-black bg-gradient-to-r from-yellow-300 to-orange-400 bg-clip-text text-transparent ${
              size === "large" ? "text-5xl md:text-6xl" : "text-3xl"
            }`}
          >
            {targetLabel}
          </p>
        </div>
      )}
    </div>
  );
}
