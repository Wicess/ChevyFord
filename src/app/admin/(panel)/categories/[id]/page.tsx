import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { db } from "@/lib/db";
import { requirePath } from "@/lib/admin-guard";
import { CategoryForm } from "@/components/admin/category-form";
import { updateCategory } from "../actions";

export const dynamic = "force-dynamic";

export default async function EditCategoryPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePath("/admin/categories");
  const { id } = await params;
  const category = await db.partCategory.findUnique({
    where: { id },
    include: { _count: { select: { parts: true } } },
  });
  if (!category) notFound();

  // bind(null, id) → a server action with the id pre-applied, still a server
  // reference, so it's safe to hand to the client form.
  const action = updateCategory.bind(null, id);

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
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Edit {category.name}</h1>
        <p className="mt-1 text-sm text-zinc-500">
          {category._count.parts} part{category._count.parts === 1 ? "" : "s"} ·{" "}
          <Link href={`/admin/parts?cat=${encodeURIComponent(category.slug)}`} className="font-semibold text-brand-torch hover:underline">
            see them
          </Link>
        </p>
      </div>
      <CategoryForm category={category} partCount={category._count.parts} action={action} submitLabel="Save changes" />
    </div>
  );
}
