"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CategoryFormState } from "@/app/admin/(panel)/categories/actions";

type CategoryInput = {
  slug?: string;
  name?: string;
  description?: string | null;
  metaTitle?: string | null;
  metaDescription?: string | null;
  heroImageUrl?: string | null;
  sortOrder?: number;
};

/** Create / edit a part category (WHAM category form, AMPD fields). */
export function CategoryForm({
  category,
  partCount,
  action,
  submitLabel,
}: {
  category?: CategoryInput;
  /** Parts in this category — drives the "changing the slug" warning. */
  partCount?: number;
  action: (state: CategoryFormState, formData: FormData) => Promise<CategoryFormState>;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});

  return (
    <form action={formAction} className="grid max-w-3xl gap-5 rounded-2xl border border-zinc-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.04)] sm:p-6">
      {state.error && (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 px-4 py-2 text-sm text-destructive">
          {state.error}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" name="name" required defaultValue={category?.name ?? ""} />
        <Field
          label="Slug"
          name="slug"
          defaultValue={category?.slug ?? ""}
          hint={
            category?.slug && partCount
              ? `Lives at /parts/${category.slug}. Changing it breaks existing links to this page.`
              : "Lowercase, dashes only. Auto-generated from Name if left empty."
          }
        />
      </div>

      <div>
        <Label htmlFor="description">Description</Label>
        <textarea
          id="description"
          name="description"
          rows={3}
          defaultValue={category?.description ?? ""}
          className="mt-1.5 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-torch"
        />
        <p className="mt-1 text-xs text-muted-foreground">
          Shown under the heading on the category page. Leave blank for the standard line.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Position"
          name="sortOrder"
          type="number"
          defaultValue={String(category?.sortOrder ?? 0)}
          hint="Lower numbers appear first in the category filters."
        />
        <Field
          label="Share image URL"
          name="heroImageUrl"
          defaultValue={category?.heroImageUrl ?? ""}
          hint="Optional — the preview image when the page is shared or shown in search."
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="SEO meta title" name="metaTitle" defaultValue={category?.metaTitle ?? ""} />
        <Field label="SEO meta description" name="metaDescription" defaultValue={category?.metaDescription ?? ""} />
      </div>

      <div>
        <Button type="submit" disabled={pending} className="w-full sm:w-auto">
          {pending ? "Saving…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}

function Field({
  label,
  name,
  type = "text",
  required,
  defaultValue,
  hint,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  defaultValue?: string;
  hint?: string;
}) {
  return (
    <div>
      <Label htmlFor={name}>
        {label}
        {required && <span className="text-destructive"> *</span>}
      </Label>
      <Input id={name} name={name} type={type} required={required} defaultValue={defaultValue} className="mt-1.5" />
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
