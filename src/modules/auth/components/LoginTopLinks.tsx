import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export function LoginTopLinks() {
    return (
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
            <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
                <ArrowLeft className="w-3.5 h-3.5" />
                Retour au site vitrine
            </Link>

            <Link
                href="/inscription"
                className="text-xs font-semibold text-emerald-700 hover:underline"
            >
                Créer un compte marchand →
            </Link>
        </div>
    );
}