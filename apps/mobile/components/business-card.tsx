import type { Business } from "@salonny/contracts";
import { router } from "expo-router";
import { memo } from "react";
import { Image, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { theme } from "@/constants/theme";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, Star, MapPin, BadgeCheck, Clock3 } from "lucide-react-native";
import { useAuth } from "@/providers/auth-provider";
import { getSessionSummary, setFavorite } from "@/lib/api";
import { Alert } from "@/lib/alert";

const resizeMethod = Platform.OS === "android" ? "resize" : undefined;

export const BusinessCard = memo(function BusinessCard({ business, compact = false }: { business: Business; compact?: boolean }) {
  const { width } = useWindowDimensions();
  const { user, session } = useAuth();
  const queryClient = useQueryClient();
  const summary = useQuery({ queryKey: ["session-summary", user?.id], queryFn: ({ signal }) => getSessionSummary(session!.access_token, signal), enabled: Boolean(session) });
  const favorite = Boolean(summary.data?.authenticated && summary.data.favoriteBusinessIds.includes(business.id));
  // Directory responses omit employees. The booking screen checks the full business details.
  const canViewAvailability = Boolean(business.branchId && business.services.length);
  const mutation = useMutation({ mutationFn: () => setFavorite(business.id, !favorite, session!.access_token), onSuccess: async () => { await Promise.all([queryClient.invalidateQueries({ queryKey: ["session-summary"] }), queryClient.invalidateQueries({ queryKey: ["favorites"] })]); }, onError: (error) => Alert.alert("Kaydedilemedi", error.message) });
  return (
    <View style={[styles.card, compact && { width: Math.min(width * 0.86, 390) }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${business.name} işletmesini aç`}
        onPress={() => router.push(`/business/${business.slug}`)}
        style={({ pressed }) => [styles.cardContent, pressed && styles.pressed]}
      >
        <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[StyleSheet.absoluteFill, styles.backdrop]}>
          {business.cardPhoto ? <Image alt="" testID="business-card-photo" source={{ uri: business.cardPhoto }} resizeMethod={resizeMethod} style={styles.backdropPhoto} /> : null}
          <LinearGradient
            colors={["#FFFDFE", "#FCF9FF", "#F8F2FFF2", "#F2E8FCC2", "#DFCEF67A"]}
            locations={[0, 0.34, 0.56, 0.78, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
        </View>
        <View style={styles.cover}>
          <Image alt={`${business.name} kapak fotoğrafı`} source={{ uri: business.image }} resizeMethod={resizeMethod} style={styles.image} />
          {business.sponsored ? <Text style={styles.sponsored}>Sponsorlu</Text> : null}
        </View>
        <View style={styles.body}>
          <View style={styles.titleRow}>
            <Text numberOfLines={2} style={styles.title}>{business.name}</Text>
            {business.verified ? <BadgeCheck accessibilityLabel="Onaylı işletme" color={theme.colors.primary} size={16} /> : null}
          </View>
          <Text numberOfLines={1} style={styles.category}>{business.category}</Text>
          <View style={styles.metaRow}><Star size={12} fill="#F5B426" color="#F5B426" /><Text style={styles.rating}>{business.reviews ? business.rating.toFixed(1) : "Yeni"}</Text>{business.reviews ? <Text style={styles.meta}>({business.reviews})</Text> : null}</View>
          <View style={styles.metaRow}><MapPin size={12} color={theme.colors.muted} /><Text numberOfLines={1} style={styles.meta}>{business.district}{business.distance !== null ? ` · ≈ ${business.distance.toFixed(1)} km` : ""}</Text></View>
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={favorite ? `${business.name} favorilerden çıkar` : `${business.name} favorilere ekle`} disabled={mutation.isPending} onPress={() => { if (!session) router.push("/auth"); else mutation.mutate(); }} style={styles.favorite}><View style={styles.favoriteBadge}><Heart size={17} color={favorite ? theme.colors.primary : "#3B3447"} fill={favorite ? theme.colors.primary : "transparent"} /></View></Pressable>
      {canViewAvailability ? (
        <View style={styles.footer}>
          {business.startingPrice > 0 ? <Text style={styles.price}>{business.startingPrice.toLocaleString("tr-TR")} ₺+</Text> : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${business.name} için saat seç`}
            onPress={() => router.push({
              pathname: "/booking/[slug]",
              params: { slug: business.slug, ...(business.services.length === 1 ? { service: business.services[0].id } : {}) },
            })}
            style={({ pressed }) => [styles.availability, pressed && styles.pressed]}
          >
            <Clock3 size={15} color={theme.colors.primaryDark} />
            <Text style={styles.availabilityText}>Saat seç</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#E6E1F2",
    overflow: "hidden",
  },
  cardContent: { flexDirection: "row", alignItems: "center", padding: 10, gap: 12, overflow: "hidden" },
  backdrop: { backgroundColor: "#EDE4FC" },
  backdropPhoto: { position: "absolute", top: 0, right: 0, width: "66%", height: "100%", resizeMode: "cover", opacity: 0.72 },
  pressed: { opacity: 0.92, transform: [{ scale: 0.99 }] },
  cover: { height: 88, width: 78, borderRadius: 14, overflow: "hidden", backgroundColor: theme.colors.primarySoft },
  image: { width: "100%", height: "100%", resizeMode: "cover" },
  body: { flex: 1, minWidth: 0, gap: 4, paddingVertical: 3, paddingRight: 4 },
  category: { color: "#504759", fontSize: 12, lineHeight: 18 },
  metaRow: { alignItems: "center", flexDirection: "row", gap: 4 },
  availability: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 44,
    maxWidth: "100%",
    marginLeft: "auto",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: theme.colors.primarySoft,
  },
  availabilityText: { color: theme.colors.primaryDark, fontSize: 13, flexShrink: 1, fontWeight: theme.typography.weight.semibold },
  favorite: { position: "absolute", left: 10, top: 10, width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  favoriteBadge: { width: 30, height: 30, borderRadius: 15, backgroundColor: "#FFFFFFED", alignItems: "center", justifyContent: "center" },
  sponsored: { position: "absolute", left: 4, bottom: 5, color: "#fff", backgroundColor: "#0009", padding: 4, borderRadius: 6, fontSize: 10 },
  titleRow: { alignItems: "center", flexDirection: "row", gap: 6 },
  title: { color: theme.colors.text, flexShrink: 1, fontSize: 17, lineHeight: 23, fontWeight: theme.typography.weight.semibold },
  meta: { color: "#504759", fontSize: 12, lineHeight: 18, flexShrink: 1 },
  footer: { alignItems: "center", flexDirection: "row", flexWrap: "wrap", gap: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.colors.border, marginHorizontal: 10, paddingVertical: 7 },
  rating: { color: theme.colors.text, fontSize: 13, lineHeight: 18, fontWeight: theme.typography.weight.semibold },
  price: { color: theme.colors.text, fontSize: 13, lineHeight: 18, fontWeight: theme.typography.weight.semibold, flexShrink: 0 },
});
