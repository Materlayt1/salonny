"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdminSession } from "@/lib/admin-access";
import { assertRateLimit } from "@/lib/rate-limit";

const start = z.object({ action: z.literal("start"), requestId: z.uuid() });
const finish = z.object({
  action: z.literal("finish"), requestId: z.uuid(), reference: z.uuid(),
  recordsReviewed: z.literal("on"), responseSent: z.literal("on"),
});

export async function updateDeletionCase(_previous: string, fields: FormData) {
  const session = await requireAdminSession();
  const input = z.discriminatedUnion("action", [start, finish]).safeParse(Object.fromEntries(fields));
  if (!input.success) return "Talep numarasını ve gerekli onay alanlarını kontrol et.";
  const values = input.data;

  try {
    await assertRateLimit(`admin-deletion-case:${session.user.id}`, 20, 60_000, { failClosed: true });
    const result = values.action === "start"
      ? await session.client.rpc("start_account_deletion_case", { p_request: values.requestId })
      : await session.client.rpc("finish_account_deletion_case", {
        p_request: values.requestId,
        p_reference: values.reference,
        p_records_reviewed: values.recordsReviewed === "on",
        p_response_sent: values.responseSent === "on",
      });
    if (result.error?.message === "account_still_present") return "Kimlik hesabı veya profil hâlâ mevcut. Dosya açık kaldı.";
    if (result.error?.message === "protected_account") return "Platform yöneticisi hesabı için kurumun yetkili başvuru sürecini kullan.";
    if (result.error || result.data !== values.requestId.toLowerCase()) return "Talep işlemi doğrulanamadı. Listeyi yenileyip durumu kontrol et.";
    revalidatePath("/admin/account-deletion");
    revalidatePath("/delete-account");
    return values.action === "start" ? "Talep işleme alındı." : "Dosyanın tamamlandığı kaydedildi.";
  } catch {
    return "Talep işlemi doğrulanamadı. Listeyi yenileyip durumu kontrol et.";
  }
}
