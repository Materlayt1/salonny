import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/geocode/route";
import { createRequestClientOptional } from "@/lib/supabase/request";

vi.mock("@/lib/api-security", () => ({ apiRateLimit: vi.fn(async () => null) }));
vi.mock("@/lib/supabase/request", () => ({ createRequestClientOptional: vi.fn() }));

const token = "fixture-access-token";
const getUser = vi.fn();
const provider = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", provider);
  vi.stubEnv("GEOCODING_SUGGEST_URL", "https://suggestions.example");
  getUser.mockResolvedValue({ data: { user: { id: "fixture-user" } } });
  vi.mocked(createRequestClientOptional).mockResolvedValue({ auth: { getUser } } as unknown as NonNullable<Awaited<ReturnType<typeof createRequestClientOptional>>>);
});

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

function request(query: string) {
  return new Request(`https://salonny.example/api/geocode?${new URLSearchParams({ q: query, suggest: "1" })}`, { headers: { Authorization: `Bearer ${token}` } });
}

describe("address suggestions", () => {
  it("normalizes Turkish street, district and province fields for both clients", async () => {
    const street = { geometry: { coordinates: [27.212, 38.455] }, properties: { osm_type: "W", osm_id: 123, name: "Mustafa Kemal Caddesi", district: "Kazımdirik", city: "Bornova", state: "İzmir", countrycode: "TR", postcode: "35100" } };
    provider.mockResolvedValueOnce(Response.json({ features: [street, street, { ...street, properties: { ...street.properties, countrycode: "GR" } }] }));
    const response = await GET(request("Mustafa Kemal Caddesi Bornova"));
    expect(getUser).toHaveBeenCalledWith(token);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ results: [{ id: "W:123:27.212:38.455", label: "Mustafa Kemal Caddesi, Kazımdirik, Bornova, İzmir", addressLine: "Mustafa Kemal Caddesi", district: "Bornova", city: "İzmir", postalCode: "35100", latitude: 38.455, longitude: 27.212 }] });
    const url = new URL(String(provider.mock.calls[0][0]));
    expect(url.hostname).toBe("suggestions.example");
    expect(url.searchParams.get("countrycode")).toBe("TR");
  });

  it("does not send incomplete or unauthenticated queries to the provider", async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    expect((await GET(request("Bo"))).status).toBe(422);
    expect((await GET(request("Bornova"))).status).toBe(401);
    expect(provider).not.toHaveBeenCalled();
  });
});
