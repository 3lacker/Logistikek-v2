import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

export type KpiAccent = "slate" | "emerald" | "blue" | "amber" | "rose" | "violet" | "teal";

const VALUE_TONE: Record<KpiAccent, string> = {
  slate: "text-slate-900",
  emerald: "text-emerald-600",
  blue: "text-blue-600",
  amber: "text-amber-600",
  rose: "text-rose-600",
  violet: "text-violet-600",
  teal: "text-teal-600",
};

export interface KpiCardProps {
  id?: string;
  label: string;
  value: ReactNode;
  subtext?: string;
  accent?: KpiAccent;
  icon?: ReactNode;
  href?: string;
  className?: string;
}

function KpiCardContent({ label, value, subtext, accent = "slate", icon }: KpiCardProps) {
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          {label}
        </span>
        {icon && <span className="shrink-0">{icon}</span>}
      </div>
      <p className={cn("mt-1.5 font-mono text-2xl font-extrabold tabular-nums", VALUE_TONE[accent])}>
        {value}
      </p>
      {subtext && <span className="mt-1 block truncate text-[11px] text-slate-500">{subtext}</span>}
    </>
  );
}

export function KpiCard(props: KpiCardProps) {
  const { className, href } = props;
  const baseClasses =
    "flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 text-left shadow-xs";
  if (href) {
    return (
      <Link
        href={href}
        className={cn(
          baseClasses,
          "cursor-pointer transition-colors hover:border-slate-300 hover:bg-slate-50/70",
          className
        )}
      >
        <KpiCardContent {...props} />
      </Link>
    );
  }
  return (
    <div className={cn(baseClasses, className)}>
      <KpiCardContent {...props} />
    </div>
  );
}

export function KpiGrid({
  items,
  columns = 4,
  className,
}: {
  items: KpiCardProps[];
  columns?: 2 | 3 | 4 | 5;
  className?: string;
}) {
  const gridColumns: Record<2 | 3 | 4 | 5, string> = {
    2: "grid-cols-1 sm:grid-cols-2",
    3: "grid-cols-1 sm:grid-cols-3",
    4: "grid-cols-2 lg:grid-cols-4",
    5: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5",
  };
  return (
    <div className={cn("grid gap-3", gridColumns[columns], className)}>
      {items.map((item, index) => (
        <KpiCard key={item.id ?? `${item.label}-${index}`} {...item} />
      ))}
    </div>
  );
}
