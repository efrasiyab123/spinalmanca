"use client";

import { useEffect, useRef } from "react";

/**
 * Mobilde ekranın kilitlenmesini / uyumasını mümkün olduğunca engeller (Screen Wake Lock).
 * Destek yoksa sessizce no-op.
 */
export function useWakeLock(enabled = true) {
  const lockRef = useRef<WakeLockSentinel | null>(null);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;
    if (!("wakeLock" in navigator)) return;

    let cancelled = false;

    const release = async () => {
      try {
        await lockRef.current?.release();
      } catch {
        // ignore
      }
      lockRef.current = null;
    };

    const request = async () => {
      if (cancelled || document.visibilityState !== "visible") return;
      try {
        await release();
        const lock = await navigator.wakeLock.request("screen");
        if (cancelled) {
          await lock.release();
          return;
        }
        lockRef.current = lock;
        lock.addEventListener("release", () => {
          if (!cancelled && document.visibilityState === "visible") {
            void request();
          }
        });
      } catch {
        // izin yok / destek yok
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") void request();
    };

    void request();
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
      void release();
    };
  }, [enabled]);
}
