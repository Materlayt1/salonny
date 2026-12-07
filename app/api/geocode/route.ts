import { NextResponse } from "next/server";
import { z } from "zod";
import { GeocodingBusyError, searchTurkeyAddress, suggestTurkeyAddress } from "@/lib/geocoding";
import { apiRateLimit } from "@/lib/api-security";
import { createRequestClientOptional } from "@/lib/supabase/request";

const querySchema = z.object({ q: z.string().trim().min(3).max(180), suggest: z.literal("1").optional() });

export async function GET(request: Request) {
  const parsed = querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!parsed.success) return NextResponse.json({ error: "Aramak için en az 3 karakterlik bir adres girin." }, { status: 422 });
  const suggesting = parsed.data.suggest === "1";
  const limited = await apiRateLimit(request, suggesting ? "geocode-suggest" : "geocode", suggesting ? 24 : 20, suggesting ? 60_000 : 10 * 60_000, { message: "Çok fazla adres araması yaptın. Biraz sonra yeniden dene." });
  if (limited) return limited;
  const supabase = await createRequestClientOptional(request);
  const token = request.headers.get("authorization")?.trim().split(/\s+/)[1];
  const user = supabase ? (await supabase.auth.getUser(token)).data.user : null;
  if (!user) return NextResponse.json({ error: "Konum aramak için oturum açman gerekiyor." }, { status: 401 });

  try {
    const search = suggesting ? suggestTurkeyAddress : searchTurkeyAddress;
    return NextResponse.json({ results: await search(parsed.data.q) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof GeocodingBusyError) return NextResponse.json({ error: "Harita servisi meşgul. Bir saniye sonra tekrar deneyin." }, { status: 429 });
    return NextResponse.json({ error: "Adres şu anda aranamadı. Haritadan konumu elle seçebilirsiniz." }, { status: 502 });
  }
}
