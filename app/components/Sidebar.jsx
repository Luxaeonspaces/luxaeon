"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useEffect, useRef, useState } from "react";
import { NAV_GROUPS as groups } from "@/lib/navigation";
import { CloseIcon, MenuIcon, SignOutIcon, SpinnerIcon } from "./Icons";

function isActive(path, href) {
  return path === href || path.startsWith(href + "/");
}

export default function Sidebar({ fullName, role, department, perms }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const closeRef = useRef(null);
  const openRef = useRef(null);

  useEffect(() => {
    setOpen(false);
  }, [path]);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        openRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const visible = groups
    .map((g) => ({ ...g, links: g.links.filter((l) => l.show(perms)) }))
    .filter((g) => g.links.length > 0);

  return (
    <>
      <button
        ref={openRef}
        type="button"
        aria-label="Open navigation"
        aria-expanded={open}
        aria-controls="app-sidebar"
        onClick={() => setOpen(true)}
        className="btn-quiet fixed left-3 top-2 z-[300] h-10 w-10 !p-0 lg:hidden"
      >
        <MenuIcon size={20} />
      </button>

      <div
        aria-hidden="true"
        onClick={() => setOpen(false)}
        className={`fixed inset-0 z-[390] bg-[var(--color-scrim)] transition-opacity duration-200 ease-out lg:hidden ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      <aside
        id="app-sidebar"
        aria-label="Main"
        className={`fixed inset-y-0 left-0 z-[400] flex h-dvh w-[min(var(--sidebar-width),86vw)] flex-col border-r border-rule-strong bg-paper-2 transition-[transform,visibility] duration-200 ease-out lg:sticky lg:top-0 lg:z-auto lg:w-[var(--sidebar-width)] lg:shrink-0 lg:translate-x-0 lg:transition-none ${
          open ? "translate-x-0 shadow-pop" : "-translate-x-full max-lg:invisible"
        }`}
      >
        <div className="flex items-center gap-3 border-b border-rule-strong px-5 py-5">
          <Link href="/dashboard" aria-label="Luxaeon Spaces, dashboard" className="flex min-w-0 flex-1 items-center gap-3 rounded-control">
            <span className="relative block h-9 w-9 shrink-0 overflow-hidden" aria-hidden="true">
              {/* The file is the full lockup on white; show only the arch and chair, and let the white drop out */}
              <Image src="/logo.png" alt="" width={128} height={128} className="absolute left-[-46px] top-[-35px] h-32 w-32 max-w-none mix-blend-multiply" priority />
            </span>
            <span className="min-w-0">
              {/* Wordmark set like the website's: capitals belong to the wordmark */}
              <span className="block truncate font-display text-[0.98rem] font-bold leading-none tracking-[-0.005em] text-ink [word-spacing:0.08em]">LUXAEON SPACES</span>
              <span className="mt-1 block text-xs leading-tight text-muted">Business OS</span>
            </span>
          </Link>
          <button
            ref={closeRef}
            type="button"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
            className="btn-quiet h-9 w-9 !p-0 lg:hidden"
          >
            <CloseIcon />
          </button>
        </div>

        <nav className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-4">
          {visible.map((g, gi) => (
            <div key={g.label || "home"} className={gi > 0 ? "mt-5" : ""}>
              {g.label && <p className="mb-1 px-5 text-xs font-medium text-muted">{g.label}</p>}
              <ul className="space-y-px">
                {g.links.map((l) => {
                  const active = isActive(path, l.href);
                  return (
                    <li key={l.href}>
                      <Link
                        href={l.href}
                        aria-current={active ? "page" : undefined}
                        className={`relative flex min-h-9 items-center px-5 text-[0.92rem] transition-colors duration-100 ${
                          active
                            ? "bg-burgundy-wash font-medium text-burgundy"
                            : "text-ink-2 hover:bg-paper-3 hover:text-ink"
                        }`}
                      >
                        {active && (
                          <span aria-hidden="true" className="absolute inset-y-0 left-0 w-0.5 bg-burgundy" />
                        )}
                        {l.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="border-t border-rule-strong px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <p className="truncate text-sm font-semibold text-ink">{fullName}</p>
          <p className="truncate text-xs text-muted">{role}</p>
          {department && <p className="truncate text-xs text-muted">{department}</p>}
          <button
            type="button"
            onClick={async () => {
              setLoggingOut(true);
              try { sessionStorage.removeItem("lx_nav_trail"); } catch {}
              await signOut({ redirect: false });
              window.location.href = "/login";
            }}
            disabled={loggingOut}
            className="btn-secondary mt-3 w-full"
          >
            {loggingOut ? <SpinnerIcon /> : <SignOutIcon size={16} />}
            {loggingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </aside>
    </>
  );
}
