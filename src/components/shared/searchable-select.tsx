"use client";

import * as React from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export interface SearchableOption {
  value: string;
  label: string;
  keywords?: string;
  hint?: string;
  disabled?: boolean;
}

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export interface SearchableSelectProps {
  value: string;
  onValueChange: (value: string) => void;
  options: readonly SearchableOption[];
  /** Optional form field name; rendered as a hidden input for native GET/POST forms. */
  name?: string;
  id?: string;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  className?: string;
  popoverClassName?: string;
  ariaLabel?: string;
  disabled?: boolean;
  debounceMs?: number;
}

/**
 * Reusable searchable combobox backed by shadcn Popover + Command.
 * Searching is debounced so large DB-backed option lists (clients, boutiques,
 * villes, livreurs, ...) stay responsive.
 */
export function SearchableSelect({
  value,
  onValueChange,
  options,
  name,
  id,
  placeholder = "Sélectionner...",
  searchPlaceholder = "Rechercher...",
  emptyText = "Aucun résultat.",
  className,
  popoverClassName,
  ariaLabel,
  disabled = false,
  debounceMs = 200,
}: SearchableSelectProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const debouncedQuery = useDebouncedValue(query, debounceMs);

  const filteredOptions = React.useMemo(() => {
    const term = normalize(debouncedQuery.trim());
    if (!term) return [...options];
    return options.filter((option) => {
      const haystack = normalize(
        `${option.label} ${option.value} ${option.keywords ?? ""} ${option.hint ?? ""}`
      );
      return haystack.includes(term);
    });
  }, [options, debouncedQuery]);

  const selected = React.useMemo(
    () => options.find((option) => option.value === value),
    [options, value]
  );

  return (
    <div className={cn("relative w-full", className)}>
      {name !== undefined && <input type="hidden" name={name} value={value} />}
      <Popover
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
          if (!nextOpen) setQuery("");
        }}
      >
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            size="sm"
            role="combobox"
            aria-expanded={open}
            aria-label={ariaLabel || placeholder}
            disabled={disabled}
            className={cn(
              "h-9 w-full justify-between border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-800 shadow-none hover:bg-white",
              !selected && "text-slate-400"
            )}
          >
            <span className="truncate text-left">
              {selected ? selected.label : placeholder}
            </span>
            <ChevronsUpDown className="ml-1.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className={cn(
            "w-[var(--radix-popover-trigger-width)] min-w-56 p-0",
            popoverClassName
          )}
        >
          <Command shouldFilter={false} className="bg-popover">
            <CommandInput
              value={query}
              onValueChange={setQuery}
              placeholder={searchPlaceholder}
              className="h-9 text-xs"
            />
            <CommandList className="max-h-56">
              <CommandEmpty className="py-4 text-center text-xs text-slate-500">
                {emptyText}
              </CommandEmpty>
              <CommandGroup>
                {filteredOptions.map((option) => {
                  const isSelected = option.value === value;
                  return (
                    <CommandItem
                      key={option.value || "__empty__"}
                      value={`${option.value} ${option.label} ${option.keywords ?? ""}`}
                      onSelect={() => {
                        onValueChange(option.value);
                        setOpen(false);
                      }}
                      disabled={option.disabled}
                      className="flex cursor-pointer items-center justify-between gap-2 px-2 py-1.5 text-xs"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <Check
                          className={cn(
                            "h-3.5 w-3.5 shrink-0 text-blue-600",
                            isSelected ? "opacity-100" : "opacity-0"
                          )}
                        />
                        <span
                          className={cn(
                            "truncate",
                            isSelected && "font-semibold text-slate-900"
                          )}
                        >
                          {option.label}
                        </span>
                      </span>
                      {option.hint && (
                        <span className="shrink-0 font-mono text-[10px] text-slate-400">
                          {option.hint}
                        </span>
                      )}
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
