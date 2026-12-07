import { expect, it, vi } from "vitest";
import { GET } from "@/app/api/account-deletion/route";

const { mockClient, mockRead } = vi.hoisted(() => ({ mockClient: vi.fn(), mockRead: vi.fn() }));
vi.mock("@/lib/supabase/request", () => ({ createRequestClientOptional: mockClient }));
vi.mock("@/lib/account-deletion", () => ({ readAccountDeletion: mockRead }));
vi.mock("@/lib/api-security", () => ({ apiRateLimit: vi.fn().mockResolvedValue(null) }));

it("returns status only for the verified caller and prevents caching", async () => {
  const request = new Request("http://fixture.test/api/account-deletion?userId=another-user");
  mockClient.mockResolvedValueOnce(null);
  expect((await GET(request)).status).toBe(401);
  expect(mockRead).not.toHaveBeenCalled();

  const client = { auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: "actual-caller" } } }) } };
  mockClient.mockResolvedValueOnce(client);
  mockRead.mockResolvedValueOnce({ id: "receipt", status: "processing" });
  const result = await GET(request);
  expect(result.headers.get("cache-control")).toBe("private, no-store");
  expect(await result.json()).toEqual({ request: { id: "receipt", status: "processing" } });
  expect(mockRead).toHaveBeenCalledWith(client, "actual-caller");
});
