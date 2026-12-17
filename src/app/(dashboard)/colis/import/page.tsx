import type { Metadata } from "next";
import { getActor } from "@/core/authorization/actor";
import { AuthorizationError } from "@/core/authorization/errors";
import { AccessDenied } from "@/components/shared/access-denied";
import { canAddColis, isClientColisActor } from "@/modules/colis/permissions";
import { getColisFormOptions } from "@/modules/colis/service";
import { ColisImportView } from "@/modules/colis/components/ColisImportView";
import type { ColisFormOptions } from "@/modules/colis/types";

export const metadata: Metadata = {
  title: "Importer des Colis CSV | Logistikek",
  description: "Importation en masse de colis e-commerce par fichier CSV.",
};

export const dynamic = "force-dynamic";

export default async function ColisImportPage() {
  const actor = await getActor();
  if (!actor || !canAddColis(actor)) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900 sm:px-8">
        <AccessDenied
          title="Accès restreint"
          description="L’import CSV de colis est réservé aux clients et aux agences autorisées disposant de colis.add."
        />
      </main>
    );
  }

  let options: ColisFormOptions;
  try {
    options = await getColisFormOptions(actor);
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

  const isClientScoped = isClientColisActor(actor);
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6 text-slate-900 sm:px-8">
      <div className="mx-auto max-w-7xl">
        <ColisImportView
          options={options}
          isClientScoped={isClientScoped}
          {...(isClientScoped ? { actorClientName: actor.clientName } : {})}
          canImport={canAddColis(actor)}
        />
      </div>
    </main>
  );
}
