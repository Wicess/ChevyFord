"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { JSONContent } from "@tiptap/react";
import {
  AlertCircle,
  ArrowLeft,
  ExternalLink,
  Eye,
  Loader2,
  Save,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { BlogEditor } from "./blog-editor";
import { TagInput } from "./tag-input";
import { PartPicker, type PartPickerItem } from "./part-picker";
import { PairRepeater } from "./repeater";
import { HeroImageInput } from "./hero-image-input";
import { slugify } from "@/lib/blog-editor/slug";

type Author = { id: string; slug: string; name: string };
type Resource = { label: string; url: string };
type Faq = { question: string; answer: string };

export type PostFormInitial = {
  id?: string;
  title: string;
  slug: string;
  subtitle: string;
  excerpt: string;
  bodyJson: JSONContent | null;
  /** HTML body for posts written before the rich editor (no JSON yet). */
  bodyHtml?: string | null;
  /** True once the post has ever been live — its URL can't change. */
  urlLocked?: boolean;
  heroImageUrl: string | null;
  heroImageAlt: string;
  metaTitle: string;
  metaDescription: string;
  authorId: string;
  tags: string[];
  partSlugs: string[];
  resources: Resource[];
  faqs: Faq[];
  status: "DRAFT" | "PUBLISHED";
  isFeatured: boolean;
};

const BLANK: PostFormInitial = {
  title: "",
  slug: "",
  subtitle: "",
  excerpt: "",
  bodyJson: null,
  heroImageUrl: null,
  heroImageAlt: "",
  metaTitle: "",
  metaDescription: "",
  authorId: "",
  tags: [],
  partSlugs: [],
  resources: [],
  faqs: [],
  status: "DRAFT",
  isFeatured: false,
};

export function PostForm({
  initial,
  authors,
  parts,
  tagSuggestions,
}: {
  initial?: PostFormInitial;
  authors: Author[];
  parts: PartPickerItem[];
  tagSuggestions: string[];
}) {
  const router = useRouter();
  const [form, setForm] = useState<PostFormInitial>(initial ?? BLANK);
  const [wordCount, setWordCount] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const [deleting, setDeleting] = useState(false);
  const isEditing = !!initial?.id;
  const wasPublished = initial?.status === "PUBLISHED";

  // Auto-derive slug from title until the author touches it manually.
  const [slugDirty, setSlugDirty] = useState(isEditing);
  useEffect(() => {
    if (slugDirty) return;
    setForm((f) => ({ ...f, slug: slugify(f.title) }));
  }, [form.title, slugDirty]);

  function set<K extends keyof PostFormInitial>(key: K, value: PostFormInitial[K]) {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: "" }));
  }

  function validate(target: PostFormInitial["status"]): boolean {
    const e: Record<string, string> = {};
    if (!form.title.trim()) e.title = "Title is required.";
    // Hero is required to publish a NEW post; posts already live without one
    // can still be edited and saved.
    if (target === "PUBLISHED" && !wasPublished && !form.heroImageUrl)
      e.heroImageUrl = "Add a hero image before publishing.";
    if (form.tags.length === 0) e.tags = "Add at least one tag (the first is the primary topic).";
    if (target === "PUBLISHED" && (!form.bodyJson || wordCount < 50))
      e.body = "Write at least 50 words before publishing.";
    setErrors(e);
    if (Object.keys(e).length > 0) {
      toast.error("Some fields need attention.");
      return false;
    }
    return true;
  }

  async function persist(targetStatus?: PostFormInitial["status"]) {
    const status = targetStatus ?? form.status;
    if (!validate(status)) return;

    const payload = {
      title: form.title.trim(),
      slug: form.slug.trim() || undefined,
      subtitle: form.subtitle.trim() || null,
      excerpt: form.excerpt.trim() || null,
      bodyJson: form.bodyJson ?? { type: "doc", content: [{ type: "paragraph" }] },
      heroImageUrl: form.heroImageUrl,
      heroImageAlt: form.heroImageAlt.trim() || null,
      metaTitle: form.metaTitle.trim() || null,
      metaDescription: form.metaDescription.trim() || null,
      authorId: form.authorId || null,
      tags: form.tags,
      partSlugs: form.partSlugs,
      resources: form.resources.filter((r) => r.label.trim() && r.url.trim()).map((r) => ({
        label: r.label.trim(),
        url: r.url.trim(),
      })),
      faqs: form.faqs.filter((f) => f.question.trim() && f.answer.trim()).map((f) => ({
        question: f.question.trim(),
        answer: f.answer.trim(),
      })),
      status,
      isFeatured: form.isFeatured,
    };

    start(async () => {
      const t = toast.loading(isEditing ? "Saving…" : "Creating post…");
      try {
        const url = isEditing ? `/api/admin/blog/${initial!.id}` : "/api/admin/blog";
        const res = await fetch(url, {
          method: isEditing ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.ok) {
          toast.error(data?.error ?? "Save failed", { id: t });
          return;
        }
        toast.success(
          status === "PUBLISHED" ? "Published" : isEditing ? "Saved" : "Draft created",
          { id: t },
        );
        if (!isEditing) {
          router.push(`/admin/blog/${data.data.id}`);
        } else {
          // Refresh server data so subsequent edits reflect persisted values.
          router.refresh();
        }
      } catch {
        toast.error("Network error", { id: t });
      }
    });
  }

  async function deletePost() {
    if (!isEditing) return;
    if (!confirm(`Permanently delete "${form.title}"? This cannot be undone.`)) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/blog/${initial!.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      toast.success("Post deleted");
      router.push("/admin/blog");
    } catch {
      toast.error("Delete failed");
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => router.push("/admin/blog")}
            aria-label="Back"
            className="grid size-9 shrink-0 place-items-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-brand-carbon"
          >
            <ArrowLeft className="size-5" />
          </button>
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-zinc-500">
              Editorial · {isEditing ? "Edit" : "New post"}
            </p>
            <h1 className="break-words text-xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
              {form.title || "Untitled draft"}
            </h1>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isEditing && form.status === "PUBLISHED" && (
            <a
              href={`/blog/${form.slug}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50"
            >
              <Eye className="size-3.5" /> View
              <ExternalLink className="size-3" />
            </a>
          )}
          <button
            type="button"
            disabled={pending}
            onClick={() => persist("DRAFT")}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-60"
          >
            <Save className="size-3.5" /> Save draft
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => persist("PUBLISHED")}
            className="inline-flex items-center gap-1.5 rounded-md bg-brand-carbon px-4 py-2 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-brand-torch disabled:opacity-60"
          >
            {pending ? <Loader2 className="size-3.5 animate-spin" /> : null}
            {form.status === "PUBLISHED" ? "Update" : "Publish"}
          </button>
        </div>
      </header>

      {/* minmax(0,…) + min-w-0: without them a long word/URL in the editor sets
          the column's min width and pushes the sidebar off-screen. */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* Left column — title + editor */}
        <div className="min-w-0 space-y-6">
          <Card>
            <CardBody>
              <div>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => set("title", e.target.value)}
                  placeholder="Article title"
                  aria-invalid={!!errors.title}
                  className={`w-full bg-transparent text-2xl font-extrabold tracking-tight text-brand-carbon placeholder:text-zinc-300 focus:outline-none sm:text-3xl ${
                    errors.title ? "ring-1 ring-rose-400" : ""
                  }`}
                />
                {errors.title && <Err msg={errors.title} />}
              </div>
              <div className="mt-3">
                <input
                  type="text"
                  value={form.subtitle}
                  onChange={(e) => set("subtitle", e.target.value)}
                  placeholder="Optional subtitle / dek"
                  className="w-full bg-transparent text-lg text-zinc-600 placeholder:text-zinc-300 focus:outline-none"
                />
              </div>
              <div className="mt-4 flex items-center gap-2 text-xs">
                <span className="font-semibold text-zinc-500">/blog/</span>
                <input
                  type="text"
                  value={form.slug}
                  onChange={(e) => {
                    setSlugDirty(true);
                    set("slug", e.target.value);
                  }}
                  readOnly={!!initial?.urlLocked}
                  title={initial?.urlLocked ? "Locked: this guide is live, changing its URL would lose its ranking" : undefined}
                  placeholder="auto-generated-from-title"
                  className="flex-1 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1.5 font-mono text-xs text-zinc-700 focus:border-brand-torch focus:outline-none focus:ring-1 focus:ring-brand-torch"
                />
              </div>
            </CardBody>
          </Card>

          <BlogEditor
            initialContent={form.bodyJson}
            initialHtml={initial?.bodyHtml}
            onChange={(json, wc) => {
              setForm((f) => ({ ...f, bodyJson: json }));
              setWordCount(wc);
            }}
          />
          {errors.body && <Err msg={errors.body} />}

          {/* Parts in this guide */}
          <Card>
            <CardHeader
              title="Parts in this guide"
              subtitle="Optional. Shown under the article in this order. Leave empty to pick parts from the tags automatically."
            />
            <CardBody>
              <PartPicker parts={parts} value={form.partSlugs} onChange={(slugs) => set("partSlugs", slugs)} />
            </CardBody>
          </Card>

          {/* Resources & References */}
          <Card>
            <CardHeader
              title="Resources & References"
              subtitle="Optional. External links shown at the end of the article (manufacturer specs, install guides, NHTSA, etc.)."
            />
            <CardBody>
              <PairRepeater
                value={form.resources.map((r) => ({ a: r.label, b: r.url }))}
                onChange={(rows) =>
                  set(
                    "resources",
                    rows.map((r) => ({ label: r.a, url: r.b })),
                  )
                }
                labelA="Label"
                labelB="URL"
                placeholderA="e.g. Ford Performance — install guide"
                placeholderB="https://performanceparts.ford.com/"
                addLabel="Add reference"
              />
            </CardBody>
          </Card>

          {/* FAQ schema */}
          <Card>
            <CardHeader
              title="FAQ (optional)"
              subtitle="Question/answer pairs. Renders at the end of the article AND injects FAQ JSON-LD schema for rich Google results."
            />
            <CardBody>
              <PairRepeater
                value={form.faqs.map((f) => ({ a: f.question, b: f.answer }))}
                onChange={(rows) =>
                  set(
                    "faqs",
                    rows.map((r) => ({ question: r.a, answer: r.b })),
                  )
                }
                labelA="Question"
                labelB="Answer"
                placeholderA="Will this hood fit a 2018 Mustang GT?"
                placeholderB="Yes — it bolts to the factory hinges on 2018–2023 S550…"
                multilineB
                addLabel="Add FAQ"
              />
            </CardBody>
          </Card>
        </div>

        {/* Right column — metadata */}
        <div className="min-w-0 space-y-6">
          {/* Status */}
          <Card>
            <CardHeader title="Status" />
            <CardBody className="space-y-3">
              <select
                value={form.status}
                onChange={(e) => set("status", e.target.value as PostFormInitial["status"])}
                className="h-10 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm focus:border-brand-torch focus:outline-none focus:ring-2 focus:ring-brand-torch/15"
              >
                <option value="DRAFT">Draft</option>
                <option value="PUBLISHED">Published</option>
              </select>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.isFeatured}
                  onChange={(e) => set("isFeatured", e.target.checked)}
                  className="size-4 rounded border-zinc-300 text-brand-torch focus:ring-brand-torch"
                />
                Feature at the top of /blog
              </label>
            </CardBody>
          </Card>

          {/* Hero image */}
          <Card>
            <CardHeader title="Hero image" subtitle="16:9 ideally. Used on cards, the article hero, and the OG share image." />
            <CardBody>
              <HeroImageInput
                value={form.heroImageUrl}
                altValue={form.heroImageAlt}
                onChange={(url) => set("heroImageUrl", url)}
                onAltChange={(alt) => set("heroImageAlt", alt)}
              />
              {errors.heroImageUrl && <Err msg={errors.heroImageUrl} />}
            </CardBody>
          </Card>

          {/* Author */}
          <Card>
            <CardHeader title="Author" />
            <CardBody>
              <select
                value={form.authorId}
                onChange={(e) => set("authorId", e.target.value)}
                className="h-10 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm focus:border-brand-torch focus:outline-none focus:ring-2 focus:ring-brand-torch/15"
              >
                <option value="">— No byline —</option>
                {authors.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
              <Link
                href="/admin/blog/authors"
                className="mt-2 inline-block text-[11px] font-semibold text-brand-torch hover:underline"
              >
                Manage authors →
              </Link>
            </CardBody>
          </Card>

          {/* Tags */}
          <Card>
            <CardHeader title="Tags" subtitle="Cross-links related guides and picks parts automatically." />
            <CardBody>
              <TagInput value={form.tags} onChange={(tags) => set("tags", tags)} suggestions={tagSuggestions} />
              {errors.tags && <Err msg={errors.tags} />}
            </CardBody>
          </Card>

          {/* Excerpt */}
          <Card>
            <CardHeader title="Excerpt" subtitle="Used on cards + meta description fallback." />
            <CardBody>
              <textarea
                value={form.excerpt}
                onChange={(e) => set("excerpt", e.target.value)}
                rows={3}
                maxLength={500}
                placeholder="One- or two-sentence summary…"
                className="w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm text-brand-carbon placeholder:text-zinc-400 focus:border-brand-torch focus:outline-none focus:ring-2 focus:ring-brand-torch/15"
              />
            </CardBody>
          </Card>

          {/* SEO */}
          <Card>
            <CardHeader title="SEO" subtitle="Overrides for Google + social shares. Optional." />
            <CardBody className="space-y-2">
              <input
                type="text"
                value={form.metaTitle}
                onChange={(e) => set("metaTitle", e.target.value)}
                placeholder="Meta title (defaults to article title; brand is added automatically)"
                maxLength={200}
                className="h-10 w-full rounded-md border border-zinc-200 bg-white px-3 text-sm placeholder:text-zinc-400 focus:border-brand-torch focus:outline-none focus:ring-2 focus:ring-brand-torch/15"
              />
              <textarea
                value={form.metaDescription}
                onChange={(e) => set("metaDescription", e.target.value)}
                rows={2}
                maxLength={500}
                placeholder="Meta description (defaults to excerpt)"
                className="w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm placeholder:text-zinc-400 focus:border-brand-torch focus:outline-none focus:ring-2 focus:ring-brand-torch/15"
              />

            </CardBody>
          </Card>

          {/* Danger zone */}
          {isEditing && (
            <Card>
              <CardBody>
                <button
                  type="button"
                  onClick={deletePost}
                  disabled={deleting}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-rose-200 bg-white px-3 py-2 text-xs font-bold text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-60"
                >
                  <Trash2 className="size-3.5" /> {deleting ? "Deleting…" : "Delete post"}
                </button>
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return <section className="rounded-2xl border border-zinc-200 bg-white shadow-sm">{children}</section>;
}

function CardHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="border-b border-zinc-100 px-5 py-3">
      <h2 className="text-sm font-bold text-zinc-900">{title}</h2>
      {subtitle && <p className="mt-0.5 text-[11px] text-zinc-500">{subtitle}</p>}
    </header>
  );
}

function CardBody({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={`p-4 ${className ?? ""}`}>{children}</div>;
}

function Err({ msg }: { msg: string }) {
  return (
    <p className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-rose-600">
      <AlertCircle className="size-3" /> {msg}
    </p>
  );
}
