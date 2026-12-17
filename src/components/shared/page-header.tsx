import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  actions,
  kicker,
  className,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  kicker?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col justify-between gap-4 border-b border-slate-200 pb-3 print:hidden sm:flex-row sm:items-center",
        className
      )}
    >
      <div className="min-w-0">
        {kicker && (
          <p className="mb-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {kicker}
          </p>
        )}
        <h1 className="truncate text-xl font-bold tracking-tight text-slate-900">{title}</h1>
        {description && (
          <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{description}</p>
        )}
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
      )}
    </div>
  );
}
