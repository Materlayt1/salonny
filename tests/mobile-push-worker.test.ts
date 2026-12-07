import { afterEach, expect, it, vi } from "vitest";
import worker from "../netlify/functions/mobile-notifications.mjs";

const { rpc, createClient } = vi.hoisted(() => {
  const rpc = vi.fn();
  return { rpc, createClient: vi.fn(() => ({ rpc })) };
});
vi.mock("@supabase/supabase-js", () => ({ createClient }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("keeps the preview idle until the push processor is enabled", async () => {
  vi.stubEnv("MOBILE_PUSH_ENABLED", "0");
  await worker();
  expect(createClient).not.toHaveBeenCalled();
});

it("sends a generic payload and processes Expo tickets and invalid-device receipts", async () => {
  vi.stubEnv("MOBILE_PUSH_ENABLED", "1");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://fixture.supabase.co");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "fixture");
  const expires_at = new Date(Date.now() + 30_000).toISOString();
  rpc.mockResolvedValueOnce({}).mockResolvedValueOnce({ data: [
    { id: "send", expo_token: "ExpoPushToken[example]", expires_at, ticket: null, body: "Özel müşteri verisi" },
    { id: "receipt", expo_token: "ExpoPushToken[removed]", expires_at, ticket: "receipt-id" },
  ] }).mockResolvedValueOnce({});
  const fetchMock = vi.fn(async (url: string, init: RequestInit) =>
    init.method !== "POST" ? new Response(null, { status: 405 }) :
    url.endsWith("/send")
      ? Response.json({ data: [{ status: "ok", id: "ticket-id" }] })
      : Response.json({ data: { "receipt-id": { status: "error", details: { error: "DeviceNotRegistered" } } } }));
  vi.stubGlobal("fetch", fetchMock);

  await worker();

  const sendBody = JSON.parse(String(fetchMock.mock.calls.find(([url]) => url.endsWith("/send"))?.[1].body));
  expect(sendBody).toEqual([{
    to: "ExpoPushToken[example]", title: "Salonny", body: expect.stringMatching(/^Yeni bir bildirimin var/),
    data: { salonnyNotification: true }, channelId: "salonny-updates", sound: "default", ttl: expect.any(Number),
  }]);
  expect(rpc).toHaveBeenNthCalledWith(3, "resolve_mobile_push", {
    p_lease: expect.any(String), p_results: [
      { id: "send", action: "retry", ticket: "ticket-id" },
      { id: "receipt", action: "unregister" },
    ],
  });
});
