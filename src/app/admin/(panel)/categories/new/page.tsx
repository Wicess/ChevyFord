import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { requirePath } from "@/lib/admin-guard";
import { CategoryForm } from "@/components/admin/category-form";
import { createCategory } from "../actions";

export const dynamic = "force-dynamic";

export default async function NewCategoryPage() {
  await requirePath("/admin/categories");
  return (
    <div className="space-y-5 p-4 sm:space-y-6 sm:p-6 lg:p-8">
      <div>
        <Link
          href="/admin/categories"
          className="inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="size-4" />
          Categories
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">New category</h1>
        <p className="mt-1 text-sm text-zinc-500">
          The category page goes live at /parts/&lt;slug&gt; as soon as it holds a published part.
        </p>
      </div>
      <CategoryForm action={createCategory} submitLabel="Create category" />
    </div>
  );
}
