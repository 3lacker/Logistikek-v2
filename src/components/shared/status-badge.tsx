import { Badge } from "@/components/ui/badge";
import type { BillingStatus } from "@/lib/types";

const STATUS_CLASSES: Record<string, string> = {};
for (const [className, statuses] of [
  [
    "border-emerald-200 bg-emerald-50 text-emerald-700",
    [
      "Livré",
      "En cours de livraison",
      "Entrepôt",
      "Active",
      "Actif",
      "Reçu",
      "Traité",
      "Facture",
      "Payé",
    ],
  ],
  [
    "border-blue-200 bg-blue-50 text-blue-700",
    ["À payer", "Expédié", "Reçu livreur", "Reçu par agence", "En traitement"],
  ],
  [
    "border-amber-200 bg-amber-50 text-amber-700",
    ["Ramassé", "Pas de réponse", "En attente", "En Attente"],
  ],
  [
    "border-orange-200 bg-orange-50 text-orange-700",
    ["Attente De Ramassage", "Préparé", "En attente de réception"],
  ],
  [
    "border-red-200 bg-red-50 text-red-700",
    [
      "Refusé",
      "Retourné",
      "Annulé",
      "Annulée",
      "Archivé",
      "Injoignable",
      "Reporté",
      "Retourné à l'agence",
      "Retourné à l'agence Principale",
      "Retour en transit",
      "Retour expédié",
      "Inactive",
      "Inactif",
      "Rupture De Stock",
    ],
  ],
] as const) {
  for (const status of statuses) STATUS_CLASSES[status] = className;
}

export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge
      variant="outline"
      className={STATUS_CLASSES[status] ?? "border-slate-200 bg-slate-100 text-slate-700"}
    >
      {status}
    </Badge>
  );
}

export function BillingBadge({ status }: { status: BillingStatus }) {
  if (status === "Payé") {
    return (
      <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">
        Payé
      </Badge>
    );
  }
  if (status === "Facturé") {
    return (
      <Badge variant="outline" className="border-blue-200 bg-blue-50 text-blue-700">
        Facturé
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="border-slate-200 bg-slate-100 text-slate-600">
      Non Facturé
    </Badge>
  );
}
