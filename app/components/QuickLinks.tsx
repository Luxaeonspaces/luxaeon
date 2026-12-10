"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type QuickLink = { href: string; label: string };

/** The website's boxed link row, in the top bar: a few shortcuts for this person's role, then one filled action. */
export default function QuickLinks({ links, action }: { links: QuickLink[]; action: QuickLink }) {
  const path = usePathname();
  const active = (href: string) => path === href || path.startsWith(href + "/");

  return (
    <nav aria-label="Shortcuts" className="ml-auto hidden md:block">
      <ul className="flex">
        {links.map((l) => (
          <li key={l.href} className="-ml-px first:ml-0">
            <Link
              href={l.href}
              aria-current={active(l.href) ? "page" : undefined}
              className={`relative flex h-9 items-center whitespace-nowrap border border-rule-strong px-4 text-sm transition-colors duration-100 focus-visible:z-10 ${
                active(l.href) ? "bg-burgundy-wash text-burgundy" : "text-ink hover:bg-paper-3"
              }`}
            >
              {l.label}
            </Link>
          </li>
        ))}
        <li className="-ml-px">
          <Link
            href={action.href}
            className="relative flex h-9 items-center whitespace-nowrap border border-burgundy bg-burgundy px-4 text-sm font-medium text-[var(--color-accent-ink)] transition-colors duration-100 hover:bg-burgundy-soft focus-visible:z-10"
          >
            {action.label}
          </Link>
        </li>
      </ul>
    </nav>
  );
}
