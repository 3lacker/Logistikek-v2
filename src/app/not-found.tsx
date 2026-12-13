import { ArrowLeft, LayoutDashboard, Package } from 'lucide-react';
import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 text-center font-sans antialiased text-slate-900">
      <div className="max-w-md w-full bg-white rounded-2xl p-8 border border-slate-200 shadow-sm space-y-6">
        <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
          <Package className="w-6 h-6" />
        </div>
        <div className="space-y-2">
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-blue-600">
            Erreur 404
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Page non trouvée
          </h1>
          <p className="text-xs text-slate-500 leading-relaxed">
            La route ou ressource demandée n&apos;existe pas ou a été déplacée lors de la transition d&apos;architecture.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-2">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-1.5 w-full sm:w-auto px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Site Vitrine</span>
          </Link>
          <Link
            href="/tableau-de-bord"
            className="inline-flex items-center justify-center gap-1.5 w-full sm:w-auto px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors shadow-sm"
          >
            <LayoutDashboard className="w-3.5 h-3.5" />
            <span>Tableau de Bord</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
