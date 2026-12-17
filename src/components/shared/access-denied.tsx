import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function AccessDenied({
  title = "Accès refusé",
  description = "Vous n’avez pas les permissions nécessaires pour consulter cette page.",
  href = "/",
  linkLabel = "Retour à l’accueil",
  className,
}: {
  title?: string;
  description?: string;
  href?: string;
  linkLabel?: string;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "mx-auto flex max-w-md flex-col items-center justify-center rounded-xl border border-rose-200 bg-white p-8 text-center shadow-xs",
        className
      )}
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
        <ShieldAlert className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="mt-4 text-base font-bold text-slate-900">{title}</h2>
      <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{description}</p>
      <Button asChild className="mt-5" size="sm">
        <Link href={href}>{linkLabel}</Link>
      </Button>
    </div>
  );
}
