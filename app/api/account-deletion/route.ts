import { NextResponse } from "next/server";
import { readAccountDeletion } from "@/lib/account-deletion";
import { apiRateLimit } from "@/lib/api-security";
import { createRequestClientOptional } from "@/lib/supabase/request";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  try {
    const limit = await apiRateLimit(request, "account-deletion-status", 30, 60_000);
    if (limit) return limit;
    const client = await createRequestClientOptional(request);
    if (!client) return NextResponse.json({ error: "Giriş yapmalısın." }, { status: 401, headers });
    const auth = await client.auth.getUser();
    if (auth.error && (auth.error.status === undefined || auth.error.status === 429 || auth.error.status >= 500)) {
      throw auth.error;
    }
    if (!auth.data.user) return NextResponse.json({ error: "Giriş yapmalısın." }, { status: 401, headers });
    return NextResponse.json({ request: await readAccountDeletion(client, auth.data.user.id) }, { headers });
  } catch {
    return NextResponse.json({ error: "Silme talebi durumu alınamadı. Yeniden dene." }, { status: 503, headers });
  }
}
