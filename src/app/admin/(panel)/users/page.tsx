import { requirePath } from "@/lib/admin-guard";
import { db } from "@/lib/db";
import { ADMIN_AREAS } from "@/lib/admin-areas";
import { PageHeader } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createUserAction, updateUserAction, deleteUserAction } from "./actions";

export const dynamic = "force-dynamic";

const ROLES = ["STAFF", "ADMIN", "SUPERADMIN"];

function AreaCheckboxes({ granted }: { granted: string[] }) {
  return (
    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
      {ADMIN_AREAS.map((a) => (
        <label key={a.slug} className="flex items-center gap-2 text-xs">
          <input
            type="checkbox"
            name={`area.${a.slug}`}
            defaultChecked={granted.includes(a.slug)}
            className="h-3.5 w-3.5 rounded border-input accent-[hsl(var(--accent))]"
          />
          {a.label}
        </label>
      ))}
    </div>
  );
}

export default async function UsersPage() {
  await requirePath("/admin/users");
  const users = await db.user.findMany({
    where: { role: { in: ["STAFF", "ADMIN", "SUPERADMIN"] as never } },
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    select: { id: true, email: true, name: true, role: true, adminAreas: true },
  });

  return (
    <div className="max-w-4xl p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Team & access"
        subtitle="Create restricted admin logins. STAFF see only the areas you grant; ADMIN sees everything except this page."
      />

      {/* Create */}
      <form action={createUserAction} className="mb-8 space-y-3 rounded-2xl border bg-card p-4 shadow-sm sm:p-6">
        <h2 className="text-base font-semibold tracking-tight">Add a login</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="name">Name</Label>
            <Input id="name" name="name" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="role">Role</Label>
            <select
              id="role"
              name="role"
              defaultValue="STAFF"
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r.toLowerCase()}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Temporary password</Label>
            <Input id="password" name="password" type="text" minLength={8} required />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>STAFF areas</Label>
          <AreaCheckboxes granted={[]} />
        </div>
        <div className="flex justify-end">
          <Button type="submit">Create login</Button>
        </div>
      </form>

      {/* Existing */}
      <div className="space-y-4">
        {users.map((u) => (
          <div key={u.id} className="rounded-2xl border bg-card p-4 shadow-sm sm:p-6">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="font-medium">{u.name ?? u.email}</p>
                <p className="text-xs text-muted-foreground">{u.email}</p>
              </div>
              <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] uppercase tracking-wide text-muted-foreground">
                {u.role}
              </span>
            </div>

            <form action={updateUserAction} className="space-y-3">
              <input type="hidden" name="id" value={u.id} />
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor={`role-${u.id}`}>Role</Label>
                  <select
                    id={`role-${u.id}`}
                    name="role"
                    defaultValue={u.role}
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r.toLowerCase()}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`pw-${u.id}`}>Reset password (optional)</Label>
                  <Input id={`pw-${u.id}`} name="password" type="text" placeholder="leave blank to keep" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>STAFF areas</Label>
                <AreaCheckboxes granted={u.adminAreas} />
              </div>
              <div className="flex gap-2">
                <Button type="submit" variant="outline" size="sm">
                  Save
                </Button>
              </div>
            </form>

            <form action={deleteUserAction} className="mt-2 border-t pt-2">
              <input type="hidden" name="id" value={u.id} />
              <Button type="submit" variant="ghost" size="sm" className="text-destructive">
                Delete login
              </Button>
            </form>
          </div>
        ))}
      </div>
    </div>
  );
}
