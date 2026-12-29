"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Car, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  MAKE_OPTIONS,
  getModels,
  getYears,
  vehicleHref,
  vehicleLabel,
  type Make,
  type SavedVehicle,
} from "@/lib/vehicles";
import {
  getVehicleClient,
  setVehicleClient,
  clearVehicleClient,
} from "@/lib/garage";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";

/**
 * Year / Make / Model fitment picker. Order is Make → Model → Year so each
 * select constrains the next. On submit it saves the vehicle to the garage
 * cookie and routes to the right browse hub. (Engine is added once the catalog
 * carries engine-level fitment — plan step 4.)
 */
export function YmmSelector({
  className,
  stacked = false,
}: {
  className?: string;
  /** Stack the three selects vertically (narrow columns, e.g. the hero). */
  stacked?: boolean;
}) {
  const router = useRouter();
  const [make, setMake] = React.useState<Make | "">("");
  const [model, setModel] = React.useState("");
  const [year, setYear] = React.useState<string>("");
  const [saved, setSaved] = React.useState<SavedVehicle | null>(null);

  // Prefill from the garage on mount.
  React.useEffect(() => {
    const v = getVehicleClient();
    if (v) setSaved(v);
  }, []);

  const models = getModels(make);
  const years = getYears(make, model);
  const ready = make && model && year;

  function onMakeChange(v: string) {
    setMake(v as Make);
    setModel("");
    setYear("");
  }
  function onModelChange(v: string) {
    setModel(v);
    setYear("");
  }

  function submit() {
    if (!ready) return;
    const vehicle: SavedVehicle = { year: Number(year), make: make as Make, model };
    setVehicleClient(vehicle);
    setSaved(vehicle);
    router.push(vehicleHref(vehicle));
  }

  function clearGarage() {
    clearVehicleClient();
    setSaved(null);
    setMake("");
    setModel("");
    setYear("");
  }

  return (
    <div
      className={cn(
        "rounded-lg border border-border bg-card p-4 shadow-sm sm:p-5",
        className,
      )}
    >
      <div className="mb-3 flex items-center gap-2">
        <Car className="h-4 w-4 text-primary" />
        <h2 className="font-display text-sm font-semibold uppercase tracking-[0.12em]">
          Find parts for your vehicle
        </h2>
      </div>

      {saved && (
        <div className="mb-3 flex items-center justify-between gap-3 rounded-md bg-accent px-3 py-2 text-sm">
          <span>
            Your garage:{" "}
            <span className="font-semibold text-foreground">{vehicleLabel(saved)}</span>
          </span>
          <button
            type="button"
            onClick={clearGarage}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" /> Clear
          </button>
        </div>
      )}

      <div className={cn("grid gap-3", stacked ? "grid-cols-1" : "sm:grid-cols-3")}>
        <div className="space-y-1.5">
          <Label htmlFor="ymm-make">Make</Label>
          <Select value={make} onValueChange={onMakeChange}>
            <SelectTrigger id="ymm-make" aria-label="Make">
              <SelectValue placeholder="Select make" />
            </SelectTrigger>
            <SelectContent>
              {MAKE_OPTIONS.map((m) => (
                <SelectItem key={m} value={m}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ymm-model">Model</Label>
          <Select value={model} onValueChange={onModelChange} disabled={!make}>
            <SelectTrigger id="ymm-model" aria-label="Model">
              <SelectValue placeholder={make ? "Select model" : "Select make first"} />
            </SelectTrigger>
            <SelectContent>
              {models.map((m) => (
                <SelectItem key={m} value={m}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ymm-year">Year</Label>
          <Select value={year} onValueChange={setYear} disabled={!model}>
            <SelectTrigger id="ymm-year" aria-label="Year">
              <SelectValue placeholder={model ? "Select year" : "Select model first"} />
            </SelectTrigger>
            <SelectContent>
              {years.map((y) => (
                <SelectItem key={y} value={String(y)}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Button className={cn("mt-4 w-full", !stacked && "sm:w-auto")} disabled={!ready} onClick={submit}>
        <Search className="h-4 w-4" />
        Show parts that fit
      </Button>
    </div>
  );
}
