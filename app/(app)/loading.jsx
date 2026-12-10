export default function Loading() {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="visually-hidden">Loading</span>
      <div className="space-y-3 border-b border-rule-strong pb-7" aria-hidden="true">
        <div className="skeleton h-10 w-72" />
        <div className="skeleton h-4 w-56" />
      </div>
      <div className="grid grid-cols-2 gap-y-6 border-b border-rule-strong py-6 md:grid-cols-4" aria-hidden="true">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="space-y-3 pr-4">
            <div className="skeleton h-3 w-20" />
            <div className="skeleton h-8 w-28" />
          </div>
        ))}
      </div>
      <div className="space-y-5 py-7" aria-hidden="true">
        <div className="skeleton h-6 w-48" />
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex justify-between gap-6">
            <div className="skeleton h-3.5 w-1/2" />
            <div className="skeleton h-3.5 w-20" />
          </div>
        ))}
      </div>
    </div>
  );
}
