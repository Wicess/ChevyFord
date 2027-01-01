"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { MessageCustomerDialog } from "@/components/admin/message-customer-dialog";
import {
  Search,
  MessageCircle,
  Pencil,
  Trash2,
  MessageSquare,
  Download,
  ChevronRight,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { formatPrice } from "@/lib/utils";

export type CustomerRow = {
  id: string;
  email: string;
  name: string | null;
  phone: string | null;
  city: string | null;
  region: string | null;
  country: string | null;
  orderCount: number;
  totalSpentCents: number;
  lastOrderAt: string | null;
  smsConsent: boolean;
  notes: string | null;
};

function locationOf(c: CustomerRow): string {
  return [c.city, c.region, c.country].filter(Boolean).join(", ") || "—";
}
function fmtDate(iso: string | null): string {
  return iso ? new Date(iso).toLocaleDateString() : "—";
}

export function CustomersManager({ initial }: { initial: CustomerRow[] }) {
  const [rows, setRows] = useState<CustomerRow[]>(initial);
  const [query, setQuery] = useState("");
  const [smsOnly, setSmsOnly] = useState(false);
  const [editing, setEditing] = useState<CustomerRow | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<CustomerRow | null>(null);
  const [messaging, setMessaging] = useState<CustomerRow | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (smsOnly && !r.smsConsent) return false;
      if (!q) return true;
      return [r.name, r.email, r.phone, r.city, r.region, r.country]
        .filter(Boolean)
        .some((v) => v!.toLowerCase().includes(q));
    });
  }, [rows, query, smsOnly]);

  async function patch(id: string, data: Partial<CustomerRow>) {
    const res = await fetch(`/api/admin/customers/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.ok) throw new Error(json?.error ?? "Update failed");
    return json.data as CustomerRow;
  }

  async function toggleSms(c: CustomerRow) {
    const next = !c.smsConsent;
    setRows((rs) => rs.map((r) => (r.id === c.id ? { ...r, smsConsent: next } : r)));
    try {
      await patch(c.id, { smsConsent: next });
    } catch (e) {
      setRows((rs) => rs.map((r) => (r.id === c.id ? { ...r, smsConsent: !next } : r)));
      toast.error((e as Error).message);
    }
  }

  async function doDelete(c: CustomerRow) {
    const res = await fetch(`/api/admin/customers/${c.id}`, { method: "DELETE" });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.ok) {
      toast.error(json?.error ?? "Delete failed");
      return;
    }
    setRows((rs) => rs.filter((r) => r.id !== c.id));
    setConfirmDelete(null);
    toast.success("Contact deleted");
  }

  function exportCsv() {
    const head = ["Name", "Email", "Phone", "City", "Region", "Country", "Orders", "Total Spent", "SMS-ready", "Last Order"];
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const lines = filtered.map((r) =>
      [
        r.name ?? "",
        r.email,
        r.phone ?? "",
        r.city ?? "",
        r.region ?? "",
        r.country ?? "",
        String(r.orderCount),
        (r.totalSpentCents / 100).toFixed(2),
        r.smsConsent ? "yes" : "no",
        r.lastOrderAt ? new Date(r.lastOrderAt).toISOString().slice(0, 10) : "",
      ]
        .map((c) => esc(String(c)))
        .join(","),
    );
    const blob = new Blob([[head.join(","), ...lines].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `amp-contacts-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, email, phone, city…"
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSmsOnly((v) => !v)}
            className={`inline-flex h-10 items-center gap-1.5 rounded-md border px-3 text-sm font-semibold transition-colors ${
              smsOnly
                ? "border-brand-torch bg-brand-torch/10 text-brand-torch"
                : "text-muted-foreground hover:bg-accent"
            }`}
          >
            <MessageSquare className="size-4" /> SMS-ready
          </button>
          <Button type="button" variant="outline" onClick={exportCsv} className="h-10 gap-1.5">
            <Download className="size-4" /> Export
          </Button>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        {filtered.length} of {rows.length} contact{rows.length === 1 ? "" : "s"}
      </p>

      {/* Mobile — compact grouped list (tap a row to edit). */}
      <div className="md:hidden">
        {filtered.length === 0 ? (
          <Empty />
        ) : (
          <div className="divide-y overflow-hidden rounded-2xl border bg-white">
            {filtered.map((c) => {
              const sub =
                [c.phone, locationOf(c) !== "—" ? locationOf(c) : null]
                  .filter(Boolean)
                  .join(" · ") || c.email;
              return (
                <div
                  key={c.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setEditing(c)}
                  onKeyDown={(e) => e.key === "Enter" && setEditing(c)}
                  className="flex cursor-pointer items-center gap-2.5 px-3 py-2 active:bg-muted/50"
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-torch/10 text-xs font-bold uppercase text-brand-torch">
                    {(c.name ?? c.email).charAt(0)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold leading-tight">
                      {c.name ?? c.email}
                    </p>
                    <p className="truncate text-[11px] leading-tight text-muted-foreground">{sub}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[13px] font-semibold leading-tight tabular-nums">
                      {formatPrice(c.totalSpentCents)}
                    </p>
                    <p className="text-[10px] leading-tight text-muted-foreground">
                      {c.orderCount}×
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Toggle SMS-ready"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSms(c);
                    }}
                    className={`grid size-6 shrink-0 place-items-center rounded-full border ${
                      c.smsConsent ? "border-brand-torch bg-brand-torch/10" : "border-zinc-200"
                    }`}
                  >
                    <span
                      className={`size-1.5 rounded-full ${
                        c.smsConsent ? "bg-brand-torch" : "bg-zinc-300"
                      }`}
                    />
                  </button>
                  <ChevronRight className="size-4 shrink-0 text-zinc-300" />
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Desktop table */}
      <div className="hidden overflow-x-auto rounded-2xl border bg-card md:block">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-[11px] font-bold uppercase tracking-wider">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Contact</th>
              <th className="px-4 py-3">Location</th>
              <th className="px-4 py-3 text-right">Orders</th>
              <th className="px-4 py-3 text-right">Spent</th>
              <th className="px-4 py-3">Last order</th>
              <th className="px-4 py-3 text-center">SMS</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-8">
                  <Empty />
                </td>
              </tr>
            ) : (
              filtered.map((c) => (
                <tr key={c.id} className="hover:bg-muted/30">
                  <td className="px-4 py-3 font-semibold">{c.name ?? "—"}</td>
                  <td className="px-4 py-3">
                    <p className="text-muted-foreground">{c.email}</p>
                    <p className="text-xs text-muted-foreground">{c.phone ?? "—"}</p>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{locationOf(c)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{c.orderCount}</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">
                    {formatPrice(c.totalSpentCents)}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{fmtDate(c.lastOrderAt)}</td>
                  <td className="px-4 py-3 text-center">
                    <button
                      type="button"
                      onClick={() => toggleSms(c)}
                      aria-label="Toggle SMS-ready"
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                        c.smsConsent
                          ? "border-brand-torch bg-brand-torch/10 text-brand-torch"
                          : "text-muted-foreground hover:bg-accent"
                      }`}
                    >
                      {c.smsConsent ? "Ready" : "Off"}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => setMessaging(c)}
                        aria-label="Message customer"
                        title="Send a message to this customer"
                        className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-brand-torch"
                      >
                        <MessageCircle className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditing(c)}
                        aria-label="Edit"
                        className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                      >
                        <Pencil className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(c)}
                        aria-label="Delete"
                        className="grid size-8 place-items-center rounded-md text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {messaging && (
        <MessageCustomerDialog
          email={messaging.email}
          name={messaging.name}
          onClose={() => setMessaging(null)}
        />
      )}

      {editing && (
        <EditDialog
          customer={editing}
          onClose={() => setEditing(null)}
          onDelete={() => {
            setConfirmDelete(editing);
            setEditing(null);
          }}
          onSaved={(updated) => {
            setRows((rs) => rs.map((r) => (r.id === updated.id ? updated : r)));
            setEditing(null);
            toast.success("Contact saved");
          }}
        />
      )}

      {/* Delete confirm */}
      <Dialog open={!!confirmDelete} onOpenChange={(o) => !o && setConfirmDelete(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete contact?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            This removes <span className="font-semibold text-foreground">{confirmDelete?.name ?? confirmDelete?.email}</span> from
            your contacts. Their orders are not affected.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            <Button
              className="bg-red-600 text-white hover:bg-red-700"
              onClick={() => confirmDelete && doDelete(confirmDelete)}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Empty() {
  return (
    <div className="rounded-2xl border bg-card p-8 text-center text-sm text-muted-foreground md:border-0 md:p-0">
      No contacts match.
    </div>
  );
}

function EditDialog({
  customer,
  onClose,
  onDelete,
  onSaved,
}: {
  customer: CustomerRow;
  onClose: () => void;
  onDelete: () => void;
  onSaved: (c: CustomerRow) => void;
}) {
  const [form, setForm] = useState({
    name: customer.name ?? "",
    email: customer.email,
    phone: customer.phone ?? "",
    city: customer.city ?? "",
    region: customer.region ?? "",
    country: customer.country ?? "",
    smsConsent: customer.smsConsent,
    notes: customer.notes ?? "",
  });
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/customers/${customer.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.ok) throw new Error(json?.error ?? "Save failed");
      onSaved({ ...customer, ...json.data });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const field = (k: keyof typeof form, label: string, type = "text") => (
    <div>
      <Label className="text-xs">{label}</Label>
      <Input
        type={type}
        value={form[k] as string}
        onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))}
        className="mt-1"
      />
    </div>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit contact</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          {field("name", "Name")}
          {field("phone", "Phone", "tel")}
          <div className="sm:col-span-2">{field("email", "Email", "email")}</div>
          {field("city", "City")}
          {field("region", "State / region")}
          {field("country", "Country (2-letter)")}
          <div className="flex items-end">
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, smsConsent: !f.smsConsent }))}
              className={`inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-md border text-sm font-semibold transition-colors ${
                form.smsConsent
                  ? "border-brand-torch bg-brand-torch/10 text-brand-torch"
                  : "text-muted-foreground hover:bg-accent"
              }`}
            >
              <MessageSquare className="size-4" />
              {form.smsConsent ? "SMS-ready ✓" : "Mark SMS-ready"}
            </button>
          </div>
          <div className="sm:col-span-2">
            <Label className="text-xs">Notes</Label>
            <textarea
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              rows={2}
              className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-torch"
            />
          </div>
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          <Button
            variant="outline"
            onClick={onDelete}
            className="gap-1 text-red-600 hover:bg-red-50 hover:text-red-700"
          >
            <Trash2 className="size-4" /> Delete
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose} className="gap-1">
              <X className="size-4" /> Cancel
            </Button>
            <Button onClick={save} disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
