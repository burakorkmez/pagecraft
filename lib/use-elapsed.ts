"use client";

import { useEffect, useState } from "react";

/** Milliseconds since `startedAt`, ticking every 100ms while it's set. */
export function useElapsed(startedAt: number | null) {
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (!startedAt) return;
    const id = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, [startedAt]);

  return startedAt ? Math.max(0, now - startedAt) : 0;
}
