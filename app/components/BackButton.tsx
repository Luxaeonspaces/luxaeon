"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BackIcon } from "./Icons";

// In-app trail of visited paths for this tab. The browser hides its history, so we keep our own:
// Back only returns to a page inside the app, never to /login or another site.
const KEY = "lx_nav_trail";
const MAX = 50;

function readTrail(): string[] {
  try {
    const raw = sessionStorage.getItem(KEY);
    const v = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? v.filter((p) => typeof p === "string") : [];
  } catch {
    return [];
  }
}

function writeTrail(trail: string[]) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(trail.slice(-MAX)));
  } catch {
    /* storage full or blocked: Back falls back to the dashboard */
  }
}

const isOutside = (p: string) => p === "/login" || p.startsWith("/login/");

export default function BackButton({ label = "Back" }: { label?: string }) {
  const router = useRouter();
  const path = usePathname();
  const [previous, setPrevious] = useState<string | null>(null);

  useEffect(() => {
    let trail = readTrail().filter((p) => !isOutside(p));
    if (trail[trail.length - 2] === path) {
      trail = trail.slice(0, -1); // arrived by going back
    } else if (trail[trail.length - 1] !== path) {
      trail = [...trail, path];
    }
    writeTrail(trail);
    setPrevious(trail.length > 1 ? trail[trail.length - 2] : null);
  }, [path]);

  if (!previous && path === "/dashboard") return null;

  return (
    <button
      type="button"
      onClick={() => {
        if (previous) router.back();
        else router.push("/dashboard");
      }}
      className="btn-quiet -ml-2 min-h-9 gap-1"
    >
      <BackIcon size={16} />
      {previous ? label : "Dashboard"}
    </button>
  );
}
