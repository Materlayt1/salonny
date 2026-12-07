import { expect, test } from "@playwright/test";
import { business, mockApi, signIn } from "./fixtures";

test("static home protects typed searches until event handlers are ready", async ({ page }) => {
  const response = await page.request.get("/");
  expect(await response.text()).toMatch(/<input(?=[^>]*aria-label="Hizmet, işletme veya kategori ara")(?=[^>]*readonly)[^>]*>/i);
  await mockApi(page); await page.goto("/");
  await page.getByLabel("Hizmet, işletme veya kategori ara").fill("Kesim");
  await page.getByRole("button", { name: "Ara", exact: true }).click();
  await expect(page).toHaveURL(/q=Kesim/);
  await expect(page.getByLabel("İşletme veya hizmet ara")).toHaveValue("Kesim");
});

test("price shortcut selects the global price filter", async ({ page }) => {
  await mockApi(page); await page.goto("/");
  const priceRequest = page.waitForRequest((request) => request.url().includes("/api/businesses?") && new URL(request.url()).searchParams.get("sort") === "price");
  await page.getByRole("button", { name: "Uygun fiyat", exact: true }).first().click();
  await expect(page).toHaveURL(/sort=price/);
  await priceRequest;
});

test("nearby uses an explicitly requested, approximate synthetic location", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 38.4237, longitude: 27.1428 });
  await page.addInitScript(() => Object.defineProperty(navigator, "permissions", { configurable: true, value: undefined }));
  await mockApi(page);
  const queries: URL[] = [];
  page.on("request", (request) => { if (request.url().includes("/api/businesses?")) queries.push(new URL(request.url())); });
  await page.goto("/discover?nearby=1");
  expect(queries.some((query) => query.searchParams.has("lat"))).toBe(false);
  await page.getByRole("button", { name: "Konumumu kullan", exact: true }).click();
  await expect.poll(() => queries.some((query) => query.searchParams.get("sort") === "nearest")).toBeTruthy();
  const located = queries.find((query) => query.searchParams.get("sort") === "nearest")!;
  expect(located.searchParams.get("lat")).toBe("38.42"); expect(located.searchParams.get("lng")).toBe("27.14");
  await page.getByText("Harita", { exact: true }).click();
  await expect(page.getByRole("img", { name: "Yaklaşık konumun" })).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Konumumu aç", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Konumumu aç", exact: true }).click();
  await page.getByRole("button", { name: "Konumu kapat", exact: true }).click();
  await expect(page.getByRole("button", { name: "En yakın", exact: true })).toHaveCount(0);
  await page.goto("/"); await page.reload();
  await expect(page.getByRole("button", { name: "Konumumu aç", exact: true })).toBeVisible();
});

test("denied location keeps manual discovery and filters available", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "geolocation", { value: {
      getCurrentPosition: (_success: unknown, denied: (error: { code: number }) => void) => denied({ code: 1 }),
    } });
  });
  await mockApi(page);
  await page.goto("/discover?nearby=1");
  await page.getByRole("button", { name: "Konumumu kullan", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Tarayıcı konum izni kapalı");
  await expect(page.getByRole("button", { name: "Test salonu işletmesini aç", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Şehir seçimi:/ })).toBeEnabled();
});

test("a restored location switches to nearest even when the first render has no coordinates", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 38.4237, longitude: 27.1428 });
  await page.addInitScript(() => {
    localStorage.setItem("salonny.location.opt-in.v1", "1");
    localStorage.setItem("salonny.browse-area.v1", "auto");
    const getPosition = navigator.geolocation.getCurrentPosition.bind(navigator.geolocation);
    navigator.geolocation.getCurrentPosition = (success, error, options) => {
      getPosition((position) => {
        (window as Window & { releaseNearby?: () => void }).releaseNearby = () => success(position);
      }, error, options);
    };
  });
  await mockApi(page);
  await page.goto("/discover?nearby=1");
  await expect.poll(() => page.evaluate(() => Boolean((window as Window & { releaseNearby?: () => void }).releaseNearby))).toBe(true);
  const nearest = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return url.pathname === "/api/businesses" && url.searchParams.get("sort") === "nearest" && url.searchParams.get("radius") === "25";
  });
  await page.evaluate(() => (window as Window & { releaseNearby?: () => void }).releaseNearby?.());
  await nearest;
  await expect(page.getByRole("button", { name: "Konumu kapat", exact: true })).toBeVisible();
});

test("category tiles show prices from listed services and open the matching directory", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 820 });
  await mockApi(page);
  await page.route("http://localhost:3001/api/categories", (route) => route.fulfill({
    headers: { "Access-Control-Allow-Origin": "*" },
    json: { categories: [{ id: "kuafor", name: "Kuaför", icon: "scissors", color: "#EEEAFE" }, { id: "nail", name: "Nail", icon: "hand", color: "#EFE5FF" }] },
  }));
  await page.goto("/");
  const hair = page.getByRole("button", { name: "Kuaför kategorisini keşfet" });
  const nail = page.getByRole("button", { name: "Nail kategorisini keşfet" });
  await expect(hair).toContainText("₺400’den");
  await expect(nail).toContainText("İşletmeleri gör");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await hair.click();
  await expect(page).toHaveURL(/category=kuafor/);
});

test("map loading is opt-in and list navigation remains available", async ({ page }) => {
  await mockApi(page); await page.goto("/");
  await expect(page.getByTestId("business-map")).toHaveCount(0);
  await page.getByRole("button", { name: "Haritayı aç", exact: true }).click();
  await expect(page.getByTestId("business-map")).toBeVisible();
  await page.getByRole("button", { name: "Haritada keşfet", exact: true }).click();
  await expect(page).toHaveURL(/map=1/);
  await expect(page.getByRole("textbox", { name: "İşletme veya hizmet ara", exact: true })).toBeVisible();
  const result = page.getByRole("button", { name: "Test salonu işletmesini aç", exact: true });
  await expect(result).toHaveCount(1);
  await expect(result).toBeVisible();
});

test("the Discover tab opens the map without a deep link and keeps the list control in view", async ({ page }) => {
  await mockApi(page);
  const recommendedLimits: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === "/api/businesses" && url.searchParams.get("sort") === "recommended") {
      recommendedLimits.push(url.searchParams.get("limit") ?? "");
    }
  });

  await page.goto("/");
  await expect(page.getByRole("button", { name: "İşletmeleri haritada gör", exact: true })).toBeInViewport();
  await expect(page.getByRole("button", { name: "Test salonu işletmesini aç", exact: true }).first()).toBeAttached();
  expect(recommendedLimits).toEqual(["12"]);

  await page.getByRole("tab", { name: "Keşfet", exact: true }).click();
  await expect(page).toHaveURL(/\/discover$/);
  const map = page.getByTestId("business-map");
  await expect(map).toBeInViewport();
  await expect(map.getByRole("button", { name: "Test salonu, Bornova işletmesini seç" })).toBeVisible();
  const list = page.getByText("Liste", { exact: true });
  await expect(list).toBeInViewport();
  await list.click();
  await expect(map).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Test salonu işletmesini aç", exact: true })).toBeVisible();
  expect(recommendedLimits).toEqual(["12"]);
  await page.getByRole("tab", { name: "Ana Sayfa", exact: true }).click();
  await page.getByRole("button", { name: "İşletmeleri haritada gör", exact: true }).click();
  await expect(page).toHaveURL(/map=1/);
  await expect(map).toBeInViewport();
});

test("the first listing loads before home extras and also supplies Discover", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await mockApi(page);
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const requests: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === "/api/businesses") requests.push(url.searchParams.get("sort") ?? "recommended");
    if (url.pathname === "/api/home-highlights") requests.push("highlights");
  });
  await page.route("**/api/businesses?*", async (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.get("sort") !== "recommended") return route.fallback();
    await gate;
    return route.fulfill({ headers: { "Access-Control-Allow-Origin": "*" }, json: { businesses: [business], total: 1, hasMore: false } });
  });

  try {
    await page.goto("/");
    await expect.poll(() => requests).toEqual(["recommended"]);
    await expect(page.getByRole("button", { name: "Test salonu işletmesini aç", exact: true })).toHaveCount(0);
  } finally { release(); }

  await expect(page.getByRole("button", { name: "Test salonu işletmesini aç", exact: true }).first()).toBeVisible();
  await expect.poll(() => requests).toEqual(expect.arrayContaining(["newest", "highlights"]));
  await page.getByRole("tab", { name: "Keşfet", exact: true }).click();
  await expect(page.getByTestId("business-map")).toBeVisible();
  await expect(page.getByRole("button", { name: "Test salonu işletmesini aç", exact: true })).toBeVisible();
  expect(requests.filter((sort) => sort === "recommended")).toHaveLength(1);
  expect(requests).not.toContain("rating");
});

test("map failure keeps the business list available and can recover", async ({ page, context }) => {
  await mockApi(page);
  await page.goto("/discover?map=1");
  const map = page.getByTestId("business-map");
  const pin = map.getByRole("button", { name: "Test salonu, Bornova işletmesini seç", exact: true });
  await expect(pin).toBeVisible({ timeout: 30_000 });
  await context.setOffline(true);
  await expect(map.getByRole("alert")).toContainText("Harita yüklenemedi");
  await expect(page.getByRole("button", { name: "Test salonu işletmesini aç", exact: true })).toBeAttached();
  await context.setOffline(false);
  const tilesRestored = page.waitForResponse((response) => response.url().startsWith("https://tile.openstreetmap.org/") && response.ok());
  await map.getByRole("button", { name: "Haritayı tekrar yükle" }).click();
  await tilesRestored;
  await expect(pin).toBeVisible();
  await expect(map.getByRole("alert")).toHaveCount(0, { timeout: 15_000 });
});

test("privacy and terms open as native readers instead of external pages", async ({ page, context }) => {
  await mockApi(page); await signIn(page); await page.goto("/profile");
  await page.getByRole("button", { name: /Gizlilik politikası/ }).click();
  await expect(page.getByText("Test hukuki metin içeriği.", { exact: true })).toBeVisible();
  expect(context.pages()).toHaveLength(1);
  await page.getByRole("button", { name: "Metni kapat" }).click();
  await expect(page.getByText("Test hukuki metin içeriği.", { exact: true })).toHaveCount(0);
});

test("direct shared map URLs hydrate without errors and pins open a real business card", async ({ page }) => {
  const errors: string[] = []; page.on("pageerror", (error) => errors.push(error.message));
  await mockApi(page); await page.goto("/discover?map=1");
  await expect(page.getByTestId("business-map")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("button", { name: "Test salonu, Bornova işletmesini seç", exact: true })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Test salonu, Bornova işletmesini seç", exact: true }).click();
  await expect(page.getByRole("button", { name: "Test salonu işletmesini aç", exact: true })).toHaveCount(2);
  expect(errors).toEqual([]);
});
