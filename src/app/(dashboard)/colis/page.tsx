import type { Metadata } from "next";
import { getActor } from "@/core/authorization/actor";
import { AccessDenied } from "@/components/shared/access-denied";
import { canViewColis } from "@/modules/colis/permissions";
import { ColisView } from "@/modules/colis/components/ColisView";

export const metadata: Metadata = {
  title: "Gestion des Colis | Logistikek",
  description: "Gestion centralisée, expéditions et suivi de vos colis e-commerce.",
};

export const dynamic = "force-dynamic";

export default async function ColisPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const resolvedSearchParams = await searchParams;
  const actor = await getActor();
  if (!actor || !canViewColis(actor)) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900 sm:px-8">
        <AccessDenied
          title="Accès restreint"
          description="La liste des colis est réservée aux utilisateurs disposant de la permission colis.view."
        />
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6 text-slate-900 sm:px-8">
      <div className="mx-auto max-w-7xl">
        <ColisView actor={actor} searchParams={resolvedSearchParams} />
      </div>
    </main>
  );
}
