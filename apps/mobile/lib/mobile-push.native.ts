import type { Session } from "@supabase/supabase-js";
import Constants from "expo-constants";
import { randomUUID } from "expo-crypto";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { requestJson } from "@/lib/api";

const preferenceKey = "salonny.push.preference";
const installationKey = "salonny.push.installation";
const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
const channelId = "salonny-updates";
let queue: Promise<unknown> = Promise.resolve();
let refreshed: { user: string; at: number } | undefined;

export const pushAvailable = typeof projectId === "string" && Boolean(projectId)
  && (Platform.OS === "ios" || (Platform.OS === "android" && Constants.expoConfig?.extra?.androidPush === true));

function serial<T>(action: () => Promise<T>): Promise<T> {
  const result = queue.then(action, action);
  queue = result.catch(() => {});
  return result;
}

function hasPermission(permission: Notifications.NotificationPermissionsStatus) {
  return permission.granted || permission.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
    || permission.ios?.status === Notifications.IosAuthorizationStatus.EPHEMERAL;
}

async function register(session: Session, devicePushToken?: Notifications.DevicePushToken) {
  let installationId = await SecureStore.getItemAsync(installationKey);
  if (!installationId) {
    installationId = randomUUID();
    await SecureStore.setItemAsync(installationKey, installationId);
  }
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const request = Notifications.getExpoPushTokenAsync({ projectId, devicePushToken });
  const deadline = new Promise<never>((_resolve, reject) => {
    timeout = setTimeout(() => reject(new Error("Cihaz bildirimi kaydı zaman aşımına uğradı. Yeniden dene.")), 12_000);
  });
  const { data: token } = await Promise.race([request, deadline]).finally(() => clearTimeout(timeout));
  await requestJson("/api/push-devices", {
    method: "POST",
    body: JSON.stringify({ installationId, platform: Platform.OS, token }),
  }, session.access_token);
  refreshed = { user: session.user.id, at: Date.now() };
}

async function unregister(session: Session, signal?: AbortSignal) {
  const installationId = await SecureStore.getItemAsync(installationKey);
  if (!installationId) return;
  await requestJson("/api/push-devices", {
    method: "DELETE",
    body: JSON.stringify({ installationId }),
    signal,
  }, session.access_token);
  refreshed = undefined;
}

export function mobilePushStatus(userId: string) {
  return serial(async () => {
    if (!pushAvailable) return "unavailable";
    const permission = await Notifications.getPermissionsAsync();
    if (!hasPermission(permission) && !permission.canAskAgain) return "blocked";
    if (hasPermission(permission) && await SecureStore.getItemAsync(preferenceKey) === userId) return "on";
    return "off";
  });
}

export function changeMobilePush(session: Session, enable: boolean) {
  return serial(async () => {
    if (!enable) {
      await unregister(session);
      await SecureStore.deleteItemAsync(preferenceKey);
      await Notifications.dismissAllNotificationsAsync();
      return "off";
    }
    if (!pushAvailable) return "unavailable";
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(channelId, {
        name: "Randevu ve işletme güncellemeleri",
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    let permission = await Notifications.getPermissionsAsync();
    if (!hasPermission(permission) && permission.canAskAgain) {
      permission = await Notifications.requestPermissionsAsync();
    }
    if (!hasPermission(permission)) return permission.canAskAgain ? "off" : "blocked";
    await register(session);
    await SecureStore.setItemAsync(preferenceKey, session.user.id);
    return "on";
  });
}

export function refreshMobilePush(session: Session, devicePushToken?: Notifications.DevicePushToken) {
  if (!pushAvailable) return Promise.resolve();
  return serial(async () => {
    if (await SecureStore.getItemAsync(preferenceKey) !== session.user.id) return;
    if (!hasPermission(await Notifications.getPermissionsAsync())) {
      await unregister(session);
      await SecureStore.deleteItemAsync(preferenceKey);
      return;
    }
    if (!devicePushToken && refreshed?.user === session.user.id && Date.now() - refreshed.at < 6 * 3_600_000) return;
    await register(session, devicePushToken);
  });
}

export async function revokeMobilePushOnSignOut(session: Session) {
  await serial(async () => {
    if (await SecureStore.getItemAsync(preferenceKey) !== session.user.id) return;
    // Clear the local opt-in even if the phone goes offline during sign-out.
    await SecureStore.deleteItemAsync(preferenceKey);
    const cancellation = new AbortController();
    const timeout = setTimeout(() => cancellation.abort(), 1800);
    try {
      await unregister(session, cancellation.signal);
    } finally {
      clearTimeout(timeout);
      await Notifications.dismissAllNotificationsAsync();
    }
  });
}
