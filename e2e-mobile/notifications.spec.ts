import { expect, test } from "@playwright/test";
import type { NotificationItem } from "@salonny/contracts";
import { appointmentId, business, businessId, mockApi, signIn } from "./fixtures";

const notice = (extra: Partial<NotificationItem> = {}): NotificationItem => ({ id: appointmentId, type: "appointment_confirmed", title: "Randevunuz onaylandı", body: "Saç kesimi randevunuz oluşturuldu.", readAt: null, createdAt: new Date().toISOString(), appointmentId, businessId, branchId: business.branchId, ...extra });

const history = (length = 126) => Array.from({ length }, (_, i) => notice({ id: `10000000-0000-4000-8000-${String(i + 1000).padStart(12, "0")}`, createdAt: "2026-10-01T10:00:00.123456Z", title: `Geçmiş bildirim ${String(i + 1).padStart(3, "0")}`, readAt: i % 2 ? null : "2026-10-02T10:00:00Z" }));

test("a waitlist notification opens the mobile offer and accepts it with the current session", async ({ page }) => {
  await mockApi(page, { notifications: [notice({ type: "appointment_waitlist_available", title: "Bekleme listende boş yer var", appointmentId: null })] });
  const entryId = "10000000-0000-4000-8000-000000000991";
  const expiry = new Date(Date.now() + 600_000).toISOString();
  let accepted = false;
  await page.route("http://localhost:3001/api/waitlist", async (route) => {
    const request = route.request();
    const headers = {
      "Access-Control-Allow-Origin": "http://localhost:8082",
      "Access-Control-Allow-Headers": "authorization,content-type",
      "Access-Control-Allow-Methods": "GET,PATCH,OPTIONS",
    };
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (request.method() === "PATCH") {
      expect(request.postDataJSON()).toEqual({ entryId });
      expect(request.headers().authorization).toMatch(/^Bearer /);
      accepted = true;
      return route.fulfill({ headers, json: { accepted } });
    }
    return route.fulfill({ headers, json: { entries: [{
      id: entryId, business_name: business.name, service_name: "Saç kesimi",
      status: accepted ? "accepted" : "offered", offered_starts_at: expiry, offer_expires_at: expiry,
    }] } });
  });
  await signIn(page);
  await page.goto("/notifications");
  await page.getByRole("button", { name: "Bekleme listende boş yer var, okunmadı" }).click();
  await expect(page).toHaveURL(/\/appointments$/);
  await page.getByRole("button", { name: "Teklifi kabul et" }).click();
  await expect(page.getByText("Teklifi kabul ettin. İşletmenin onayı bekleniyor.")).toBeVisible();
  expect(accepted).toBe(true);
});

test("history beyond 100 remains reachable without writes or duplicate cards", async ({ page }) => {
  const writes = await mockApi(page, { notifications: history() });
  await signIn(page); await page.goto("/notifications");
  await expect(page.getByRole("button", { name: "Geçmiş bildirim 126, okunmadı", exact: true })).toBeVisible();
  for (let i = 0; i < 5; i++) {
    const button = page.getByRole("button", { name: "Önceki bildirimleri yükle", exact: true });
    const lowest = 127 - 25 * (i + 1);
    const currentLast = page.getByRole("button", { name: `Geçmiş bildirim ${String(lowest).padStart(3, "0")}${lowest % 2 === 0 ? ", okunmadı" : ""}`, exact: true });
    // FlatList updates estimated off-screen heights while materializing rows.
    // Settle the real last row before ONE click; do not race repeated clicks
    // against the pending request or let the footer move under the pointer.
    await expect(async () => {
      await button.scrollIntoViewIfNeeded();
      await expect(currentLast).toBeVisible({ timeout: 500 });
    }).toPass({ timeout: 5000 });
    const nextPage = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return url.pathname === "/api/notifications" && url.searchParams.has("cursor") && response.status() === 200;
    });
    await button.click();
    const response = await nextPage; await response.finished();
    const result = await response.json();
    expect(result.notifications).toHaveLength(i === 4 ? 1 : 25);
    expect(result.notifications.at(-1).title).toBe(`Geçmiş bildirim ${String(Math.max(1, 127 - 25 * (i + 2))).padStart(3, "0")}`);
  }
  await expect(async () => {
    await page.getByText("Tüm bildirimler gösterildi.", { exact: true }).scrollIntoViewIfNeeded();
    await expect(page.getByRole("button", { name: "Geçmiş bildirim 001", exact: true })).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 5000 });
  await expect(page.getByRole("button", { name: "Geçmiş bildirim 001", exact: true })).toBeVisible();
  await expect(page.getByText("Tüm bildirimler gösterildi.", { exact: true })).toBeVisible();
  expect(writes).toHaveLength(0);
});

test("type and unread filters run on the server, including notices outside page one", async ({ page }) => {
  const notices = history(50); notices[0] = { ...notices[0], title: "Eski kampanya", type: "campaign", readAt: null };
  const urls: string[] = []; page.on("request", (request) => { if (new URL(request.url()).pathname === "/api/notifications") urls.push(request.url()); });
  await mockApi(page, { notifications: notices }); await signIn(page); await page.goto("/notifications");
  await page.getByRole("button", { name: "Kampanya", exact: true }).click();
  await expect(page.getByRole("button", { name: "Eski kampanya, okunmadı", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Yalnız okunmamış", exact: true }).click();
  await expect(page.getByRole("button", { name: "Eski kampanya, okunmadı", exact: true })).toBeVisible();
  expect(urls.some((url) => new URL(url).searchParams.get("kind") === "campaign" && new URL(url).searchParams.get("unread") === "true")).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("failed next page preserves history and offers retry", async ({ page }) => {
  await mockApi(page, { notifications: history(26) });
  let fail = true;
  await page.route("http://localhost:3001/api/notifications?**", async (route) => {
    if (new URL(route.request().url()).searchParams.has("cursor") && fail) return route.fulfill({ status: 503, headers: { "Access-Control-Allow-Origin": "http://localhost:8082" }, json: { error: "Unavailable" } });
    return route.fallback();
  });
  await signIn(page); await page.goto("/notifications");
  await page.getByRole("button", { name: "Önceki bildirimleri yükle", exact: true }).click();
  await expect(page.getByText("Önceki bildirimler alınamadı. Mevcut listen korunuyor.", { exact: true })).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Önceki bildirimleri yeniden dene", exact: true }).click();
  await expect(page.getByRole("button", { name: "Geçmiş bildirim 001", exact: true })).toBeVisible();
});

test("read-all uses the snapshot cutoff and clears the native home badge", async ({ page }) => {
  const writes = await mockApi(page, { notifications: [notice()] }); await signIn(page);
  await expect(page.getByTestId("notification-badge")).toHaveText("1");
  await page.getByRole("button", { name: "Bildirimler", exact: true }).click();
  await page.getByRole("button", { name: "Tümünü okundu işaretle", exact: true }).click();
  await expect(page.getByRole("button", { name: "Randevunuz onaylandı", exact: true })).toBeVisible();
  expect(writes[0].body).toEqual({ before: expect.any(String) });
  await page.goBack(); await expect(page.getByTestId("notification-badge")).toHaveCount(0);
});

test("a notification count outage is not displayed as zero unread", async ({ page }) => {
  await mockApi(page);
  await page.route("http://localhost:3001/api/notifications?summary=1", (route) => route.fulfill({ status: 503, headers: { "Access-Control-Allow-Origin": "http://localhost:8082" }, json: { error: "Unavailable" } }));
  await signIn(page);
  await expect(page.getByLabel("Bildirim sayısı güncellenemedi", { exact: true })).toBeVisible();
  await expect(page.getByTestId("notification-badge")).toHaveCount(0);
});

test("returning to native home and history fetches new notices instead of retaining the old snapshot", async ({ page }) => {
  await mockApi(page);
  let notices = [notice()];
  await page.route("http://localhost:3001/api/notifications?**", async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    const checkedAt = new Date().toISOString();
    const headers = { "Access-Control-Allow-Origin": "http://localhost:8082" };
    return route.fulfill({ headers, json: new URL(route.request().url()).searchParams.has("summary") ? { unreadCount: notices.length, checkedAt } : { notifications: notices, before: checkedAt, unreadCount: notices.length, nextCursor: null } });
  });
  await signIn(page); await expect(page.getByTestId("notification-badge")).toHaveText("1");
  await page.getByRole("button", { name: "Bildirimler", exact: true }).click();
  await expect(page.getByRole("button", { name: "Randevunuz onaylandı, okunmadı", exact: true })).toBeVisible();
  notices = [notice({ id: businessId, title: "Yeni gelen bildirim" }), ...notices];
  await page.goBack(); await expect(page.getByTestId("notification-badge")).toHaveText("2");
  await page.getByRole("button", { name: "Bildirimler", exact: true }).click();
  await expect(page.getByRole("button", { name: "Yeni gelen bildirim, okunmadı", exact: true })).toBeVisible();
});

test("rapid native filter changes cannot render an old slow response", async ({ page }) => {
  await mockApi(page, { notifications: [notice(), notice({ id: businessId, title: "Kampanya haberi", type: "campaign" })] });
  await page.route("http://localhost:3001/api/notifications?**", async (route) => {
    if (new URL(route.request().url()).searchParams.get("kind") === "appointment") await new Promise((resolve) => setTimeout(resolve, 400));
    return route.fallback();
  });
  await signIn(page); await page.goto("/notifications");
  await page.getByRole("button", { name: "Randevu", exact: true }).click();
  await page.getByRole("button", { name: "Kampanya", exact: true }).click();
  await expect(page.getByRole("button", { name: "Kampanya haberi, okunmadı", exact: true })).toBeVisible();
  await page.waitForTimeout(500); // Deliver the intentionally older response.
  await expect(page.getByRole("button", { name: "Randevunuz onaylandı, okunmadı", exact: true })).toHaveCount(0);
});

for (const type of ["appointment_confirmed", "appointment_status_changed", "appointment_cancelled", "appointment_rescheduled"]) {
  test(`${type} opens the regular appointments tab, independently of the read receipt`, async ({ page }) => {
    const writes = await mockApi(page, { notifications: [notice({ type })] });
    await signIn(page); await page.goto("/notifications");
    await page.getByRole("button", { name: "Randevunuz onaylandı, okunmadı", exact: true }).click();
    await expect(page).toHaveURL(/\/appointments$/);
    await expect(page.getByText("Randevularım", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: `${business.name} randevusunu yönet` })).toBeVisible();
    await expect.poll(() => writes.filter((write) => write.path === "/api/notifications").length).toBe(1);
    expect(writes.find((write) => write.path === "/api/notifications")?.body).toEqual({ ids: [appointmentId] });
    expect(writes.find((write) => write.path === "/api/notifications")?.authorization).toMatch(/^Bearer /);
  });
}
test("already-read notifications still open without another write", async ({ page }) => {
  const writes = await mockApi(page, { notifications: [notice({ readAt: new Date().toISOString() })] });
  await signIn(page); await page.goto("/notifications");
  await page.getByRole("button", { name: "Randevunuz onaylandı", exact: true }).click();
  await expect(page).toHaveURL(/\/appointments$/);
  await expect(page.getByText("Randevularım", { exact: true })).toBeVisible();
  expect(writes).toHaveLength(0);
});
test("failed read receipts cannot block appointment navigation or cause modal alerts", async ({ page }) => {
  const dialogs: string[] = []; page.on("dialog", async (dialog) => { dialogs.push(dialog.message()); await dialog.dismiss(); });
  const writes = await mockApi(page, { notifications: [notice()], notificationReadFailure: true });
  await signIn(page); await page.goto("/notifications");
  await page.getByRole("button", { name: "Randevunuz onaylandı, okunmadı" }).click();
  await expect(page).toHaveURL(/\/appointments$/);
  await expect(page.getByText("Randevularım", { exact: true })).toBeVisible();
  await expect.poll(() => writes.length).toBe(1); expect(dialogs).toEqual([]);
});
test("old notices without a relationship open the appointments list", async ({ page }) => {
  await mockApi(page, { notifications: [notice({ type: undefined, appointmentId: undefined, businessId: undefined, branchId: undefined })] });
  await signIn(page); await page.goto("/notifications"); await page.getByRole("button", { name: "Randevunuz onaylandı, okunmadı" }).click();
  await expect(page).toHaveURL(/\/appointments$/); await expect(page.getByText("Randevularım", { exact: true })).toBeVisible();
});
test("stale appointment references still open the regular list without a missing-detail screen", async ({ page }) => {
  const missingId = "10000000-0000-4000-8000-000000000099";
  await mockApi(page, { notifications: [notice({ appointmentId: missingId })] });
  await signIn(page); await page.goto("/notifications"); await page.getByRole("button", { name: "Randevunuz onaylandı, okunmadı" }).click();
  await expect(page).toHaveURL(/\/appointments$/); await expect(page.getByText("Randevularım", { exact: true })).toBeVisible();
  await expect(page.getByText("Randevu bulunamadı", { exact: true })).toHaveCount(0);
});
for (const type of ["new_appointment", "appointment_cancelled_by_customer", "appointment_rescheduled_by_customer"]) {
  test(`${type} opens the full staff appointment list with explicit business and branch scope`, async ({ page }) => {
    const requests: string[] = [];
    page.on("request", (req) => { if (new URL(req.url()).pathname === "/api/business-management/appointments") requests.push(req.url()); });
    await mockApi(page, { businessAccount: true, notifications: [notice({ type })] });
    await signIn(page); await page.goto("/notifications"); await page.getByRole("button", { name: "Randevunuz onaylandı, okunmadı" }).click();
    await expect(page).toHaveURL(/\/manage\/appointments\?/);
    await expect(page.getByText("Randevular", { exact: true })).toBeVisible();
    await expect(page.getByText("Bildirimdeki randevu", { exact: true })).toHaveCount(0);
    await expect.poll(() => requests.length).toBeGreaterThan(0);
    const params = new URL(requests.at(-1)!).searchParams;
    expect(params.get("businessId")).toBe(businessId); expect(params.get("branchId")).toBe(business.branchId); expect(params.has("appointmentId")).toBe(false);
  });
}
test("campaign notices stay native and open the related business", async ({ page }) => {
  const writes = await mockApi(page, { notifications: [notice({ type: "campaign", appointmentId: null, businessSlug: business.slug, title: "Yeni indirim" })] });
  await signIn(page); await page.goto("/notifications"); await page.getByRole("button", { name: "Yeni indirim, okunmadı" }).click();
  await expect(page).toHaveURL(new RegExp(`/business/${business.slug}$`)); await expect(page.getByRole("button", { name: "Randevu al", exact: true }).first()).toBeVisible();
  expect(writes.every((write) => write.path === "/api/notifications")).toBe(true);
});

for (const branchId of ["10000000-0000-4000-8000-000000000088", null]) {
  test(`a retained management stack switches to the notification business, branch=${branchId}`, async ({ page }) => {
    const secondBusinessId = "10000000-0000-4000-8000-000000000077";
    const secondBranchId = "10000000-0000-4000-8000-000000000088";
    const requests: string[] = [];
    await mockApi(page, { businessAccount: true, notifications: [notice({ type: "new_appointment", businessId: secondBusinessId, branchId })] });
    await page.route("http://localhost:3001/api/business-management/context?**", async (route) => {
      const headers = { "Access-Control-Allow-Origin": "http://localhost:8082", "Access-Control-Allow-Headers": "authorization,content-type", "Access-Control-Allow-Methods": "GET,OPTIONS" };
      if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers });
      const second = new URL(route.request().url()).searchParams.get("businessId") === secondBusinessId;
      const selected = second ? { ...business, id: secondBusinessId, name: "İkinci test işletmesi" } : business;
      const selectedBranch = { id: second ? secondBranchId : business.branchId, name: second ? "İkinci merkez" : "Merkez" };
      return route.fulfill({ headers, json: { business: selected, businesses: [business, { id: secondBusinessId, name: "İkinci test işletmesi" }], branch: selectedBranch, branches: [selectedBranch], role: "OWNER", permissions: { calendar: true, customers: true, campaigns: true, inventory: true, reports: true, operations: true }, financialVisibility: true, customerVisibility: "all", person: "Test yönetici" } });
    });
    page.on("request", (req) => { if (new URL(req.url()).pathname === "/api/business-management/appointments") requests.push(req.url()); });
    await signIn(page); await page.goto(`/manage/appointments?businessId=${businessId}&branchId=${business.branchId}`);
    await page.getByRole("button", { name: "Bildirimler", exact: true }).click();
    await page.getByRole("button", { name: "Randevunuz onaylandı, okunmadı" }).click();
    await expect(page.getByText("İkinci test işletmesi", { exact: true })).toBeVisible();
    await expect.poll(() => requests.some((url) => new URL(url).searchParams.get("businessId") === secondBusinessId)).toBe(true);
    const params = new URL(requests.at(-1)!).searchParams;
    expect(params.get("businessId")).toBe(secondBusinessId); expect(params.get("branchId")).toBe(secondBranchId); expect(params.has("appointmentId")).toBe(false);
  });
}

test("new review notices open the native review list, including moderation status", async ({ page }) => {
  const writes = await mockApi(page, { businessAccount: true, notifications: [notice({ type: "new_review", title: "Yeni doğrulanmış değerlendirme" })] });
  await signIn(page); await page.goto("/notifications");
  await expect(page.getByText("Değerlendirmelere git", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Yeni doğrulanmış değerlendirme, okunmadı" }).click();
  await expect(page).toHaveURL(/\/manage\/reviews\?/);
  await expect(page.getByText("Değerlendirmeler", { exact: true })).toBeVisible();
  await expect(page.getByText("Kontrollü müşteri değerlendirmesi", { exact: true })).toBeVisible();
  await expect(page.getByText("İncelemede", { exact: true })).toBeVisible();
  expect(writes.every((write) => write.path === "/api/notifications")).toBe(true);
});

test("long notification content stays inside the mobile viewport", async ({ page }) => {
  await mockApi(page, { notifications: [notice({ title: "Randevunuzun yeni tarihi ve saati işletme tarafından güncellendi", body: "Uzun bildirim açıklaması. ".repeat(16) })] });
  await signIn(page); await page.goto("/notifications");
  await expect(page.getByText("Randevularıma git", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("notification list and regular appointments tab have a readable mobile layout", async ({ page }, testInfo) => {
  await mockApi(page, { notifications: [notice(), notice({ id: business.branchId, type: "new_review", title: "Yeni doğrulanmış değerlendirme", body: "5 yıldızlı bir değerlendirme aldınız.", readAt: new Date().toISOString() }), notice({ id: businessId, type: "campaign", title: "İşletmenden yeni kampanya", body: "Güncel fırsatları inceleyebilirsin.", businessSlug: business.slug, appointmentId: null })] });
  await signIn(page); await page.goto("/notifications");
  const card = page.getByRole("button", { name: "Randevunuz onaylandı, okunmadı", exact: true });
  await expect(card).toBeVisible();
  const box = await card.boundingBox();
  expect(box?.x).toBeGreaterThanOrEqual(16); expect(box?.width).toBeLessThanOrEqual(358);
  await page.screenshot({ path: testInfo.outputPath("notifications.png"), fullPage: true });
  await card.click(); await expect(page).toHaveURL(/\/appointments$/);
  await expect(page.getByRole("button", { name: `${business.name} randevusunu yönet` })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("appointments.png"), fullPage: true });
});
