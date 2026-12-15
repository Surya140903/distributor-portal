export function PageHero({
  eyebrow = "Universal Pipes",
  title,
  subtitle,
  action,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <section className="page-hero animate-pop">
      <div className="relative z-10 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-teal-200/90">
            {eyebrow}
          </p>
          <h1 className="mt-2 text-3xl font-semibold leading-tight md:text-4xl">
            <span className="accent-underline">{title}</span>
          </h1>
          {subtitle ? (
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-teal-50/85 md:text-base">
              {subtitle}
            </p>
          ) : null}
        </div>
        {action ? <div className="relative z-10">{action}</div> : null}
      </div>
    </section>
  );
}
