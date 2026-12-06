"use client";

import { useEffect, useState } from "react";

type MeResponse = {
  viewer: { name: string; email: string; role: string; simulated?: boolean };
  storage: "postgres" | "sample";
};

export function ViewerBadgeClient() {
  const [me, setMe] = useState<MeResponse | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/me");
        if (!res.ok) return;
        const data = (await res.json()) as MeResponse;
        if (!cancelled) setMe(data);
      } catch {
        // ignore
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!me) {
    return <span className="text-zinc-500">sign-in required</span>;
  }

  const tag = me.storage === "sample" ? "sample DB" : "postgres";

  return (
  <span className="flex items-center gap-2 min-w-0">
      <span className="truncate">{me.viewer.name || me.viewer.email}</span>
      <span className="text-zinc-600">·</span>
      <span className="text-emerald-500/90 uppercase text-[10px] tracking-wide">{me.viewer.role}</span>
      <span className="text-zinc-600">·</span>
      <span className="text-zinc-500 uppercase text-[10px] tracking-wide">{tag}</span>
      {me.viewer.simulated ? (
        <>
          <span className="text-zinc-600">·</span>
          <span className="text-amber-500/90 text-[10px] uppercase tracking-wide">sim</span>
        </>
      ) : null}
    </span>
  );
}