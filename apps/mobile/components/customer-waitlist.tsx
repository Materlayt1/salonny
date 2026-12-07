import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { StyleSheet, Text, View } from "react-native";
import { AppButton } from "@/components/app-ui";
import { theme } from "@/constants/theme";
import { requestJson } from "@/lib/api";
import { formatDate, formatTime } from "@/lib/dates";

type Entry = {
  id: string;
  status: "waiting" | "offered" | "accepted";
  business_name: string;
  service_name: string;
  desired_from: string;
  offered_starts_at: string | null;
  offer_expires_at: string | null;
};

export function CustomerWaitlist({ session }: { session: Session }) {
  const queryClient = useQueryClient();
  const queryKey = ["customer-waitlist", session.user.id];
  const entries = useQuery({
    queryKey,
    queryFn: ({ signal }) => requestJson<{ entries: Entry[] }>("/api/waitlist", { signal }, session.access_token),
  });
  const accept = useMutation({
    mutationFn: (entryId: string) => requestJson("/api/waitlist", {
      method: "PATCH",
      body: JSON.stringify({ entryId }),
    }, session.access_token),
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });

  if (!entries.data?.entries?.length && !entries.isError) return null;
  return <View style={styles.panel}>
    <Text style={styles.title}>Bekleme listem</Text>
    {entries.isError ? <AppButton label="Bekleme listesini yeniden yükle" variant="ghost" onPress={() => void entries.refetch()} /> : null}
    {entries.data?.entries?.map((entry) => {
      const date = entry.offered_starts_at || entry.desired_from;
      const live = entry.status === "offered" && entry.offer_expires_at && Date.parse(entry.offer_expires_at) > entries.dataUpdatedAt;
      return <View key={entry.id} style={styles.entry}>
        <Text style={styles.label}>{entry.business_name} · {entry.service_name}</Text>
        <Text style={styles.detail}>{formatDate(date)} · {formatTime(date)} · {entry.status === "accepted" ? "Kabul edildi"
          : live ? "Teklif hazır" : entry.status === "offered" ? "Teklifin süresi doldu" : "Sıra bekleniyor"}</Text>
        {live ? <Text style={styles.detail}>Teklif {formatTime(entry.offer_expires_at!)} saatine kadar geçerli.</Text> : null}
        {live ? <AppButton label="Teklifi kabul et" variant="secondary" busy={accept.isPending && accept.variables === entry.id}
          disabled={accept.isPending} onPress={() => accept.mutate(entry.id)} /> : null}
      </View>;
    })}
    {accept.isError ? <Text accessibilityRole="alert" style={styles.error}>{accept.error.message}</Text> : null}
    {accept.isSuccess ? <Text accessibilityRole="alert" style={styles.detail}>Teklifi kabul ettin. İşletmenin onayı bekleniyor.</Text> : null}
  </View>;
}

const styles = StyleSheet.create({
  panel: { gap: 10, paddingHorizontal: 20, paddingTop: 12 },
  title: { color: theme.colors.text, fontSize: 19, fontWeight: theme.typography.weight.semibold },
  entry: { padding: 14, borderRadius: 16, gap: 7, backgroundColor: theme.colors.primarySoft },
  label: { color: theme.colors.text, fontWeight: theme.typography.weight.semibold },
  detail: { color: theme.colors.muted, fontSize: 13 },
  error: { color: theme.colors.danger, fontSize: 13 },
});
