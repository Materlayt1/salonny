import Constants from "expo-constants";
import { Platform } from "react-native";
import { resolveApiOrigin } from "./api-origin";

const developmentHost = Constants.expoConfig?.hostUri?.split(":")[0];
const developmentApi = Platform.OS !== "web" && developmentHost
  ? `http://${developmentHost}:3001`
  : "http://localhost:3001";
const hostedWeb = Platform.OS === "web" && process.env.EXPO_PUBLIC_API_SAME_ORIGIN === "1";

export const config = {
  apiUrl: resolveApiOrigin({
    hostedWeb,
    browserOrigin: hostedWeb && typeof window !== "undefined" ? window.location?.origin : undefined,
    configuredUrl: process.env.EXPO_PUBLIC_API_URL,
    development: __DEV__,
    developmentUrl: developmentApi,
  }),
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? "",
  supabasePublishableKey:
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim()
    ?? process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim()
    ?? "",
};

export const isAuthConfigured = Boolean(
  config.supabaseUrl && config.supabasePublishableKey,
);

export function absoluteAssetUrl(value: string | null | undefined) {
  if (!value) return `${config.apiUrl}/brand/salonny-mark.png`;
  if (/^https?:\/\//i.test(value)) return value;
  return `${config.apiUrl}${value.startsWith("/") ? value : `/${value}`}`;
}
