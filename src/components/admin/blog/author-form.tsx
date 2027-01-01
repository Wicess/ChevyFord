"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { SITE } from "@/lib/constants";
import {
  AlertCircle,
  ArrowLeft,
  ImagePlus,
  Loader2,
  Save,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { uploadBlogImage } from "@/lib/blog-editor/upload-client";

export type AuthorFormInitial = {
  id?: string;
  name: string;
  slug: string;
  role: string;
  bio: string;
  avatarUrl: string;
  email: string;
  twitter: string;
  instagram: string;
  linkedin: string;
  website: string;
  postCount?: number;
};

const BLANK: AuthorFormInitial = {
  name: "",
  slug: "",
  role: "",
  bio: "",
  avatarUrl: "",
  email: "",
  twitter: "",
  instagram: "",
  linkedin: "",
  website: "",
};

export function AuthorForm({ initial }: { initial?: AuthorFormInitial }) {
  const router = useRouter();
  const [form, setForm] = useState<AuthorFormInitial>(initial ?? BLANK);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const [deleting, setDeleting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const isEditing = !!initial?.id;

  function set<K extends keyof AuthorFormInitial>(key: K, v: AuthorFormInitial[K]) {
    setForm((f) => ({ ...f, [key]: v }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: "" }));
  }

  async function pickAvatar(file: File) {
    setUploading(true);
    try {
      const url = await uploadBlogImage(file, { folder: "authors" });
      set("avatarUrl", url);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  function save() {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = "Name is required.";
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      e.email = "Email looks invalid.";
    if (form.website && !/^https?:\/\//.test(form.website))
      e.website = "Website should start with https://";
    setErrors(e);
    if (Object.keys(e).length > 0) {
      toast.error("Some fields need attention.");
      return;
    }

    const payload = {
      name: form.name.trim(),
      slug: form.slug.trim() || undefined,
      role: form.role.trim() || null,
      bio: form.bio.trim() || null,
      avatarUrl: form.avatarUrl || null,
      email: form.email.trim() || null,
      twitter: form.twitter.trim().replace(/^@/, "") || null,
      instagram: form.instagram.trim().replace(/^@/, "") || null,
      linkedin: form.linkedin.trim() || null,
      website: form.website.trim() || null,
    };

    start(async () => {
      const t = toast.loading(isEditing ? "Saving…" : "Creating author…");
      try {
        const url = isEditing ? `/api/admin/blog/authors/${initial!.id}` : "/api/admin/blog/authors";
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
        toast.success(isEditing ? "Saved" : "Author created", { id: t });
        if (!isEditing) router.push(`/admin/blog/authors/${data.data.id}`);
        else router.refresh();
      } catch {
        toast.error("Network error", { id: t });
      }
    });
  }

  async function remove() {
    if (!isEditing) return;
    const postCount = initial?.postCount ?? 0;
    const warning =
      postCount > 0
        ? `${postCount} post${postCount === 1 ? "" : "s"} currently use this byline. Deleting will leave them with no author. Continue?`
        : "Delete this author?";
    if (!confirm(warning)) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/blog/authors/${initial!.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      toast.success("Author deleted");
      router.push("/admin/blog/authors");
    } catch {
      toast.error("Delete failed");
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6 p-6 sm:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push("/admin/blog/authors")}
            aria-label="Back"
            className="grid size-9 place-items-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-brand-carbon"
          >
            <ArrowLeft className="size-5" />
          </button>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-zinc-500">
              Editorial · {isEditing ? "Edit author" : "New author"}
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">
              {form.name || "Untitled author"}
            </h1>
          </div>
        </div>
        <button
          type="button"
          disabled={pending}
          onClick={save}
          className="inline-flex items-center gap-1.5 rounded-md bg-brand-carbon px-4 py-2 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-brand-torch disabled:opacity-60"
        >
          {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
          {isEditing ? "Save" : "Create"}
        </button>
      </header>

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        {/* Avatar card */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-500">Avatar</p>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void pickAvatar(f);
              e.target.value = "";
            }}
          />
          <div className="mt-3 flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className="group relative size-32 overflow-hidden rounded-full bg-zinc-100 ring-1 ring-zinc-200 transition-all hover:ring-2 hover:ring-brand-torch"
              aria-label="Upload avatar"
            >
              {form.avatarUrl ? (
                <Image src={form.avatarUrl} alt={form.name || "Avatar"} fill sizes="128px" className="object-cover" />
              ) : (
                <span className="grid h-full place-items-center text-zinc-400">
                  <ImagePlus className="size-8" />
                </span>
              )}
              {uploading && (
                <span className="absolute inset-0 grid place-items-center bg-black/40">
                  <Loader2 className="size-6 animate-spin text-white" />
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="text-[11px] font-semibold text-brand-torch hover:underline"
            >
              {form.avatarUrl ? "Replace" : "Upload photo"}
            </button>
            {form.avatarUrl && (
              <button
                type="button"
                onClick={() => set("avatarUrl", "")}
                className="text-[11px] font-semibold text-rose-600 hover:underline"
              >
                Remove
              </button>
            )}
          </div>
        </section>

        {/* Fields */}
        <section className="space-y-4">
          <Field label="Name *">
            <input
              type="text"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="e.g. Mike Carter"
              className={inputCls(errors.name)}
            />
            {errors.name && <Err msg={errors.name} />}
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Role">
              <input
                type="text"
                value={form.role}
                onChange={(e) => set("role", e.target.value)}
                placeholder="e.g. Founder · 20 years restoring Mustangs"
                className={inputCls()}
              />
            </Field>
            <Field label="Slug">
              <div className="flex items-center gap-2">
                <span className="text-xs text-zinc-500">/blog/author/</span>
                <input
                  type="text"
                  value={form.slug}
                  onChange={(e) => set("slug", e.target.value)}
                  placeholder="auto-from-name"
                  className={`${inputCls()} flex-1`}
                />
              </div>
            </Field>
          </div>
          <Field label="Bio">
            <textarea
              value={form.bio}
              onChange={(e) => set("bio", e.target.value)}
              rows={4}
              maxLength={2000}
              placeholder="A short paragraph that shows under the byline on every article."
              className="w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm text-brand-carbon placeholder:text-zinc-400 focus:border-brand-torch focus:outline-none focus:ring-2 focus:ring-brand-torch/15"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Email">
              <input
                type="email"
                value={form.email}
                onChange={(e) => set("email", e.target.value)}
                placeholder={`you@${SITE.domain}`}
                className={inputCls(errors.email)}
              />
              {errors.email && <Err msg={errors.email} />}
            </Field>
            <Field label="Website">
              <input
                type="url"
                value={form.website}
                onChange={(e) => set("website", e.target.value)}
                placeholder="https://…"
                className={inputCls(errors.website)}
              />
              {errors.website && <Err msg={errors.website} />}
            </Field>
            <Field label="Twitter / X">
              <input
                type="text"
                value={form.twitter}
                onChange={(e) => set("twitter", e.target.value)}
                placeholder="handle (no @)"
                className={inputCls()}
              />
            </Field>
            <Field label="Instagram">
              <input
                type="text"
                value={form.instagram}
                onChange={(e) => set("instagram", e.target.value)}
                placeholder="handle (no @)"
                className={inputCls()}
              />
            </Field>
            <Field label="LinkedIn">
              <input
                type="text"
                value={form.linkedin}
                onChange={(e) => set("linkedin", e.target.value)}
                placeholder="linkedin.com/in/…"
                className={inputCls()}
              />
            </Field>
          </div>

          {isEditing && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-rose-700">Danger zone</p>
              <p className="mt-1 text-xs text-rose-600">
                Deletes this author. {initial?.postCount && initial.postCount > 0
                  ? `${initial.postCount} post${initial.postCount === 1 ? "" : "s"} will lose this byline (but stay published).`
                  : ""}
              </p>
              <button
                type="button"
                onClick={remove}
                disabled={deleting}
                className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-white px-3 py-2 text-xs font-bold text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-60"
              >
                <Trash2 className="size-3.5" /> {deleting ? "Deleting…" : "Delete author"}
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-500">{label}</span>
      <div className="mt-1.5">{children}</div>
    </label>
  );
}

function inputCls(error?: string) {
  return `h-10 w-full rounded-md border bg-white px-3 text-sm text-brand-carbon placeholder:text-zinc-400 focus:outline-none focus:ring-2 ${
    error
      ? "border-rose-400 focus:ring-rose-500/30"
      : "border-zinc-200 focus:border-brand-torch focus:ring-brand-torch/15"
  }`;
}

function Err({ msg }: { msg: string }) {
  return (
    <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-rose-600">
      <AlertCircle className="size-3" /> {msg}
    </p>
  );
}
