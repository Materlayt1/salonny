import type { ConfigContext, ExpoConfig } from "expo/config";
import { AndroidConfig, withAndroidManifest } from "expo/config-plugins";

const appConfig = ({ config }: ConfigContext): ExpoConfig => {
  const projectId = process.env.SALONNY_EAS_PROJECT_ID?.trim() || config.extra?.eas?.projectId;
  const googleServicesFile = process.env.SALONNY_GOOGLE_SERVICES_FILE?.trim() || config.android?.googleServicesFile;
  if (process.env.EAS_BUILD === "true" && process.env.EAS_BUILD_PROFILE === "production") {
    const api = process.env.EXPO_PUBLIC_API_URL?.trim();
    if (!api || new URL(api).protocol !== "https:") {
      throw new Error("EXPO_PUBLIC_API_URL must point to the production HTTPS API.");
    }
    if (!process.env.EXPO_PUBLIC_SUPABASE_URL?.startsWith("https://")
      || !(process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY)) {
      throw new Error("Production Supabase public settings are required.");
    }
    if (!projectId || (process.env.EAS_BUILD_PLATFORM === "android" && !googleServicesFile)) {
      throw new Error("The EAS project ID and the Android Firebase configuration are required.");
    }
  }
  const resolved: ExpoConfig = {
    ...config,
    name: config.name ?? "Salonny",
    slug: config.slug ?? "salonny",
    extra: {
      ...config.extra,
      ...(projectId ? { eas: { ...config.extra?.eas, projectId } } : {}),
      androidPush: Boolean(googleServicesFile),
    },
    android: { ...config.android, ...(googleServicesFile ? { googleServicesFile } : {}) },
    experiments: {
      ...config.experiments,
      // Only the hosted browser preview lives below /mobile.
      ...(process.env.SALONNY_HOSTED_MOBILE_PREVIEW === "1" ? { baseUrl: "/mobile" } : {}),
    },
  };
  return withAndroidManifest(resolved, (mod) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(application, "firebase_messaging_auto_init_enabled", "false");
    return mod;
  });
};

export default appConfig;
