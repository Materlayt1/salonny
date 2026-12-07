import { AlertTriangle } from "lucide-react";
import { accountDeletionStatusLabels, isOpenAccountDeletion } from "@salonny/contracts";
import { redirect } from "next/navigation";
import { DeleteAccountForm } from "@/components/delete-account-form";
import { LegalPage } from "@/components/legal-page";
import { readAccountDeletion } from "@/lib/account-deletion";
import { createServerClientOptional } from "@/lib/supabase/server";

export default async function DeleteAccountPage() {
  const client = await createServerClientOptional();
  const auth = await client?.auth.getUser();
  if (!client || !auth?.data.user) redirect("/auth/login?next=/delete-account");
  const user = auth.data.user;
  const status = await readAccountDeletion(client, user.id).catch(() => undefined);
  return <LegalPage title="Hesap silme talebi">
    <section><div className="rounded-2xl border border-[#FFD6DA] bg-[#FFF6F7] p-5">
      <AlertTriangle className="h-5 w-5 text-[#DC3545]" /><h2 className="mt-3">Önce silme talebi oluşturulur</h2>
      <p>Talep oluşturduğunda sahibi olduğun işletmeler yayından çekilir ve açık talep varken yeniden yayımlanamaz. Talebin incelenir. Mevcut randevuların kendiliğinden iptal edilmez.</p>
    </div></section>
    {status ? <section className="break-words">
      <h2>Son talebin</h2><p>{accountDeletionStatusLabels[status.status]}</p>
      <p>Talep numaran <span className="font-mono">{status.id}</span></p>
    </section> : null}
    {status === undefined ? <p role="status">Talep durumu şu anda alınamadı. Daha önce oluşturduğun bir talep varsa sayfayı yenileyebilirsin.</p> : null}
    {isOpenAccountDeletion(status?.status) ? null : <section><DeleteAccountForm email={user.email ?? ""} /></section>}
  </LegalPage>;
}
