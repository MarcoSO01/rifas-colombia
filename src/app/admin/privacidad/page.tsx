import { createClient } from "@/lib/supabase/server";
import { PrivacyAdminPanel, type DataRequest } from "@/components/privacy/privacy-admin-panel";

export const metadata = { title: "Admin · Privacidad" };
export const dynamic = "force-dynamic";

export default async function AdminPrivacyPage() {
  const supabase = await createClient();
  const [{ data, error }, { count: optouts }] = await Promise.all([
    supabase.from("data_requests").select("*").order("created_at", { ascending: false }).limit(200),
    supabase.from("whatsapp_optouts").select("phone", { count: "exact", head: true }),
  ]);
  return <PrivacyAdminPanel requests={(data ?? []) as DataRequest[]} missingMigration={Boolean(error)} optouts={optouts ?? 0} />;
}
