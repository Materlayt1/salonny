import { AppButton } from "@/components/app-ui";
import { useLocation } from "@/providers/location-provider";
import { Linking, StyleSheet, Text, View } from "react-native";
import { theme } from "@/constants/theme";

export function LocationAction({ onGranted, label = "Konumumu kullan" }: { onGranted?: () => void; label?: string }) {
  const location = useLocation();
  return (
    <View style={styles.action}>
      <AppButton
        label={location.busy ? "Konum alınıyor…" : label}
        accessibilityLabel={location.busy ? "Konum alınıyor…" : label}
        busy={location.busy}
        variant="secondary"
        onPress={async () => { if (await location.requestPosition()) onGranted?.(); }}
      />
      {!location.position && !location.error ? <Text style={styles.note}>Yaklaşık konumun yalnız yakınındaki işletmeleri göstermek için kullanılır.</Text> : null}
      <LocationFeedback />
    </View>
  );
}

export function LocationFeedback() {
  const location = useLocation();
  if (!location.error) return null;
  return (
    <View style={styles.action}>
      <Text accessibilityRole="alert" style={styles.error}>{location.error}</Text>
      {location.canOpenSettings ? <AppButton label="Cihaz ayarlarını aç" variant="ghost" onPress={() => void Linking.openSettings().catch(() => undefined)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  action: { gap: 6 },
  note: { color: theme.colors.muted, fontSize: 12, lineHeight: 18 },
  error: { color: theme.colors.danger, fontSize: 12, lineHeight: 18 },
});
