import { AuthorForm } from "@/components/admin/blog/author-form";
import { requirePath } from "@/lib/admin-guard";

export const dynamic = "force-dynamic";

export default async function NewAuthorPage() {
  await requirePath("/admin/blog");
  return <AuthorForm />;
}
