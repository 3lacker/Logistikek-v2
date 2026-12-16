export const ALL_PERMISSIONS = [
  "colis.view", "colis.add", "colis.edit",
  "bon_ramassage.view", "bon_ramassage.add", "bon_ramassage.edit", "bon_ramassage.delete", "bon_ramassage.scan",
  "expedition_agence.view", "expedition_agence.add", "expedition_agence.edit", "expedition_agence.delete", "expedition_agence.scan",
  "expedition_livreur.view", "expedition_livreur.add", "expedition_livreur.edit", "expedition_livreur.scan",
  "retour.view", "retour.add", "retour.edit", "retour.delete",
  "facture_client.view", "facture_client.add", "facture_client.validate", "facture_client.delete",
  "facture_agence.view", "facture_agence.add", "facture_agence.validate",
  "facture_livreur.view", "facture_livreur.add", "facture_livreur.validate",
  "depense.view", "depense.add", "depense.edit", "depense.delete",
  "agence.view", "agence.add", "agence.edit", "agence.delete",
  "livreur.view", "livreur.add", "livreur.edit", "livreur.delete",
  "ramasseur.view", "ramasseur.add", "ramasseur.edit", "ramasseur.delete",
  "client.view", "client.add", "client.edit", "client.delete",
  "boutique.view", "boutique.add", "boutique.edit", "boutique.delete",
  "stock.view", "stock.add", "stock.approve",
  "annonce.view", "annonce.add", "annonce.edit", "annonce.delete",
  "reclamation.view", "reclamation.add", "reclamation.resolve",
  "blacklist.view", "blacklist.add", "blacklist.delete", "blacklist.check",
  "utilisateurs.view", "utilisateurs.add", "utilisateurs.edit", "utilisateurs.delete",
  "configuration.view", "configuration.edit", "tarifs.view", "api.view", "mon_compte.view",
] as const;

export type Permission = (typeof ALL_PERMISSIONS)[number];

const permissionSet = new Set<string>(ALL_PERMISSIONS);

export function isPermission(value: unknown): value is Permission {
  return typeof value === "string" && permissionSet.has(value);
}

export function parsePermissions(value: unknown): Permission[] {
  let permissions = value;
  if (typeof value === "string") {
    try {
      permissions = JSON.parse(value) as unknown;
    } catch {
      return [];
    }
  }
  if (!Array.isArray(permissions)) return [];
  return [...new Set(permissions.filter(isPermission))];
}
