"use client";

import { useEffect, useState } from "react";

export function CountdownTimer({
  remaining,
  size = "normal",
}: {
  remaining: number | null;
  size?: "normal" | "large";
}) {
  const [display, setDisplay] = useState(remaining);

  useEffect(() => {
    setDisplay(remaining);
  }, [remaining]);

  if (display === null) return null;

  const isUrgent = display <= 10;
  const sizeClass = size === "large" ? "text-8xl w-40 h-40" : "text-4xl w-24 h-24";

  return (
    <div
      className={`rounded-full flex items-center justify-center font-black border-4 ${
        isUrgent
          ? "border-red-500 text-red-500 animate-pulse"
          : "border-indigo-400 text-indigo-400"
      } ${sizeClass}`}
    >
      {display}
    </div>
  );
}
