import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type SearchParamsRecord = Record<string, string | string[] | undefined>;

function appendParam(params: URLSearchParams, key: string, value: string | string[] | undefined) {
  if (Array.isArray(value)) {
    for (const item of value) params.append(key, item);
  } else if (value !== undefined && value !== "") {
    params.set(key, value);
  }
}

function buildHref(
  basePath: string,
  searchParams: SearchParamsRecord | undefined,
  page: number,
  pageParam: string
): string {
  const [pathPart, existingQuery] = basePath.split("?");
  const params = new URLSearchParams(existingQuery ?? "");
  if (searchParams) {
    for (const [key, value] of Object.entries(searchParams)) {
      if (key === pageParam) continue;
      params.delete(key);
      appendParam(params, key, value);
    }
  }
  if (page > 1) params.set(pageParam, String(page));
  const query = params.toString();
  return query ? `${pathPart}?${query}` : pathPart || "/";
}

function getPageNumbers(current: number, total: number): Array<number | "ellipsis"> {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1);
  if (current <= 3) return [1, 2, 3, 4, "ellipsis", total];
  if (current >= total - 2) return [1, "ellipsis", total - 3, total - 2, total - 1, total];
  return [1, "ellipsis", current - 1, current, current + 1, "ellipsis", total];
}

export function Pagination({
  page,
  pageSize,
  total,
  basePath,
  searchParams,
  pageParam = "page",
  className,
}: {
  page: number;
  pageSize: number;
  total: number;
  basePath: string;
  searchParams?: SearchParamsRecord;
  pageParam?: string;
  className?: string;
}) {
  if (total <= 0) return null;
  const safePageSize = pageSize > 0 ? pageSize : 20;
  const totalPages = Math.max(1, Math.ceil(total / safePageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const from = (currentPage - 1) * safePageSize + 1;
  const to = Math.min(total, currentPage * safePageSize);
  const prevHref = buildHref(basePath, searchParams, currentPage - 1, pageParam);
  const nextHref = buildHref(basePath, searchParams, currentPage + 1, pageParam);

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-between gap-3 border-t border-slate-200 px-1 pt-3 text-xs text-slate-500 sm:flex-row print:hidden",
        className
      )}
    >
      <p aria-live="polite">
        <span className="font-mono font-semibold text-slate-700">{from}</span>–
        <span className="font-mono font-semibold text-slate-700">{to}</span> sur{" "}
        <span className="font-mono font-semibold text-slate-700">{total}</span>
      </p>
      <nav aria-label="Pagination" className="flex items-center gap-1">
        {currentPage > 1 ? (
          <Link
            href={prevHref}
            aria-label="Page précédente"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Précédent</span>
          </Link>
        ) : (
          <span className="inline-flex h-8 cursor-not-allowed items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-300">
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Précédent</span>
          </span>
        )}
        <div className="hidden items-center gap-1 sm:flex">
          {getPageNumbers(currentPage, totalPages).map((entry, index) =>
            entry === "ellipsis" ? (
              <span key={`ellipsis-${index}`} className="px-1.5 text-slate-400">
                …
              </span>
            ) : (
              <Link
                key={entry}
                href={buildHref(basePath, searchParams, entry, pageParam)}
                aria-current={entry === currentPage ? "page" : undefined}
                className={cn(
                  "inline-flex h-8 min-w-8 items-center justify-center rounded-lg border px-2 font-mono text-xs font-semibold transition-colors",
                  entry === currentPage
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                )}
              >
                {entry}
              </Link>
            )
          )}
        </div>
        <span className="font-mono text-[11px] text-slate-500 sm:hidden">
          {currentPage} / {totalPages}
        </span>
        {currentPage < totalPages ? (
          <Link
            href={nextHref}
            aria-label="Page suivante"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <span className="hidden sm:inline">Suivant</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        ) : (
          <span className="inline-flex h-8 cursor-not-allowed items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-300">
            <span className="hidden sm:inline">Suivant</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        )}
      </nav>
    </div>
  );
}
