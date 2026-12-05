import { ForegroundLocationError, locationUnavailable } from "./foreground-location-error";

export async function canRestoreForegroundLocation() {
  const permissions = globalThis.navigator?.permissions;
  if (!permissions?.query) return false;
  return (await permissions.query({ name: "geolocation" }).catch(() => null))?.state === "granted";
}

export async function readForegroundLocation(interactive: boolean): Promise<GeolocationCoordinates | null> {
  const geo = globalThis.navigator?.geolocation;
  if (!geo || globalThis.isSecureContext === false) {
    throw new ForegroundLocationError("Bu sayfada konum kullanılamıyor. Önizlemeyi doğrudan HTTPS adresinden açabilir veya şehir seçebilirsin.");
  }
  if (!interactive && !(await canRestoreForegroundLocation())) return null;

  // A single position request works even when the browser has no Permissions API.
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new ForegroundLocationError(locationUnavailable)), 16_000);
    try {
      geo.getCurrentPosition(({ coords }) => {
        clearTimeout(timer);
        resolve(coords);
      }, (error) => {
        clearTimeout(timer);
        reject(new ForegroundLocationError(error.code === 1
          ? "Tarayıcı konum izni kapalı. Site ayarlarından izin verebilir veya şehir seçebilirsin."
          : locationUnavailable));
      }, { enableHighAccuracy: false, timeout: 12_000, maximumAge: 120_000 });
    } catch {
      clearTimeout(timer);
      reject(new ForegroundLocationError(locationUnavailable));
    }
  });
}
