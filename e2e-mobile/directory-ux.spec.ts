import { expect, test } from "@playwright/test";
import { business, mockApi } from "./fixtures";
test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });

test("filter drafts only change results when applied and reset is actionable", async ({ page }) => {
  await mockApi(page);
  const queries: URL[] = []; page.on("request", (request) => { if (new URL(request.url()).pathname === "/api/businesses") queries.push(new URL(request.url())); });
  await page.goto("/discover");
  await expect(page.getByText("1 sonuç", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Filtreler", exact: true }).click();
  const sheet = page.getByTestId("business-filter-sheet");
  await sheet.getByLabel("Şehir filtresi").fill(" İzmir ");
  await sheet.getByRole("button", { name: "Kuaför", exact: true }).click();
  await sheet.getByRole("button", { name: "Uygun fiyat", exact: true }).click();
  await sheet.getByLabel("Yalnız şu an açık işletmeler").check();
  expect(queries.some((query) => query.searchParams.has("city"))).toBe(false);
  await sheet.getByRole("button", { name: "Filtreleri uygula" }).click();
  await expect(page.getByRole("button", { name: "Filtreler, 4 etkin", exact: true })).toBeVisible();
  await expect.poll(() => queries.some((query) => query.searchParams.get("city") === "İzmir" && query.searchParams.get("category") === "kuafor" && query.searchParams.get("sort") === "price" && query.searchParams.get("open") === "1")).toBe(true);
  await page.getByRole("button", { name: "Temizle", exact: true }).click();
  await expect(page.getByRole("button", { name: "Filtreler", exact: true })).toBeVisible();
  // Reset may reuse the fresh unfiltered query cache, without another network request.
  await page.getByRole("button", { name: "Filtreler", exact: true }).click();
  await expect(sheet.getByLabel("Şehir filtresi")).toHaveValue("");
  await expect(sheet.getByRole("button", { name: "Önerilen", exact: true }).getByText("Önerilen", { exact: true })).toHaveCSS("color", "rgb(255, 255, 255)");
  await expect(sheet.getByLabel("Yalnız şu an açık işletmeler")).not.toBeChecked();
});

test("closing filters discards drafts and narrow sheet stays in bounds", async ({ page }) => {
  await mockApi(page); await page.goto("/discover");
  await page.getByRole("button", { name: "Filtreler", exact: true }).click();
  await page.setViewportSize({ width: 320, height: 844 });
  const sheet = page.getByTestId("business-filter-sheet");
  await sheet.getByLabel("Şehir filtresi").fill("Ankara");
  const box = await sheet.boundingBox(); expect(box!.x).toBeGreaterThanOrEqual(0); expect(box!.x + box!.width).toBeLessThanOrEqual(320);
  await sheet.getByRole("button", { name: "Filtreleri kapat", exact: true }).click();
  await page.getByRole("button", { name: "Filtreler", exact: true }).click();
  await expect(sheet.getByLabel("Şehir filtresi")).toHaveValue("");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(sheet.getByRole("button", { name: "Filtreleri uygula", exact: true })).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: "artifacts/mobile-native-filters.jpg", type: "jpeg", quality: 95 });
});

test("empty discovery has a direct way back to real results", async ({ page }) => {
  await mockApi(page, { emptyDirectory: true }); await page.goto("/discover");
  await page.getByRole("button", { name: "Filtreler", exact: true }).click();
  await page.getByLabel("Şehir filtresi").fill("Ankara");
  await page.getByRole("button", { name: "Filtreleri uygula", exact: true }).click();
  await expect(page.getByText("Sonuç bulunamadı", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Filtreleri temizle", exact: true }).click();
  await expect(page.getByRole("button", { name: "Test salonu işletmesini aç", exact: true })).toBeVisible();
});

test("discovery toolbar remains available after scrolling", async ({ page }) => {
  await mockApi(page); await page.goto("/discover?map=1");
  await expect(page.getByRole("button", { name: "Test salonu işletmesini aç", exact: true })).toBeAttached();
  await page.getByRole("button", { name: "Test salonu işletmesini aç", exact: true }).scrollIntoViewIfNeeded();
  await expect(page.getByRole("button", { name: "Filtreler", exact: true })).toBeInViewport();
  await expect(page.getByLabel("İşletme veya hizmet ara")).toBeInViewport();
});

test("cards keep the time shortcut compact and tappable beside the price at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await mockApi(page);
  await page.goto("/discover?map=0");
  const favorite = page.getByRole("button", { name: "Test salonu favorilere ekle", exact: true });
  await favorite.scrollIntoViewIfNeeded();
  const favoriteBox = (await favorite.boundingBox())!;
  expect(favoriteBox.width).toBeGreaterThanOrEqual(48);
  expect(favoriteBox.height).toBeGreaterThanOrEqual(48);
  await expect(page.getByText("Bornova", { exact: true })).toHaveCSS("font-size", "12px");
  await expect(page.getByTestId("business-card-photo")).toHaveCount(0);

  const shortcut = page.getByRole("button", { name: "Test salonu için saat seç", exact: true });
  await expect(shortcut).toHaveText("Saat seç");
  const buttonBox = (await shortcut.boundingBox())!;
  const cardBox = (await page.getByRole("button", { name: "Test salonu işletmesini aç", exact: true }).boundingBox())!;
  const priceBox = (await page.getByText(/^400\s*₺\+$/).boundingBox())!;
  expect(buttonBox.height).toBeGreaterThanOrEqual(44);
  expect(buttonBox.width).toBeLessThan(cardBox.width / 2);
  expect(buttonBox.x).toBeGreaterThan(priceBox.x + priceBox.width);
  expect(buttonBox.x + buttonBox.width).toBeLessThanOrEqual(cardBox.x + cardBox.width);
  expect(priceBox.y + priceBox.height / 2).toBeCloseTo(buttonBox.y + buttonBox.height / 2, 0);
});

test("the first uploaded photo appears behind card details and keeps the booking shortcut tappable", async ({ page }) => {
  const photoPath = "/recovered/gogo-varol.webp";
  await mockApi(page);
  await page.route("http://localhost:3001/api/businesses?**", (route) => route.fulfill({
    headers: { "Access-Control-Allow-Origin": "*" },
    json: { businesses: [{ ...business, cardPhoto: photoPath, employees: [] }], total: 1, hasMore: false },
  }));
  const photoLoaded = page.waitForResponse((response) => response.url().endsWith(photoPath) && response.ok());
  await page.goto("/discover?map=0");
  await photoLoaded;
  await expect(page.getByTestId("business-card-photo")).toBeVisible();
  await page.getByRole("button", { name: "Test salonu için saat seç" }).click();
  await expect(page.getByRole("heading", { name: "Sana uygun saati seç" })).toBeVisible();
});

test("loading results uses honest static card placeholders", async ({ page }) => {
  await mockApi(page, { delayedDirectory: true }); await page.goto("/discover");
  await expect(page.getByTestId("business-list-skeleton")).toBeVisible();
  await expect(page.getByRole("button", { name: "Test salonu işletmesini aç", exact: true })).toBeAttached();
  await expect(page.getByTestId("business-list-skeleton")).toHaveCount(0);
});
