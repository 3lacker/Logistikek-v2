"use client";

import { useState, useTransition } from "react";
import { useActionState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Edit } from "lucide-react";
import { initialActionState } from "@/lib/action";
import { ActionFeedback } from "@/components/shared/action-feedback";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { updateColisAction } from "../actions";
import { colisEditFormSchema, type ColisEditFormValues } from "../schemas";
import type { ColisFormOptions, ColisRecord } from "../types";
import { useColisActionFeedback } from "../hooks/useColisActionFeedback";

const INPUT_CLASS =
  "w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500";

export interface EditColisDialogProps {
  colis: ColisRecord;
  options: ColisFormOptions;
  canEditPrice: boolean;
  triggerStyle?: "icon" | "button";
  triggerLabel?: string;
}

function buildFormValues(colis: ColisRecord, canEditPrice: boolean): ColisEditFormValues {
  return {
    destinataire: colis.destinataire,
    telephone: colis.telephone,
    ville: colis.ville,
    adresse: colis.adresse,
    boutique: colis.boutique ?? "",
    ...(canEditPrice ? { prix: colis.prix } : {}),
    nature_produit: colis.nature_produit ?? "",
    remarque: colis.remarque ?? "",
    fragile: Boolean(colis.fragile),
    emballage: Boolean(colis.emballage),
    ouverture: Boolean(colis.ouverture),
    essayage: Boolean(colis.essayage),
    type_colis: colis.type_colis ?? "Normal",
  };
}

function EditColisForm({
  colis,
  options,
  canEditPrice,
  onDone,
}: {
  colis: ColisRecord;
  options: ColisFormOptions;
  canEditPrice: boolean;
  onDone: () => void;
}) {
  const [state, dispatch, actionPending] = useActionState(updateColisAction, initialActionState);
  const [isTransitioning, startTransition] = useTransition();
  useColisActionFeedback(state, onDone);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ColisEditFormValues>({
    resolver: zodResolver(colisEditFormSchema),
    defaultValues: buildFormValues(colis, canEditPrice),
  });

  const boutiqueOptions = options.boutiques.filter(
    (boutique) => boutique.client === colis.client
  );
  const hasCurrentBoutique = boutiqueOptions.some(
    (boutique) => boutique.nom === colis.boutique
  );
  const pending = actionPending || isTransitioning;

  const onSubmit = (values: ColisEditFormValues) => {
    const formData = new FormData();
    formData.append("id", colis.id);
    formData.append("destinataire", values.destinataire);
    formData.append("telephone", values.telephone);
    formData.append("ville", values.ville);
    formData.append("adresse", values.adresse);
    formData.append("boutique", values.boutique);
    if (canEditPrice && values.prix !== undefined) formData.append("prix", String(values.prix));
    formData.append("nature_produit", values.nature_produit);
    formData.append("remarque", values.remarque);
    formData.append("fragile", String(values.fragile));
    formData.append("emballage", String(values.emballage));
    formData.append("ouverture", String(values.ouverture));
    formData.append("essayage", String(values.essayage));
    formData.append("type_colis", values.type_colis);
    startTransition(() => dispatch(formData));
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
      {!state.ok && state.message && <ActionFeedback state={state} />}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor={`edit-destinataire-${colis.id}`} className="mb-1 text-[11px] text-slate-700">
            Destinataire *
          </Label>
          <Input id={`edit-destinataire-${colis.id}`} {...register("destinataire")} className={INPUT_CLASS} />
          {errors.destinataire && <p role="alert" className="mt-1 text-[10px] text-rose-600">{errors.destinataire.message}</p>}
        </div>
        <div>
          <Label htmlFor={`edit-telephone-${colis.id}`} className="mb-1 text-[11px] text-slate-700">
            Téléphone *
          </Label>
          <Input id={`edit-telephone-${colis.id}`} type="tel" {...register("telephone")} className={`${INPUT_CLASS} font-mono`} />
          {errors.telephone && <p role="alert" className="mt-1 text-[10px] text-rose-600">{errors.telephone.message}</p>}
        </div>
        <div>
          <Label htmlFor={`edit-ville-${colis.id}`} className="mb-1 text-[11px] text-slate-700">
            Ville de destination *
          </Label>
          <Controller
            control={control}
            name="ville"
            render={({ field }) => {
              const villeOptions: SearchableOption[] = options.villes.map((ville) => ({
                value: ville.ville,
                label: ville.ville,
                hint: ville.region,
              }));
              return (
                <SearchableSelect
                  id={`edit-ville-${colis.id}`}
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
          <Label htmlFor={`edit-boutique-${colis.id}`} className="mb-1 text-[11px] text-slate-700">
            Boutique associée
          </Label>
          <Controller
            control={control}
            name="boutique"
            render={({ field }) => {
              const boutiqueChoices: SearchableOption[] = [
                ...(!hasCurrentBoutique && colis.boutique
                  ? [{ value: colis.boutique, label: colis.boutique }]
                  : []),
                { value: "", label: "—" },
                ...boutiqueOptions.map((boutique) => ({
                  value: boutique.nom,
                  label: boutique.nom,
                  hint: boutique.ville,
                })),
              ];
              return (
                <SearchableSelect
                  id={`edit-boutique-${colis.id}`}
                  value={field.value}
                  onValueChange={field.onChange}
                  options={boutiqueChoices}
                  placeholder="Sélectionner une boutique..."
                  searchPlaceholder="Rechercher une boutique..."
                />
              );
            }}
          />
        </div>
        {canEditPrice ? (
          <div>
            <Label htmlFor={`edit-prix-${colis.id}`} className="mb-1 text-[11px] text-slate-700">
              Montant COD (Dhs) *
            </Label>
            <Input id={`edit-prix-${colis.id}`} type="number" min={0} step="0.01" {...register("prix", { valueAsNumber: true })} className={`${INPUT_CLASS} font-mono`} />
            {errors.prix && <p role="alert" className="mt-1 text-[10px] text-rose-600">{errors.prix.message}</p>}
          </div>
        ) : (
          <div>
            <span className="mb-1 block text-[11px] font-semibold text-slate-700">Montant COD (Dhs)</span>
            <p className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-xs font-semibold text-slate-700">
              {colis.prix} MAD
            </p>
          </div>
        )}
        <div>
          <Label htmlFor={`edit-type-${colis.id}`} className="mb-1 text-[11px] text-slate-700">
            Type de colis
          </Label>
          <Controller
            control={control}
            name="type_colis"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id={`edit-type-${colis.id}`} className="w-full text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Normal">Normal (Standard)</SelectItem>
                  <SelectItem value="Stock">Stock (Depuis Entrepôt)</SelectItem>
                  <SelectItem value="Échange">Échange (Colis de remplacement)</SelectItem>
                </SelectContent>
              </Select>
            )}
          />
        </div>
      </div>

      <div>
        <Label htmlFor={`edit-adresse-${colis.id}`} className="mb-1 text-[11px] text-slate-700">
          Adresse détaillée de livraison *
        </Label>
        <Textarea id={`edit-adresse-${colis.id}`} rows={2} {...register("adresse")} className={INPUT_CLASS} />
        {errors.adresse && <p role="alert" className="mt-1 text-[10px] text-rose-600">{errors.adresse.message}</p>}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor={`edit-nature-${colis.id}`} className="mb-1 text-[11px] text-slate-700">
            Nature / Contenu du produit
          </Label>
          <Input id={`edit-nature-${colis.id}`} {...register("nature_produit")} className={INPUT_CLASS} />
        </div>
        <div>
          <Label htmlFor={`edit-remarque-${colis.id}`} className="mb-1 text-[11px] text-slate-700">
            Instructions particulières / Remarque
          </Label>
          <Input id={`edit-remarque-${colis.id}`} {...register("remarque")} className={INPUT_CLASS} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 border-t border-slate-200 pt-2 sm:grid-cols-4">
        {(
          [
            ["fragile", "Colis fragile"],
            ["emballage", "Emballage"],
            ["ouverture", "Ouverture autorisée"],
            ["essayage", "Essayage autorisé"],
          ] as const
        ).map(([field, label]) => (
          <Controller
            key={field}
            control={control}
            name={field}
            render={({ field: controllerField }) => (
              <Label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/60 p-2 text-[11px] font-medium text-slate-800">
                <Checkbox
                  checked={controllerField.value}
                  onCheckedChange={(checked) => controllerField.onChange(Boolean(checked))}
                />
                <span>{label}</span>
              </Label>
            )}
          />
        ))}
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3">
        <Button type="button" variant="ghost" size="sm" onClick={onDone} disabled={pending}>
          Annuler
        </Button>
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Enregistrement..." : "Enregistrer les modifications"}
        </Button>
      </div>
    </form>
  );
}

export function EditColisDialog({
  colis,
  options,
  canEditPrice,
  triggerStyle = "icon",
  triggerLabel = "Modifier informations",
}: EditColisDialogProps) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {triggerStyle === "icon" ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            title="Modifier informations"
            aria-label={`Modifier les informations de ${colis.code_suivi}`}
            className="text-blue-600 hover:bg-blue-50"
          >
            <Edit className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        ) : (
          <Button type="button" variant="outline" size="sm" className="text-xs font-semibold">
            <Edit className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
            <span>{triggerLabel}</span>
          </Button>
        )}
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto p-5 text-xs sm:max-w-2xl"
      >
        <DialogHeader className="border-b border-slate-200 pb-2 text-left">
          <DialogTitle className="text-sm font-bold text-slate-900">
            Modifier les informations du colis {colis.code_suivi}
          </DialogTitle>
          <DialogDescription className="text-[11px] text-slate-500">
            Coordonnées destinataire, adresse et paramètres logistiques.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <EditColisForm
            colis={colis}
            options={options}
            canEditPrice={canEditPrice}
            onDone={() => setOpen(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
