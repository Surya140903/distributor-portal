export function EmptyState({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="animate-pop rounded-[1.75rem] border border-dashed border-teal-200/80 bg-gradient-to-br from-white/90 via-teal-50/40 to-amber-50/30 px-6 py-14 text-center shadow-[var(--shadow)]">
      <div className="mx-auto mb-4 h-12 w-12 rounded-2xl bg-teal-100/80" />
      <h3 className="text-xl font-semibold text-slate-900">{title}</h3>
      {description ? (
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
          {description}
        </p>
      ) : null}
    </div>
  );
}
