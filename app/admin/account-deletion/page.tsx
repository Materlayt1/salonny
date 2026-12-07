import Link from "next/link";
import { z } from "zod";
import { accountDeletionStatusLabels } from "@salonny/contracts";
import { requireAdminSession } from "@/lib/admin-access";
import { ButtonLink } from "@/components/ui/button";
import { DeletionCaseForm } from "@/app/admin/account-deletion/case-form";

const pageLength = 25;
const row = z.object({
  request_id: z.uuid(),
  subject_user_id: z.uuid().nullable(),
  requested_at: z.iso.datetime({ offset: true }),
  status: z.enum(["requested", "processing", "completed"]),
  started_at: z.iso.datetime({ offset: true }).nullable(),
  completed_at: z.iso.datetime({ offset: true }).nullable(),
  verification_reference: z.uuid().nullable(),
  identity_removed: z.boolean(),
});
const date = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" });
const url = (completed: boolean, page = 1) => `/admin/account-deletion?view=${completed ? "completed" : "open"}&page=${page}`;

export default async function AccountDeletionAdmin({ searchParams }: { searchParams: Promise<{ view?: string; page?: string }> }) {
  const { client } = await requireAdminSession();
  const params = await searchParams;
  const completed = params.view === "completed";
  const parsedPage = z.coerce.number().int().min(1).max(20_000).safeParse(params.page ?? "1");
  const page = parsedPage.success ? parsedPage.data : 1;
  const result = await client.rpc("list_account_deletion_cases", { p_completed: completed, p_offset: (page - 1) * pageLength });
  const rows = z.array(row).max(pageLength + 1).safeParse(result.data);

  return <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-8">
    <Link href="/admin" className="inline-flex min-h-11 items-center text-sm font-semibold text-[#5B3BE7] underline">Platform yönetimi</Link>
    <div>
      <h1 className="text-2xl font-semibold">Hesap silme talepleri</h1>
      <p className="mt-2 text-sm text-[#64616D]">Talebi incelemeye al, ilişkili verileri değerlendir ve başvurana sonucu bildirdikten sonra dosyayı tamamla.</p>
    </div>
    <nav aria-label="Hesap silme listeleri" className="flex flex-wrap gap-2">
      <ButtonLink href={url(false)} variant={completed ? "ghost" : "secondary"}>Açık talepler</ButtonLink>
      <ButtonLink href={url(true)} variant={completed ? "secondary" : "ghost"}>Tamamlananlar</ButtonLink>
      <ButtonLink href={url(completed, page)} variant="ghost">Listeyi yenile</ButtonLink>
    </nav>
    {result.error || !rows.success ? <p role="alert">Talep listesi alınamadı. Listeyi yeniden yükle.</p> :
      rows.data.length === 0 ? <p>{page === 1 ? "Bu listede talep yok." : "Bu sayfada talep yok."}</p> :
        <ul className="space-y-3">{rows.data.slice(0, pageLength).map((entry) => <li key={entry.request_id} className="surface break-words p-5">
          <h2 className="font-semibold">{accountDeletionStatusLabels[entry.status]}</h2>
          <p className="mt-1 text-sm text-[#64616D]">Başvuru {date.format(new Date(entry.requested_at))}</p>
          <p className="text-sm">Talep numarası <span className="font-mono">{entry.request_id}</span></p>
          {entry.subject_user_id ? <p className="text-sm">Hesap numarası <span className="font-mono">{entry.subject_user_id}</span></p> : null}
          {entry.completed_at ? <>
            <p className="mt-1 text-sm text-[#64616D]">Tamamlanma {date.format(new Date(entry.completed_at))}</p>
            <p className="text-sm">İşlem kaydı <span className="font-mono">{entry.verification_reference}</span></p>
          </> : !entry.started_at ? <DeletionCaseForm key={`${entry.request_id}-start`} requestId={entry.request_id} finish={false} />
            : entry.identity_removed ? <DeletionCaseForm key={`${entry.request_id}-finish`} requestId={entry.request_id} finish />
              : <p className="mt-3 text-sm text-[#64616D]">Kimlik hesabı veya profil henüz kaldırılmadı. İlişkili kayıtlar ve saklama gerekçeleri incelemede ele alınır.</p>}
        </li>)}</ul>}
    <nav aria-label="Talep sayfaları" className="flex gap-2">
      {page > 1 ? <ButtonLink href={url(completed, page - 1)} variant="ghost">Önceki sayfa</ButtonLink> : null}
      {rows.success && rows.data.length > pageLength ? <ButtonLink href={url(completed, page + 1)} variant="ghost">Sonraki sayfa</ButtonLink> : null}
    </nav>
  </main>;
}
