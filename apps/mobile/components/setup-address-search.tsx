import { MapPin, Search } from "lucide-react-native";
import { useCallback, useState } from "react";
import { ActivityIndicator, Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { GeocodeResult } from "@salonny/contracts";
import { useAddressSuggestions } from "../../../lib/use-address-suggestions";
import { requestJson } from "@/lib/api";
import { theme } from "@/constants/theme";

export function SetupAddressSearch({ token, disabled, onSelect }: { token: string; disabled: boolean; onSelect: (result: GeocodeResult) => void }) {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const lookup = useCallback(async (value: string, signal: AbortSignal) => {
    const params = new URLSearchParams({ q: value, suggest: "1" });
    return (await requestJson<{ results: GeocodeResult[] }>(`/api/geocode?${params}`, { signal }, token)).results;
  }, [token]);
  const suggestions = useAddressSuggestions(lookup);

  return <View style={styles.section}>
    <Text style={styles.label}>Adres veya sokak ara</Text>
    <View style={[styles.inputRow, focused && styles.focused]}>
      <Search size={18} color={theme.colors.primary} />
      <TextInput accessibilityLabel="Adres veya sokak ara" editable={!disabled} value={query} onChangeText={(value) => { setQuery(value); suggestions.search(value); }} onSubmitEditing={() => suggestions.search(query, true)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} placeholder="Örn. Mustafa Kemal Caddesi, Bornova" placeholderTextColor={theme.colors.muted} maxLength={180} returnKeyType="search" style={[styles.input, Platform.OS === "web" && styles.webInput]} />
      {suggestions.pending && <ActivityIndicator size="small" color={theme.colors.primary} accessibilityLabel="Adres aranıyor" />}
    </View>
    {suggestions.results.length > 0 && <View style={styles.results}>
      {suggestions.results.map((result) => <Pressable key={result.id} accessibilityRole="button" disabled={disabled} onPress={() => {
        onSelect(result);
        setQuery(result.label);
        suggestions.clear();
        Keyboard.dismiss();
      }} style={({ pressed }) => [styles.result, pressed && styles.pressed]}>
        <MapPin size={18} color={theme.colors.primary} />
        <Text style={styles.resultText}>{result.label}</Text>
      </Pressable>)}
      <Text style={styles.credit}>Adres verisi © OpenStreetMap katkıcıları</Text>
    </View>}
    {suggestions.error || suggestions.empty ? <Text accessibilityRole="alert" style={styles.note}>{suggestions.error ?? "Bu adres bulunamadı. Sokak adıyla birlikte ilçe yazabilir veya haritada işaretleyebilirsin."}</Text> : null}
  </View>;
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  label: { fontSize: 14, fontWeight: "600", color: theme.colors.text },
  inputRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 13, minHeight: 50, borderRadius: 13, borderWidth: 1, borderColor: "#DCD4FA", backgroundColor: "#FAF8FF" },
  input: { flex: 1, minWidth: 0, minHeight: 48, fontSize: 14, color: theme.colors.text },
  webInput: { outlineWidth: 0, outlineColor: "transparent" },
  focused: { borderColor: theme.colors.primary, backgroundColor: "#F7F3FF" },
  results: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: 13, overflow: "hidden" },
  result: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48, padding: 12, borderBottomWidth: 1, borderBottomColor: theme.colors.border, backgroundColor: "#fff" },
  pressed: { backgroundColor: theme.colors.primarySoft },
  resultText: { flex: 1, fontSize: 13, lineHeight: 19, color: theme.colors.text },
  credit: { paddingHorizontal: 12, paddingVertical: 6, fontSize: 10, color: theme.colors.muted },
  note: { color: theme.colors.muted, fontSize: 12, lineHeight: 18 },
});
