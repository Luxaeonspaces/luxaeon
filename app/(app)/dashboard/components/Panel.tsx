import Link from "next/link";
import type { ReactNode } from "react";

type PanelProps = {
  title: string;
  /** One short line under the title: scope or why it matters */
  note?: ReactNode;
  action?: { href: string; label: string };
  children: ReactNode;
  className?: string;
};

/**
 * A dashboard section, set like the website: no box, a display-type title and an underlined "open" link.
 * The page draws the ruled lines between sections.
 */
export function Panel({ title, note, action, children, className = "" }: PanelProps) {
  return (
    <section className={`flex min-w-0 flex-col py-7 ${className}`} aria-label={title}>
      <header className="mb-4 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-display text-2xl font-semibold leading-tight tracking-[-0.01em] [word-spacing:0.06em] text-ink">{title}</h2>
          {note && <p className="mt-1 text-sm text-muted">{note}</p>}
        </div>
        {action && (
          <Link href={action.href} className="link-quiet mt-1.5 shrink-0">
            {action.label}
          </Link>
        )}
      </header>
      <div className="min-w-0 flex-1">{children}</div>
    </section>
  );
}

/** What is empty, why it matters, one action. */
export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body?: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="border-t border-rule-strong pt-4">
      <p className="font-medium text-ink">{title}</p>
      {body && <p className="mt-1 max-w-[52ch] text-sm text-muted">{body}</p>}
      {action && (
        <Link href={action.href} className="btn-secondary mt-4">
          {action.label}
        </Link>
      )}
    </div>
  );
}

/** A section that could not load: what broke and what to do, without taking the page down. */
export function SectionError({ title }: { title: string }) {
  return (
    <section className="py-7" aria-label={title} role="status">
      <h2 className="font-display text-2xl font-semibold leading-tight tracking-[-0.01em] [word-spacing:0.06em] text-ink">{title}</h2>
      <p className="mt-2 max-w-[60ch] text-sm text-muted">
        This section did not load. Refresh the page; if it keeps failing, the database may be unreachable.
      </p>
    </section>
  );
}

export function PanelSkeleton({ rows = 4, title = true }: { rows?: number; title?: boolean }) {
  return (
    <div className="py-7" aria-hidden="true">
      {title && <div className="skeleton h-6 w-48" />}
      <div className="mt-6 space-y-5 border-t border-rule-strong pt-5">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center justify-between gap-6">
            <div className="skeleton h-3.5 w-1/2" />
            <div className="skeleton h-3.5 w-20" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function FiguresSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-y-6 border-b border-rule-strong py-6 md:grid-cols-4" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="space-y-3 pr-4">
          <div className="skeleton h-3 w-20" />
          <div className="skeleton h-8 w-28" />
        </div>
      ))}
    </div>
  );
}
