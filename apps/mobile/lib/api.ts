import type {
  AccountDeletionStatus,
  Business,
  Category,
  CustomerAppointment,
  CustomerBookingPolicy,
  MarketplacePage,
  NotificationFilters,
  SessionSummary,
} from "@salonny/contracts";
import { absoluteAssetUrl, config } from "@/lib/config";
import { defaultNotificationFilters, notificationQuery, parseNotificationPage, parseNotificationSummary, validNotificationTime } from "@salonny/contracts";

type ApiErrorPayload = { error?: string; code?: string };

type ParsedApiResponse = { ok: boolean; status: number; body: unknown };
type DirectoryPrefetch = { path: string; startedAt: number; response: Promise<ParsedApiResponse | null> };
type DirectoryWindow = Window & { salonnyDirectoryPrefetch?: DirectoryPrefetch };

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
  }
}

function readResponse<T>({ ok, status, body }: ParsedApiResponse): T {
  const payload = body as T & ApiErrorPayload;
  if (!ok) throw new ApiError(payload?.error ?? "İşlem tamamlanamadı.", status, payload?.code);
  return payload;
}

export async function requestJson<T>(
  path: string,
  init: RequestInit = {},
  accessToken?: string,
): Promise<T> {
  if (!config.apiUrl) throw new ApiError("Uygulamanın API adresi yapılandırılmamış.", 503);
  const cancellation = new AbortController();
  const abort = () => cancellation.abort();
  const timeout = setTimeout(abort, 12_000);
  init.signal?.addEventListener("abort", abort, { once: true });
  if (init.signal?.aborted) abort();
  try {
  const response = await fetch(`${config.apiUrl}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...init.headers,
    },
    signal: cancellation.signal,
  });
  return readResponse<T>({ ok: response.ok, status: response.status, body: await response.json().catch(() => ({})) });
  } finally { clearTimeout(timeout); init.signal?.removeEventListener("abort", abort); }
}

function normalizeBusiness(business: Business): Business {
  return {
    ...business,
    image: absoluteAssetUrl(business.image),
    cardPhoto: business.cardPhoto ? absoluteAssetUrl(business.cardPhoto) : undefined,
    logo: business.logo ? absoluteAssetUrl(business.logo) : undefined,
    gallery: business.gallery.map(absoluteAssetUrl),
    employees: business.employees.map((employee) => ({
      ...employee,
      avatar: absoluteAssetUrl(employee.avatar),
    })),
  };
}

export type BusinessQuery = {
  offset?: number;
  limit?: number;
  q?: string;
  category?: string;
  city?: string;
  open?: boolean;
  sort?: "recommended" | "rating" | "newest" | "name" | "price" | "nearest";
  lat?: number;
  lng?: number;
};

export async function listBusinesses(query: BusinessQuery = {}, signal?: AbortSignal) {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value === undefined || value === "" || value === false) return;
    params.set(key, value === true ? "1" : String(value));
  });
  const path = `/api/businesses?${params}`;
  const browser = typeof window !== "undefined" ? window as DirectoryWindow : undefined;
  const prepared = browser?.salonnyDirectoryPrefetch;
  let response: ParsedApiResponse | null = null;
  if (browser && prepared?.path === path && config.apiUrl === browser.location.origin) {
    delete browser.salonnyDirectoryPrefetch;
    if (Date.now() - prepared.startedAt < 10_000 && !signal?.aborted) response = await prepared.response;
  }
  if (signal?.aborted) throw new Error("Request aborted");
  const data = response ? readResponse<MarketplacePage>(response) : await requestJson<MarketplacePage>(path, { signal });
  return { ...data, businesses: data.businesses.map(normalizeBusiness) };
}

export async function getBusiness(slug: string) {
  const data = await requestJson<{ business: Business }>(
    `/api/businesses/${encodeURIComponent(slug)}`,
  );
  return normalizeBusiness(data.business);
}

export async function listCategories() {
  return requestJson<{ categories: Category[] }>("/api/categories");
}

export async function getSessionSummary(accessToken: string, signal?: AbortSignal) {
  return requestJson<SessionSummary>("/api/session-summary", { signal }, accessToken);
}

export async function listAppointments(accessToken: string, signal?: AbortSignal) {
  const data = await requestJson<{ appointments: CustomerAppointment[] }>(
    "/api/appointments",
    { signal },
    accessToken,
  );
  return data.appointments.map((appointment) => ({
    ...appointment,
    businessImage: absoluteAssetUrl(appointment.businessImage),
  }));
}

export async function listFavorites(accessToken: string) {
  const data = await requestJson<{ businesses: Business[] }>(
    "/api/favorites",
    {},
    accessToken,
  );
  return data.businesses.map(normalizeBusiness);
}

export async function setFavorite(
  businessId: string,
  favorite: boolean,
  accessToken: string,
) {
  await requestJson<unknown>(`/api/favorites/${businessId}`, {
    method: favorite ? "POST" : "DELETE",
  }, accessToken);
}

export const getCustomerBookingPolicy = (businessId: string, token: string, signal?: AbortSignal) => requestJson<CustomerBookingPolicy>(`/api/booking-policy?${new URLSearchParams({ businessId })}`, { signal }, token);

export async function getAvailability(input: {
  businessId: string;
  branchId: string;
  employeeId: string;
  serviceId: string;
  date: string;
}, signal?: AbortSignal) {
  const params = new URLSearchParams(input);
  return requestJson<{ slots: string[] }>(`/api/availability?${params}`, { signal });
}

export async function createBooking(
  input: {
    businessId: string;
    branchId: string;
    employeeId: string;
    serviceId: string;
    startsAt: string;
    customer: { name: string; phone: string; email: string };
    paymentMethod: "business";
    couponCode?: string;
  },
  accessToken: string,
  idempotencyKey: string,
) {
  return requestJson<{ id: string; status: string }>("/api/bookings", {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: JSON.stringify(input),
  }, accessToken);
}

export type CustomerProfile = { fullName: string; phone: string; city: string; email: string };
export const getCustomerProfile = (token: string) => requestJson<CustomerProfile>("/api/customer-profile", {}, token);
export const getAccountDeletion = (token: string, signal?: AbortSignal) =>
  requestJson<{ request: AccountDeletionStatus | null }>("/api/account-deletion", { signal }, token);
export const saveCustomerProfile = (profile: Omit<CustomerProfile, "email">, token: string) =>
  requestJson("/api/customer-profile", { method: "PATCH", body: JSON.stringify(profile) }, token);
export const requestAccountDeletion = async (token: string) => {
  const result = await requestJson<{ requested?: boolean; withdrawnBusinessCount?: number }>("/api/customer-profile", { method: "DELETE", body: JSON.stringify({ confirmed: true }) }, token);
  if (result.requested !== true) throw new Error("Talebin sonucu doğrulanamadı. Profilini yenile.");
  return result;
};

export const getRescheduleSlots = (id: string, date: string, token: string) =>
  requestJson<{ slots: string[] }>(`/api/appointments/${id}?date=${encodeURIComponent(date)}`, {}, token);
export const changeAppointment = (id: string, action: { action: "cancel"; reason?: string } | { action: "reschedule"; startsAt: string }, token: string) =>
  requestJson(`/api/appointments/${id}`, { method: "PATCH", body: JSON.stringify(action) }, token);
export const submitReview = (appointmentId: string, rating: number, comment: string, token: string) =>
  requestJson("/api/reviews", { method: "POST", body: JSON.stringify({ appointmentId, rating, comment }) }, token);

export type { NotificationItem } from "@salonny/contracts";
export const listNotifications = async (token: string, signal?: AbortSignal, filters: NotificationFilters = defaultNotificationFilters, cursor?: string | null) =>
  parseNotificationPage(await requestJson(`/api/notifications?${notificationQuery(filters, cursor)}`, { signal }, token));
export const getNotificationSummary = async (token: string, signal?: AbortSignal) =>
  parseNotificationSummary(await requestJson("/api/notifications?summary=1", { signal }, token));
export const markNotificationsRead = async (token: string, ids?: string[], before?: string) => {
  const result = await requestJson<{ readAt: string }>("/api/notifications", { method: "PATCH", body: JSON.stringify(ids ? { ids } : { before }) }, token);
  if (!validNotificationTime(result?.readAt)) throw new Error("Okundu bilgisi doğrulanamadı.");
  return result;
};

export type HomeHighlights = { services: { name: string; price: number }[]; reviews: { id: string; rating: number; comment: string; createdAt: string; businessName: string; businessSlug: string }[] };
export const getHomeHighlights = () => requestJson<HomeHighlights>("/api/home-highlights");
export type LegalDocumentKey = "privacy" | "kvkk" | "terms";
export type LegalDocument = { title: string; updated: string; sections: { title: string; paragraphs?: string[]; bullets?: string[] }[] };
export const getLegalDocument = (document: LegalDocumentKey) => requestJson<LegalDocument>(`/api/legal/${document}`);
