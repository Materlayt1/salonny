import "server-only";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AccountDeletionStatus } from "@salonny/contracts";
import { invalidateMarketplace } from "@/lib/marketplace-invalidation";
const receipt = z.object({ requested: z.literal(true), requestId: z.uuid(), status: z.enum(["requested", "processing"]), withdrawnBusinessCount: z.number().int().min(0) });
export class AccountDeletionError extends Error {}

export async function readAccountDeletion(client: SupabaseClient, userId: string): Promise<AccountDeletionStatus | null> {
  const result = await client.from("account_deletion_requests")
    .select("id,status,requested_at").eq("user_id", userId)
    .order("requested_at", { ascending: false }).order("id", { ascending: false }).limit(1).maybeSingle();
  if (result.error) throw new AccountDeletionError("Silme talebi durumu alınamadı. Yeniden dene.");
  if (!result.data) return null;
  const status = z.object({
    id: z.uuid(),
    status: z.enum(["requested", "processing", "completed", "rejected"]),
    requested_at: z.iso.datetime({ offset: true }),
  }).parse(result.data);
  return { id: status.id, status: status.status, requestedAt: status.requested_at };
}

export async function requestAccountDeletion(client: SupabaseClient, reason?: string) {
  const result = await client.rpc("request_account_deletion", { p_reason: reason?.trim() || null });
  if (result.error) {
    if (result.error.code === "40001") throw new AccountDeletionError("İşletmenle ilgili başka bir işlem sürüyor. Talep tamamlanmadı; yeniden dene.");
    throw new AccountDeletionError("Silme talebinin sonucu doğrulanamadı. Yeniden denemeden önce profilini yenile.");
  }
  const parsed = receipt.safeParse(result.data);
  if (!parsed.success) throw new AccountDeletionError("Silme talebinin sonucu doğrulanamadı. Profilini yenile.");
  invalidateMarketplace();
  return { requested: true as const, withdrawnBusinessCount: parsed.data.withdrawnBusinessCount };
}
