import * as Location from "expo-location";
import { Platform } from "react-native";
import { ForegroundLocationError, locationUnavailable } from "./foreground-location-error";

export async function canRestoreForegroundLocation() {
  return (await Location.getForegroundPermissionsAsync()).granted;
}

export async function readForegroundLocation(interactive: boolean) {
  let permission = await Location.getForegroundPermissionsAsync();
  if (!permission.granted && interactive && permission.canAskAgain) {
    permission = await Location.requestForegroundPermissionsAsync();
  }
  if (!permission.granted) {
    if (!interactive) return null;
    throw new ForegroundLocationError("Konum izni kapalı. İzin verebilir veya şehir seçebilirsin.", !permission.canAskAgain);
  }

  if (!(await Location.hasServicesEnabledAsync())) {
    if (interactive && Platform.OS === "android") {
      await Location.enableNetworkProviderAsync().catch(() => undefined);
    }
    if (!(await Location.hasServicesEnabledAsync())) {
      throw new ForegroundLocationError("Cihazın konumu kapalı. Konumu açıp yeniden dene veya şehir seç.", true);
    }
  }

  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    const position = await Promise.race([
      (async () => (await Location.getLastKnownPositionAsync({ maxAge: 120_000, requiredAccuracy: 2500 }).catch(() => null))
        ?? await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced, mayShowUserSettingsDialog: interactive }))(),
      new Promise<never>((_, reject) => { timeout = setTimeout(() => reject(new ForegroundLocationError(locationUnavailable)), 16_000); }),
    ]);
    return position.coords;
  } finally {
    clearTimeout(timeout);
  }
}
