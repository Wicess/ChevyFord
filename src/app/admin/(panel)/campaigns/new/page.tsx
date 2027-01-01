import { CampaignForm } from "@/components/admin/campaign-form";
import { requirePath } from "@/lib/admin-guard";

export const dynamic = "force-dynamic";

export default async function NewCampaignPage() {
  await requirePath("/admin/campaigns");
  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Campaigns</p>
        <h1 className="text-2xl font-semibold tracking-tight">New campaign</h1>
      </div>
      <CampaignForm mode={{ kind: "new" }} />
    </div>
  );
}
