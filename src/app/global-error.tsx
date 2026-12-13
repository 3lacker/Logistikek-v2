'use client';

import { AlertOctagon, RotateCcw } from 'lucide-react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="fr">
      <body className="min-h-screen bg-slate-900 text-white flex items-center justify-center p-6 antialiased font-sans">
        <div className="max-w-md w-full bg-slate-800 rounded-2xl p-8 border border-slate-700 shadow-2xl text-center space-y-5">
          <div className="w-12 h-12 rounded-xl bg-rose-500/10 text-rose-400 flex items-center justify-center mx-auto">
            <AlertOctagon className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <h1 className="text-xl font-bold text-white tracking-tight">
              Erreur Système Critique
            </h1>
            <p className="text-xs text-slate-400 leading-relaxed">
              Une anomalie inattendue a interrompu l&apos;application. Le problème a été isolé au niveau racine.
            </p>
            {error?.message && (
              <p className="text-[11px] font-mono bg-slate-950/60 p-2.5 rounded-lg text-rose-300 break-words border border-slate-700/50">
                {error.message}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors shadow-md w-full"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Réinitialiser l&apos;application</span>
          </button>
        </div>
      </body>
    </html>
  );
}
