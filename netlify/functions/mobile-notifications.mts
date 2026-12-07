import { createClient } from "@supabase/supabase-js";

export const config = { schedule: "* * * * *" };

type Job = { id: string; expo_token: string; ticket: string | null; expires_at: string };
type Result = { id: string; action: "retry" | "finish" | "unregister"; ticket?: string };
type ExpoResult = { status?: string; id?: string; details?: { error?: string } };

async function expoRequest(path: "send" | "getReceipts", body: unknown) {
  const token = process.env.EXPO_PUSH_ACCESS_TOKEN;
  const response = await fetch(`https://exp.host/--/api/v2/push/${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    signal: AbortSignal.timeout(8_000),
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Expo push HTTP ${response.status}`);
  return (await response.json()).data as unknown;
}

function outcome(id: string, value: ExpoResult | undefined, isReceipt: boolean): Result {
  if (value?.status === "ok") {
    if (isReceipt) return { id, action: "finish" };
    if (typeof value.id === "string" && value.id) return { id, action: "retry", ticket: value.id };
  }
  switch (value?.details?.error) {
    case "DeviceNotRegistered":
      return { id, action: "unregister" };
    case "MessageTooBig":
    case "MismatchSenderId":
    case "InvalidCredentials":
      console.error("Expo push rejected", value.details.error);
      return { id, action: "finish" };
    default:
      return { id, action: "retry" };
  }
}

async function send(jobs: Job[]): Promise<Result[]> {
  const now = Date.now();
  const ready = jobs.filter((job) => Date.parse(job.expires_at) > now);
  const expired: Result[] = jobs.filter((job) => Date.parse(job.expires_at) <= now)
    .map((job) => ({ id: job.id, action: "finish" }));
  if (!ready.length) return expired;
  const data = await expoRequest("send", ready.map((job) => ({
    to: job.expo_token,
    title: "Salonny",
    body: "Yeni bir bildirimin var. Ayrıntıları Salonny’de aç.",
    data: { salonnyNotification: true },
    channelId: "salonny-updates",
    sound: "default",
    ttl: Math.max(1, Math.ceil((Date.parse(job.expires_at) - now) / 1000)),
  })));
  if (!Array.isArray(data) || data.length !== ready.length) {
    throw new Error("Invalid Expo push ticket response");
  }
  return [...expired, ...ready.map((job, index) => outcome(job.id, data[index] as ExpoResult, false))];
}

async function readReceipts(jobs: Job[]): Promise<Result[]> {
  if (!jobs.length) return [];
  const data = await expoRequest("getReceipts", { ids: jobs.map((job) => job.ticket) }) as Record<string, ExpoResult> | null;
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Invalid Expo push receipt response");
  }
  return jobs.map((job) => outcome(job.id, data[job.ticket!], true));
}

export default async function mobileNotifications() {
  if (process.env.MOBILE_PUSH_ENABLED !== "1") return;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Push database credentials are missing");

  const db = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(5_000) }) },
  });
  const maintenance = await db.rpc("maintain_mobile_push");
  if (maintenance.error) throw new Error(`Push maintenance failed (${maintenance.error.code})`);

  const lease = crypto.randomUUID();
  const claimed = await db.rpc("claim_mobile_push", { p_lease: lease, p_limit: 100 });
  if (claimed.error) throw new Error(`Push queue claim failed (${claimed.error.code})`);
  const jobs = (claimed.data ?? []) as Job[];
  if (!jobs.length) return;

  const pending = jobs.filter((job) => !job.ticket);
  const accepted = jobs.filter((job) => job.ticket);
  const batches = await Promise.allSettled([send(pending), readReceipts(accepted)]);
  const results = [pending, accepted].flatMap((batch, index): Result[] => {
    const result = batches[index];
    if (result.status === "fulfilled") return result.value;
    console.error("Expo push request failed", index === 0 ? "send" : "receipt");
    return batch.map((job) => ({ id: job.id, action: "retry" }));
  });
  const saved = await db.rpc("resolve_mobile_push", { p_lease: lease, p_results: results });
  if (saved.error) throw new Error(`Push queue result failed (${saved.error.code})`);
}
