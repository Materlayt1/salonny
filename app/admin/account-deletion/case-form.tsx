"use client";

import { useActionState } from "react";
import { updateDeletionCase } from "@/app/admin/account-deletion/actions";
import { Button } from "@/components/ui/button";

export function DeletionCaseForm({ requestId, finish }: { requestId: string; finish: boolean }) {
  const [message, action, pending] = useActionState(updateDeletionCase, "");
  return <form action={action} className="mt-4">
    <fieldset disabled={pending} className="grid gap-3">
      <input type="hidden" name="requestId" value={requestId} />
      <input type="hidden" name="action" value={finish ? "finish" : "start"} />
      {finish ? <>
        <label className="grid gap-1 text-sm font-medium">İç işlem kaydının UUID numarası
          <input name="reference" required maxLength={36} className="min-h-11 rounded-lg border border-[#DFDCE8] px-3" />
        </label>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="recordsReviewed" required className="mt-1" />
          İlişkili verileri ve hizmet sağlayıcılarını kontrol ettim. Silme ve varsa saklama gerekçelerini işlem kaydına yazdım.
        </label>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="responseSent" required className="mt-1" />
          Başvurana sonucu doğrulanmış iletişim kanalı üzerinden bildirdim.
        </label>
      </> : null}
      <Button type="submit" variant="secondary" className="w-fit">
        {pending ? "Kaydediliyor…" : finish ? "Dosyayı tamamla" : "İncelemeye al"}
      </Button>
    </fieldset>
    {message ? <p className="mt-2 text-sm" role="status">{message}</p> : null}
  </form>;
}
