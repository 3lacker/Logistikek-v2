"use client";

import { useEffect, useState, useTransition } from "react";
import { useActionState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Package, Plus } from "lucide-react";
import { initialActionState } from "@/lib/action";
import { DEFAULT_EMBALLAGE_FEE, DEFAULT_FRAGILE_FEE, resolveHubAgenceForVille } from "@/lib/business/colis-rules";
import { ActionFeedback } from "@/components/shared/action-feedback";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SearchableSelect, type SearchableOption } from "@/components/shared/searchable-select";
import { Textarea } from "@/components/ui/textarea";
import { createColisAction } from "../actions";
import { colisCreateFormSchema, type ColisCreateFormValues } from "../schemas";
import type { ColisFormOptions } from "../types";
import { useColisActionFeedback } from "../hooks/useColisActionFeedback";

const INPUT_CLASS =
  "w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500";

export interface AddColisDialogProps {
  options: ColisFormOptions;
  isClientScoped: boolean;
  actorClientName?: string;
}

function buildDefaults(
  options: ColisFormOptions,
  isClientScoped: boolean,
  actorClientName?: string
): ColisCreateFormValues {
  const activeVilles = options.villes.filter((ville) => ville.active !== false);
  const villeList = activeVilles.length > 0 ? activeVilles : options.villes;
  const firstVille = villeList[0]?.ville ?? "";
  const client = isClientScoped ? actorClientName ?? "" : options.clients[0]?.nom ?? "";
  const boutiques = options.boutiques.filter((boutique) => boutique.client === client);
  const firstBoutique = boutiques[0]?.nom ?? options.boutiques[0]?.nom ?? "";
  const firstAgence = options.agences[0]?.nom ?? resolveHubAgenceForVille(firstVille, villeList);
  const availableStocks = options.stocks.filter(
    (stock) => stock.stock > 0 && stock.etat !== "Archivé"
  );
  const firstStock = availableStocks[0];
  const activeEmballages = options.emballages.filter((item) => item.active !== false);
  return {
    code_suivi: "",
    destinataire: "",
    telephone: "",
    ville: firstVille,
    adresse: "",
    prix: 350,
    nature_produit: "",
    client,
    boutique: firstBoutique,
    agence_ramassage: firstAgence,
    type_colis: "Normal",
    echange: false,
    fragile: false,
    emballage: false,
    emballageId: activeEmballages[0]?.id ?? "",
    ouverture: true,
    essayage: false,
    remarque: "",
    stockId: firstStock?.id ?? "",
    stockVariationId: firstStock?.variations?.[0]?.id ?? "",
  };
}

function ToggleCard({
  title,
  badge,
  value,
  onChange,
}: {
  title: string;
  badge?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-white p-2.5 shadow-xs">
      <div className="flex min-h-[22px] items-center justify-between gap-1.5">
        <span className="text-[11px] font-semibold leading-tight text-slate-800">{title}</span>
        {badge && (
          <span className="shrink-0 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
            {badge}
          </span>
        )}
      </div>
      <div className="inline-flex w-full items-center rounded-lg border border-slate-200/80 bg-slate-100 p-0.5">
        <Button
          type="button"
          size="xs"
          variant={value ? "default" : "ghost"}
          onClick={() => onChange(true)}
          className="flex-1 text-[11px]"
        >
          Oui
        </Button>
        <Button
          type="button"
          size="xs"
          variant={!value ? "default" : "ghost"}
          onClick={() => onChange(false)}
          className="flex-1 text-[11px]"
        >
          Non
        </Button>
      </div>
    </div>
  );
}

function AddColisForm({
  options,
  isClientScoped,
  actorClientName,
  onDone,
}: AddColisDialogProps & { onDone: () => void }) {
  const [state, dispatch, actionPending] = useActionState(createColisAction, initialActionState);
  const [isTransitioning, startTransition] = useTransition();
  useColisActionFeedback(state, onDone);

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<ColisCreateFormValues>({
    resolver: zodResolver(colisCreateFormSchema),
    defaultValues: buildDefaults(options, isClientScoped, actorClientName),
  });

  const watchClient = isClientScoped ? actorClientName ?? "" : watch("client");
  const watchVille = watch("ville");
  const watchType = watch("type_colis");
  const watchEmballage = watch("emballage");
  const watchEmballageId = watch("emballageId");
  const watchFragile = watch("fragile");
  const watchStockId = watch("stockId");
  const watchStockVariationId = watch("stockVariationId");

  const activeVilles = options.villes.filter((ville) => ville.active !== false);
  const villeList = activeVilles.length > 0 ? activeVilles : options.villes;
  const selectedVille = villeList.find((ville) => ville.ville === watchVille);
  const resolvedHub = selectedVille
    ? selectedVille.hubAgence || resolveHubAgenceForVille(selectedVille.ville, options.villes)
    : "__";
  const clientBoutiques = options.boutiques.filter((boutique) => boutique.client === watchClient);
  const boutiqueList = clientBoutiques.length > 0 ? clientBoutiques : options.boutiques;
  const availableStocks = options.stocks.filter(
    (stock) => stock.stock > 0 && stock.etat !== "Archivé"
  );
  const selectedStock = availableStocks.find((stock) => stock.id === watchStockId);
  const activeEmballages = options.emballages.filter((item) => item.active !== false);
  const selectedEmballage = activeEmballages.find((item) => item.id === watchEmballageId);
  const fragileFee = watchFragile ? DEFAULT_FRAGILE_FEE : 0;
  const emballageFee = watchEmballage ? selectedEmballage?.prix ?? DEFAULT_EMBALLAGE_FEE : 0;
  const pending = actionPending || isTransitioning;

  useEffect(() => {
    if (clientBoutiques.length === 0) return;
    const current = getValues("boutique");
    if (!clientBoutiques.some((boutique) => boutique.nom === current)) {
      setValue("boutique", clientBoutiques[0]?.nom ?? "");
    }
  }, [watchClient, clientBoutiques, getValues, setValue]);

  const onSubmit = (values: ColisCreateFormValues) => {
    const formData = new FormData();
    const append = (key: string, value: string | undefined) => {
      if (value !== undefined && value !== "") formData.append(key, value);
    };
    append("code_suivi", values.code_suivi);
    append("destinataire", values.destinataire);
    append("telephone", values.telephone);
    append("ville", values.ville);
    append("adresse", values.adresse);
    append("prix", String(values.prix));
    append("nature_produit", values.nature_produit);
    append("client", isClientScoped ? actorClientName ?? values.client : values.client);
    append("boutique", values.boutique);
    append("agence_ramassage", values.agence_ramassage);
    append("type_colis", values.type_colis);
    append("echange", String(values.type_colis === "Échange"));
    append("fragile", String(values.fragile));
    append("emballage", String(values.emballage));
    if (values.emballage) append("emballageId", values.emballageId);
    append("ouverture", String(values.ouverture));
    append("essayage", String(values.essayage));
    append("remarque", values.remarque);
    if (values.type_colis === "Stock") {
      append("stockId", values.stockId);
      append("stockVariationId", values.stockVariationId);
    }
    startTransition(() => dispatch(formData));
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {!state.ok && state.message && <ActionFeedback state={state} />}

      <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px]">
        <Package className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
        <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-4">
          <div>
            <span className="block text-slate-500">Ville</span>
            <span className="font-semibold text-slate-800">{selectedVille?.ville ?? "—"}</span>
          </div>
          <div>
            <span className="block text-slate-500">Hub routé</span>
            <span className="font-semibold text-slate-800">{resolvedHub}</span>
          </div>
          <div>
            <span className="block text-slate-500">Frais livraison</span>
            <span className="font-mono font-semibold text-emerald-700">
              {selectedVille
                ? `${selectedVille.prixLivraison + fragileFee + emballageFee} Dhs`
                : "—"}
            </span>
          </div>
          <div>
            <span className="block text-slate-500">Délai estimé</span>
            <span className="font-semibold text-blue-700">
              {selectedVille ? `${selectedVille.delaiHeures}h` : "—"}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <Label htmlFor="add-code" className="mb-1 text-[11px] text-slate-700">
            Code d’envoi (optionnel)
          </Label>
          <Input id="add-code" placeholder="Auto-généré si vide" {...register("code_suivi")} className={`${INPUT_CLASS} font-mono`} />
        </div>
        <div>
          <Label htmlFor="add-destinataire" className="mb-1 text-[11px] text-slate-700">
            Destinataire *
          </Label>
          <Input id="add-destinataire" {...register("destinataire")} className={INPUT_CLASS} />
          {errors.destinataire && <p role="alert" className="mt-1 text-[10px] text-rose-600">{errors.destinataire.message}</p>}
        </div>
        <div>
          <Label htmlFor="add-telephone" className="mb-1 text-[11px] text-slate-700">
            Téléphone *
          </Label>
          <Input id="add-telephone" type="tel" placeholder="06XXXXXXXX" {...register("telephone")} className={`${INPUT_CLASS} font-mono`} />
          {errors.telephone && <p role="alert" className="mt-1 text-[10px] text-rose-600">{errors.telephone.message}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <Label htmlFor="add-client" className="mb-1 text-[11px] text-slate-700">
            Client / Vendeur *
          </Label>
          {isClientScoped ? (
            <Input id="add-client" readOnly value={actorClientName ?? ""} className="bg-slate-100 font-semibold text-slate-600" />
          ) : (
            <Controller
              control={control}
              name="client"
              render={({ field }) => {
                const clientOptions: SearchableOption[] =
                  options.clients.length === 0
                    ? [{ value: "", label: "Aucun client" }]
                    : options.clients.map((client) => ({
                        value: client.nom,
                        label: client.nom,
                        hint: client.ville,
                        keywords: client.agence,
                      }));
                return (
                  <SearchableSelect
                    id="add-client"
                    value={field.value}
                    onValueChange={field.onChange}
                    options={clientOptions}
                    placeholder="Sélectionner un client..."
                    searchPlaceholder="Rechercher un client..."
                  />
                );
              }}
            />
          )}
        </div>
        <div>
          <Label htmlFor="add-boutique" className="mb-1 text-[11px] text-slate-700">
            Boutique *
          </Label>
          <Controller
            control={control}
            name="boutique"
            render={({ field }) => {
              const boutiqueOptions: SearchableOption[] = [
                { value: "", label: "—" },
                ...boutiqueList.map((boutique) => ({
                  value: boutique.nom,
                  label: boutique.nom,
                  hint: boutique.ville,
                })),
              ];
              return (
                <SearchableSelect
                  id="add-boutique"
                  value={field.value}
                  onValueChange={field.onChange}
                  options={boutiqueOptions}
                  placeholder="Sélectionner une boutique..."
                  searchPlaceholder="Rechercher une boutique..."
                />
              );
            }}
          />
        </div>
        <div>
          <Label htmlFor="add-nature" className="mb-1 text-[11px] text-slate-700">
            Nature du produit
          </Label>
          <Input id="add-nature" placeholder="Ex: Chaussures, Vêtements..." {...register("nature_produit")} className={INPUT_CLASS} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <Label htmlFor="add-ville" className="mb-1 text-[11px] text-slate-700">
            Ville de destination *
          </Label>
          <Controller
            control={control}
            name="ville"
            render={({ field }) => {
              const villeOptions: SearchableOption[] = villeList.map((ville) => ({
                value: ville.ville,
                label: ville.ville,
                hint: ville.region,
              }));
              return (
                <SearchableSelect
                  id="add-ville"
                  value={field.value}
                  onValueChange={field.onChange}
                  options={villeOptions}
                  placeholder="Sélectionner une ville..."
                  searchPlaceholder="Rechercher une ville..."
                />
              );
            }}
          />
        </div>
        <div>
          <Label htmlFor="add-prix" className="mb-1 text-[11px] text-slate-700">
            Prix COD (Dhs) *
          </Label>
          <Input id="add-prix" type="number" min={0} step="0.01" {...register("prix", { valueAsNumber: true })} className={`${INPUT_CLASS} font-mono`} />
          {errors.prix && <p role="alert" className="mt-1 text-[10px] text-rose-600">{errors.prix.message}</p>}
        </div>
        <div>
          <Label htmlFor="add-agence" className="mb-1 text-[11px] text-slate-700">
            Agence de ramassage
          </Label>
          <Controller
            control={control}
            name="agence_ramassage"
            render={({ field }) => {
              const agenceOptions: SearchableOption[] = [
                { value: "", label: "—" },
                ...options.agences.map((agence) => ({
                  value: agence.nom,
                  label: agence.nom,
                  hint: agence.region,
                })),
              ];
              return (
                <SearchableSelect
                  id="add-agence"
                  value={field.value}
                  onValueChange={field.onChange}
                  options={agenceOptions}
                  placeholder="Sélectionner une agence..."
                  searchPlaceholder="Rechercher une agence..."
                />
              );
            }}
          />
        </div>
      </div>

      <div>
        <Label htmlFor="add-adresse" className="mb-1 text-[11px] text-slate-700">
          Adresse de livraison *
        </Label>
        <Textarea id="add-adresse" rows={2} placeholder="Ex: 14 Rue Ibn Battouta, Appartement 3, Quartier Racine" {...register("adresse")} className={INPUT_CLASS} />
        {errors.adresse && <p role="alert" className="mt-1 text-[10px] text-rose-600">{errors.adresse.message}</p>}
      </div>

      <div className="space-y-2 border-t border-slate-200 pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
            Type de colis
          </span>
          {(
            [
              ["Normal", "Normal"],
              ["Stock", "À partir de Stock"],
              ["Échange", "Échange"],
            ] as const
          ).map(([value, label]) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant={watchType === value ? "default" : "outline"}
              onClick={() => {
                setValue("type_colis", value);
                setValue("echange", value === "Échange");
              }}
              className="text-[11px]"
            >
              {label}
            </Button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <ToggleCard
            title="Prendre Emballage"
            badge={
              watchEmballage
                ? `+${(selectedEmballage?.prix ?? DEFAULT_EMBALLAGE_FEE).toFixed(0)} Dhs`
                : undefined
            }
            value={watchEmballage}
            onChange={(value) => setValue("emballage", value)}
          />
          <ToggleCard title="Fragile" badge="+5 Dhs" value={watchFragile} onChange={(value) => setValue("fragile", value)} />
          <ToggleCard title="Ouverture autorisée" value={watch("ouverture")} onChange={(value) => setValue("ouverture", value)} />
          <ToggleCard title="Essayage autorisé" value={watch("essayage")} onChange={(value) => setValue("essayage", value)} />
        </div>

        {watchEmballage && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
            <Label htmlFor="add-emballage" className="mb-1 text-[11px] font-bold text-emerald-950">
              Type d’emballage
            </Label>
            <Controller
              control={control}
              name="emballageId"
              render={({ field }) => {
                const emballageOptions: SearchableOption[] =
                  activeEmballages.length === 0
                    ? [{ value: "", label: "Aucun emballage actif" }]
                    : activeEmballages.map((emballage) => ({
                        value: emballage.id,
                        label: `${emballage.nom}${
                          emballage.dimensions ? ` — ${emballage.dimensions}` : ""
                        }`,
                        hint: `+${emballage.prix} Dhs`,
                      }));
                return (
                  <SearchableSelect
                    id="add-emballage"
                    value={field.value}
                    onValueChange={field.onChange}
                    options={emballageOptions}
                    placeholder="Sélectionner un emballage..."
                    searchPlaceholder="Rechercher un emballage..."
                  />
                );
              }}
            />
          </div>
        )}

        {watchType === "Stock" && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3">
            <p className="mb-2 text-[11px] font-bold text-indigo-950">
              Réservation SKU depuis l’entrepôt
            </p>
            {availableStocks.length === 0 ? (
              <p className="rounded-lg border border-indigo-200 bg-white/80 p-2 text-[11px] text-indigo-800">
                Aucun produit disponible en stock pour réservation immédiate.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="add-stock" className="mb-1 text-[10px] font-semibold text-indigo-900">
                    Produit / SKU *
                  </Label>
                  <Controller
                    control={control}
                    name="stockId"
                    render={({ field }) => {
                      const stockOptions: SearchableOption[] = availableStocks.map((stock) => ({
                        value: stock.id,
                        label: `${stock.ref} — ${stock.produit}`,
                        hint: `Dispo: ${stock.stock}`,
                      }));
                      return (
                        <SearchableSelect
                          id="add-stock"
                          value={field.value}
                          onValueChange={(value) => {
                            field.onChange(value);
                            const stock = availableStocks.find((item) => item.id === value);
                            setValue("stockVariationId", stock?.variations?.[0]?.id ?? "");
                          }}
                          options={stockOptions}
                          placeholder="Sélectionner un produit..."
                          searchPlaceholder="Rechercher un produit ou SKU..."
                        />
                      );
                    }}
                  />
                </div>
                <div>
                  <Label htmlFor="add-variation" className="mb-1 text-[10px] font-semibold text-indigo-900">
                    Variante *
                  </Label>
                  <Controller
                    control={control}
                    name="stockVariationId"
                    render={({ field }) => {
                      const variationOptions: SearchableOption[] =
                        (selectedStock?.variations ?? []).length === 0
                          ? [
                              {
                                value: "",
                                label: `Standard (${selectedStock?.stock ?? 0} en stock)`,
                              },
                            ]
                          : (selectedStock?.variations ?? []).map((variation) => ({
                              value: variation.id,
                              label: `${variation.label} — ${variation.sku}`,
                              hint: `Qté: ${variation.qte}`,
                              disabled: variation.qte <= 0,
                            }));
                      return (
                        <SearchableSelect
                          id="add-variation"
                          value={field.value}
                          onValueChange={field.onChange}
                          options={variationOptions}
                          placeholder="Sélectionner une variante..."
                          searchPlaceholder="Rechercher une variante..."
                        />
                      );
                    }}
                  />
                  {selectedStock &&
                    selectedStock.variations.length > 0 &&
                    watchStockVariationId === "" && (
                      <p role="alert" className="mt-1 text-[10px] text-rose-600">
                        Sélectionnez une variante.
                      </p>
                    )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div>
        <Label htmlFor="add-remarque" className="mb-1 text-[11px] text-slate-700">
          Remarque / Instructions pour le livreur
        </Label>
        <Textarea id="add-remarque" rows={2} {...register("remarque")} className={INPUT_CLASS} />
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-slate-200 pt-3">
        <span className="text-[11px] text-slate-500">
          Type effectif : <strong className="text-slate-800">{watchType}</strong>
          {(watchFragile || watchEmballage) && (
            <span className="ml-1">
              · Frais supp. : {(fragileFee + emballageFee).toFixed(2)} Dhs
            </span>
          )}
        </span>
        <div className="flex items-center gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onDone} disabled={pending}>
            Annuler
          </Button>
          <Button type="submit" size="sm" disabled={pending}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {pending ? "Enregistrement..." : "Créer le colis"}
          </Button>
        </div>
      </div>
    </form>
  );
}

export function AddColisDialog({
  options,
  isClientScoped,
  actorClientName,
}: AddColisDialogProps) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="text-xs font-semibold">
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Nouveau colis
        </Button>
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="max-h-[92vh] w-full max-w-4xl overflow-y-auto p-5 text-xs sm:max-w-4xl"
      >
        <DialogHeader className="border-b border-slate-200 pb-2 text-left">
          <DialogTitle className="text-sm font-bold text-slate-900">Nouveau colis</DialogTitle>
          <DialogDescription className="text-[11px] text-slate-500">
            Création d’un colis avec tarification, options et réservation stock.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <AddColisForm
            options={options}
            isClientScoped={isClientScoped}
            actorClientName={actorClientName}
            onDone={() => setOpen(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
