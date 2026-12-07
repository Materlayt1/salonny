import { useQueryClient } from "@tanstack/react-query";
import * as Notifications from "expo-notifications";
import { router, useFocusEffect, useRootNavigationState } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Linking, StyleSheet, Text, View } from "react-native";
import { AppButton } from "@/components/app-ui";
import { theme } from "@/constants/theme";
import { changeMobilePush, mobilePushStatus, pushAvailable, refreshMobilePush } from "@/lib/mobile-push.native";
import { useAuth } from "@/providers/auth-provider";

if (pushAvailable) {
  Notifications.setNotificationHandler({
    handleNotification: async (notification) => {
      const show = notification.request.content.data?.salonnyNotification === true;
      return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show, shouldSetBadge: false };
    },
  });
}

export function MobilePushSettings() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [status, setStatus] = useState<Awaited<ReturnType<typeof mobilePushStatus>>>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useFocusEffect(useCallback(() => {
    if (!userId) return;
    let active = true;
    const read = () => {
      void mobilePushStatus(userId).then((value) => { if (active) setStatus(value); })
        .catch(() => { if (active) setError("Cihaz bildirimi ayarı okunamadı."); });
    };
    read();
    const listener = AppState.addEventListener("change", (state) => { if (state === "active") read(); });
    return () => { active = false; listener.remove(); };
  }, [userId]));

  if (!session) return null;
  const update = async () => {
    setBusy(true);
    setError("");
    try {
      setStatus(await changeMobilePush(session, status !== "on"));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Bildirim ayarı kaydedilemedi.");
    } finally { setBusy(false); }
  };

  return <View style={styles.card}>
    <Text style={styles.title}>Telefon bildirimleri</Text>
    <Text style={styles.detail}>{status === "unavailable"
      ? "Bu uygulama sürümünde telefon bildirimleri kullanılamıyor."
      : "Randevu, bekleme listesi ve işletme güncellemelerini bu telefona al. Ayrıntılar yalnızca hesabında görünür."}</Text>
    {status === "blocked"
      ? <AppButton label="Telefon ayarlarını aç" variant="secondary" onPress={() => {
        void Linking.openSettings().catch(() => setError("Telefon ayarları açılamadı."));
      }} />
      : status === "on" || status === "off"
        ? <AppButton label={status === "on" ? "Bu cihazda bildirimleri kapat" : "Bu cihazda bildirimleri aç"} variant="secondary" busy={busy} onPress={() => void update()} />
        : null}
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
  </View>;
}

export function MobilePushLifecycle() {
  const { loading, session } = useAuth();
  const navigation = useRootNavigationState();
  const queryClient = useQueryClient();
  const lastTap = useRef<string | null>(null);

  useEffect(() => {
    if (!pushAvailable || !navigation?.key || loading) return;
    const refreshQueries = () => {
      for (const name of ["notifications", "notification-summary", "session-summary", "appointments", "customer-waitlist", "business-panel"]) {
        void queryClient.invalidateQueries({ queryKey: [name] });
      }
    };
    const open = (response: Notifications.NotificationResponse) => {
      const { request } = response.notification;
      if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER
        || request.content.data?.salonnyNotification !== true || lastTap.current === request.identifier) return;
      lastTap.current = request.identifier;
      Notifications.clearLastNotificationResponse();
      refreshQueries();
      router.navigate("/notifications");
    };
    const tap = Notifications.addNotificationResponseReceivedListener(open);
    const delivered = Notifications.addNotificationReceivedListener((notification) => {
      if (notification.request.content.data?.salonnyNotification === true) refreshQueries();
    });
    const response = Notifications.getLastNotificationResponse();
    if (response) open(response);
    return () => { tap.remove(); delivered.remove(); };
  }, [loading, navigation?.key, queryClient]);

  useEffect(() => {
    if (!pushAvailable || !session) return;
    const refresh = () => { void refreshMobilePush(session).catch(() => {}); };
    const appState = AppState.addEventListener("change", (state) => { if (state === "active") refresh(); });
    const tokenListener = Notifications.addPushTokenListener((value) => {
      void refreshMobilePush(session, value).catch(() => {});
    });
    refresh();
    return () => { appState.remove(); tokenListener.remove(); };
  }, [session]);
  return null;
}

const styles = StyleSheet.create({
  card: { backgroundColor: theme.colors.primarySoft, borderRadius: 16, gap: 8, padding: 14, marginVertical: 8 },
  title: { color: theme.colors.text, fontSize: 15, fontWeight: theme.typography.weight.semibold },
  detail: { color: theme.colors.muted, fontSize: 13, lineHeight: 19 },
  error: { color: theme.colors.danger, fontSize: 13 },
});
