import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, PackageX } from "lucide-react";
import { getActor } from "@/core/authorization/actor";
import { AuthorizationError } from "@/core/authorization/errors";
import { extractDocumentBranding } from "@/lib/business/colis-rules";
import { getSystemConfig } from "@/lib/system-config";
import { AccessDenied } from "@/components/shared/access-denied";
import { Button } from "@/components/ui/button";
import { canEditColisPrice } from "@/modules/colis/permissions";
import { getColisDetail, getColisFormOptions } from "@/modules/colis/service";
import { ColisDetailView } from "@/modules/colis/components/ColisDetailView";
import type { ColisDetailResult, ColisFormOptions } from "@/modules/colis/types";

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const decoded = safeDecode(id);
  return {
    title: `Détail Colis ${decoded} | Logistikek`,
    description: `Fiche détaillée et historique complet du colis ${decoded}.`,
  };
}

function ColisNotFound({ id }: { id: string }) {
  return (
    <div className="mx-auto my-8 max-w-lg space-y-4 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
        <PackageX className="h-6 w-6" aria-hidden="true" />
      </div>
      <div className="space-y-1.5">
        <h2 className="text-lg font-bold text-slate-900">Colis introuvable ou accès restreint</h2>
        <p className="text-xs leading-relaxed text-slate-500">
          Le colis référencé <strong className="font-mono text-slate-700">« {id} »</strong> n’existe
          pas ou votre profil ne dispose pas des autorisations nécessaires pour consulter ce dossier.
        </p>
      </div>
      <div className="pt-2">
        <Button asChild size="sm" className="text-xs font-semibold">
          <Link href="/colis">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Retour à la liste des colis
          </Link>
        </Button>
      </div>
    </div>
  );
}

export default async function ColisDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const decodedId = safeDecode(id).trim();
  const actor = await getActor();
  if (!actor) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900 sm:px-8">
        <AccessDenied
          title="Accès restreint"
          description="La consultation des colis est réservée aux utilisateurs disposant de la permission colis.view."
        />
      </main>
    );
  }

  let detail: ColisDetailResult | null = null;
  try {
    detail = await getColisDetail(actor, decodedId);
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return (
        <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900 sm:px-8">
          <AccessDenied title="Accès restreint" description={error.message} />
        </main>
      );
    }
    throw error;
  }

  if (!detail) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900 sm:px-8">
        <ColisNotFound id={decodedId || "—"} />
      </main>
    );
  }

  let options: ColisFormOptions;
  let systemConfig;
  try {
    [options, systemConfig] = await Promise.all([
      getColisFormOptions(actor),
      getSystemConfig(),
    ]);
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return (
        <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900 sm:px-8">
          <AccessDenied title="Accès restreint" description={error.message} />
        </main>
      );
    }
    throw error;
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6 text-slate-900 sm:px-8">
      <ColisDetailView
        detail={detail}
        options={options}
        systemConfig={systemConfig}
        branding={extractDocumentBranding(systemConfig)}
        canEditPrice={canEditColisPrice(actor)}
      />
    </main>
  );
}
