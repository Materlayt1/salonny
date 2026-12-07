import { NextResponse } from "next/server";
import { z } from "zod";
import { apiRateLimit, readBoundedJson } from "@/lib/api-security";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createRequestClientOptional } from "@/lib/supabase/request";

const removeSchema = z.object({ installationId: z.uuid() }).strict();
const registerSchema = removeSchema.extend({
  platform: z.enum(["android", "ios"]),
  token: z.string().regex(/^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{8,200}\]$/),
});
const reply = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

async function changeDevice(request: Request, enable: boolean) {
  try {
    if (!/^Bearer [^\s,]+$/i.test(request.headers.get("authorization") ?? "")) {
      return reply({ error: "Giriş yapmalısın." }, 401);
    }
    const limit = await apiRateLimit(request, "mobile-push-device", 40, 60_000);
    if (limit) return limit;
    const body = await readBoundedJson(request, 2048);
    if (!body.ok) return body.response;
    const parsed = (enable ? registerSchema : removeSchema).safeParse(body.value);
    if (!parsed.success) return reply({ error: "Cihaz kaydı geçersiz." }, 422);
    const client = await createRequestClientOptional(request);
    if (!client) return reply({ error: "Giriş yapmalısın." }, 401);
    const auth = await client.auth.getUser();
    if (auth.error && (auth.error.status === undefined || auth.error.status === 429 || auth.error.status >= 500)) {
      throw auth.error;
    }
    if (!auth.data.user) return reply({ error: "Giriş yapmalısın." }, 401);
    if (enable && process.env.MOBILE_PUSH_ENABLED !== "1") {
      return reply({ error: "Telefon bildirimleri şu anda kullanılamıyor." }, 503);
    }
    const { error } = await createAdminSupabaseClient().rpc("set_mobile_push_device", {
      p_user: auth.data.user.id,
      p_installation: parsed.data.installationId,
      p_token: "token" in parsed.data ? parsed.data.token : null,
      p_platform: "platform" in parsed.data ? parsed.data.platform : null,
    });
    if (error?.code === "42501") return reply({ error: "Bu hesap için cihaz bildirimi açılamıyor." }, 403);
    if (error) throw error;
    return reply({ enabled: enable });
  } catch {
    return reply({ error: "Bildirim tercihi kaydedilemedi. Tekrar dene." }, 503);
  }
}

export async function POST(request: Request) {
  return changeDevice(request, true);
}

export async function DELETE(request: Request) {
  return changeDevice(request, false);
}
