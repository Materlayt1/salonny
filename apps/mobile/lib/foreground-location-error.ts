export class ForegroundLocationError extends Error {
  constructor(message: string, readonly canOpenSettings = false) {
    super(message);
  }
}

export const locationUnavailable = "Konum belirlenemedi. Yeniden dene veya şehir seç.";
