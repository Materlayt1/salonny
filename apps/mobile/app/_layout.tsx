import { Stack, usePathname } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import "react-native-reanimated";
import { LaunchIntro } from "@/components/launch-intro";
import { MobilePushLifecycle } from "@/components/mobile-push-settings";
import { theme } from "@/constants/theme";
import { AppProviders } from "@/providers/app-providers";

export { ErrorBoundary } from "expo-router";

void SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 0, fade: false });

export default function RootLayout() {
  const pathname = usePathname();
  const [startedAtHome] = useState(pathname === "/");
  const [introOpen, setIntroOpen] = useState(Platform.OS !== "web");
  const showIntro = startedAtHome && pathname === "/" && introOpen;
  const closeIntro = useCallback(() => setIntroOpen(false), []);

  useEffect(() => {
    if (!showIntro) SplashScreen.hide();
  }, [showIntro]);

  useEffect(() => {
    if (Platform.OS !== "web" || !startedAtHome || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const frame = requestAnimationFrame(() => {
      try {
        const key = "salonny.launch-intro.mobile.v1";
        if (sessionStorage.getItem(key)) return;
        sessionStorage.setItem(key, "1");
      } catch { /* The intro still works with session storage disabled. */ }
      setIntroOpen(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [startedAtHome]);

  return (
    <AppProviders>
      <StatusBar style={showIntro ? "light" : "dark"} />
      <View style={styles.screen}>
        <View style={styles.screen} aria-hidden={showIntro} importantForAccessibility={showIntro ? "no-hide-descendants" : "auto"}>
          <Stack screenOptions={{
            animation: "slide_from_right",
            contentStyle: { backgroundColor: theme.colors.background },
            headerBackButtonDisplayMode: "minimal",
            headerShadowVisible: false,
            headerStyle: { backgroundColor: theme.colors.background },
            headerTintColor: theme.colors.text,
            headerTitleStyle: { fontWeight: theme.typography.weight.semibold },
          }}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="manage" options={{ headerShown: false }} />
            <Stack.Screen name="business/[slug]" options={{ title: "İşletme" }} />
            <Stack.Screen name="booking/[slug]" options={{ title: "Randevu al" }} />
            <Stack.Screen name="appointment/[id]" options={{ title: "Randevun" }} />
            <Stack.Screen name="profile-edit" options={{ title: "Kişisel bilgiler" }} />
            <Stack.Screen name="business-setup" options={{ title: "İşletme kurulumu", headerBackButtonMenuEnabled: false }} />
            <Stack.Screen name="notifications" options={{ title: "Bildirimler" }} />
            <Stack.Screen name="auth" options={{ presentation: "modal", title: "Salonny hesabı" }} />
          </Stack>
          <MobilePushLifecycle />
        </View>
        {showIntro && <LaunchIntro onFinish={closeIntro} />}
      </View>
    </AppProviders>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1 } });
