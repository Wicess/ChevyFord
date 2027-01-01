import { requirePath } from "@/lib/admin-guard";
import { PostForm } from "@/components/admin/blog/post-form";
import { loadPostFormData } from "@/lib/blog-editor/form-data";

export const dynamic = "force-dynamic";

export default async function NewBlogPostPage() {
  await requirePath("/admin/blog");
  const { authors, parts, tagSuggestions } = await loadPostFormData();
  return <PostForm authors={authors} parts={parts} tagSuggestions={tagSuggestions} />;
}
