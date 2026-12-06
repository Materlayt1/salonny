import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  RefreshControl,
  FlatList,
  StyleSheet,
  Text,
  Pressable,
  View,
  type ListRenderItemInfo,
} from "react-native";
import type { Business } from "@salonny/contracts";
import { AppButton, BrandHeader, Chip, EmptyState, ErrorState, LoadingState, Screen } from "@/components/app-ui";
import { BusinessCard } from "@/components/business-card";
import { theme } from "@/constants/theme";
import { useBusinessDirectory, useCategories } from "@/hooks/use-marketplace";
import type { BusinessQuery } from "@/lib/api";
import { DeferredBusinessMap } from "@/components/deferred-business-map";
import { LocationAction } from "@/components/location-action";
import { useLocation } from "@/providers/location-provider";
import { useHydrated } from "@/hooks/use-hydrated";
import { BusinessFilterSheet, DirectorySearch } from "@/components/business-filters";
import { defaultBusinessFilters, filterCount, filterSummary, type BusinessFilters } from "@/lib/business-filters";
import { BusinessListSkeleton } from "@/components/business-list-skeleton";
import { BrowseAreaSelector } from "@/components/browse-area-selector";
import { useBrowseArea } from "@/providers/browse-area-provider";
import { canonicalCity } from "@salonny/contracts/browse-area";

const emptyBusinesses: Business[] = [];
const keyBusiness = (item: Business) => item.id;
const renderBusiness = ({ item }: ListRenderItemInfo<Business>) => <View style={styles.list}><BusinessCard business={item} /></View>;

export default function DiscoverScreen() {
  const params = useLocalSearchParams<{ category?: string; q?: string; city?: string; open?: string; sort?: string; nearby?: string; map?: string }>();
  // Expo's static HTML has no URL query params. Match it on first hydration.
  const hydrated = useHydrated();
  const hydratedParams = hydrated ? params : {};
  const { map, ...filters } = hydratedParams;
  return <DiscoverContent key={JSON.stringify(filters)} params={filters} mapMode={map} />;
}
function DiscoverContent({ params, mapMode }: { params: { category?: string; q?: string; city?: string; open?: string; sort?: string; nearby?: string }; mapMode?: string }) {
  const ready = useHydrated();
  const location = useLocation();
  const mapVisible = mapMode
    ? mapMode === "1"
    : !(params.q || params.category || params.open || params.sort || params.nearby);
  const [selectedId, setSelectedId] = useState("");
  const [query, setQuery] = useState(params.q ?? "");
  const [locationRequested, setLocationRequested] = useState(params.nearby === "1");
  const browse = useBrowseArea();
  const selectArea = browse.select;
  useEffect(() => { if (params.city) selectArea(params.city); }, [params.city, selectArea]);
  const city = canonicalCity(browse.selection) ?? "";
  const usingLocation = browse.area.radius !== undefined;
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [categorySelection, setCategorySelection] = useState<{ source: string; value: string } | null>(null);
  const categorySource = params.category ?? "";
  const category = categorySelection?.source === categorySource ? categorySelection.value : categorySource;
  const setCategory = (value: string) => setCategorySelection({ source: categorySource, value });
  const [openNow, setOpenNow] = useState(params.open === "1");
  const [selectedSort, setSort] = useState<BusinessQuery["sort"]>(params.sort === "rating" || params.sort === "newest" || params.sort === "name" || params.sort === "price" ? params.sort : undefined);
  const sort = !usingLocation && selectedSort === "nearest" ? "recommended" : selectedSort ?? (usingLocation ? "nearest" : "recommended");
  const categories = useCategories();
  const directory = useBusinessDirectory({ q: query, category, open: openNow, sort });
  const businesses = useMemo(
    () => directory.data?.pages.flatMap((page) => page.businesses) ?? emptyBusinesses,
    [directory.data],
  );
  const selected = businesses.find((business) => business.id === selectedId);
  const filters: BusinessFilters = { category, city, sort, open: openNow };
  const enableNearby = () => { browse.select("auto"); setSort("nearest"); setLocationRequested(false); setSelectedId(""); };
  const disableNearby = () => { location.clearPosition(); browse.select("all"); setSort(undefined); setLocationRequested(false); setSelectedId(""); };
  const applyFilters = (values: BusinessFilters) => {
    setCategory(values.category);
    if (values.city !== city) browse.select(values.city || "all");
    if (!values.city && values.sort === "nearest" && location.position) browse.select("auto");
    setSort(values.sort); setOpenNow(values.open); setFiltersOpen(false); setSelectedId("");
  };
  const resetFilters = () => { setQuery(""); applyFilters({ ...defaultBusinessFilters }); };

  return (
    <Screen>
      <BrandHeader />
      <BrowseAreaSelector />
      <DirectorySearch ready={ready} value={query} onChange={setQuery} onFilters={() => setFiltersOpen(true)} count={filterCount(filters)} />
      <View style={styles.viewControls}>
        <Chip label="Liste" selected={!mapVisible} onPress={() => router.setParams({ map: "0" })} />
        <Chip label="Harita" selected={mapVisible} onPress={() => router.setParams({ map: "1" })} />
        {usingLocation ? <Chip label="Konumu kapat" onPress={disableNearby} /> : <Chip label="Yakınımdakiler" selected={locationRequested} onPress={() => setLocationRequested((value) => !value)} />}
      </View>
      {locationRequested && !usingLocation ? <View style={styles.location}><LocationAction onGranted={enableNearby} /></View> : null}
      {filterCount(filters) ? <View style={styles.activeFilters}><Text style={styles.activeSummary} numberOfLines={2}>{filterSummary(filters, categories.data?.categories ?? [])}</Text><Pressable accessibilityRole="button" onPress={resetFilters} style={styles.reset}><Text style={styles.resetText}>Temizle</Text></Pressable></View> : null}
      <FlatList
        data={businesses} keyExtractor={keyBusiness}
        renderItem={renderBusiness}
        initialNumToRender={4} maxToRenderPerBatch={5} windowSize={7}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={directory.isRefetching} onRefresh={() => void directory.refetch()} tintColor={theme.colors.primary} />}
        contentContainerStyle={styles.content}
        ListHeaderComponent={<>
        {!mapVisible ? <View style={styles.intro}>
          <Text style={styles.title}>Keşfet</Text>
          <Text style={styles.subtitle}>Binlerce işletme arasından sana uygun olanı bul.</Text>
        </View> : null}
        {mapVisible ? <View style={styles.map}>
          {directory.isPending && !usingLocation ? <View style={styles.mapLoading}><LoadingState label="Harita hazırlanıyor…" /></View> : <DeferredBusinessMap items={businesses} position={browse.nearbyPosition} selectedId={selectedId} onSelect={(business) => setSelectedId(business.id)} height={320} />}
          {selected ? <BusinessCard business={selected} compact /> : null}
          {directory.hasNextPage ? <Text style={styles.mapNote}>Harita yüklenen işletmeleri gösterir. Diğer sonuçlar için listeyi aşağı kaydır.</Text> : null}
        </View> : null}

        <View style={styles.resultHeader}>
          <Text style={styles.resultTitle}>İşletmeler</Text>
          {directory.data ? <Text style={styles.resultCount}>{directory.data.pages[0]?.total ?? 0} sonuç</Text> : null}
        </View>
        {directory.isLoading ? <BusinessListSkeleton /> : null}
        {directory.isError ? <ErrorState onRetry={() => void directory.refetch()} /> : null}
        </>}
        ListEmptyComponent={!directory.isLoading && !directory.isError && !businesses.length ? (
          <EmptyState icon="⌕" title="Sonuç bulunamadı" detail={usingLocation ? "25 km içinde bu filtrelerle eşleşen işletme yok." : "Aramanı genişletebilir veya seçili filtrelerini temizleyebilirsin."} action={usingLocation ? <AppButton label="Tüm şehirleri göster" variant="secondary" onPress={disableNearby} /> : <AppButton label="Filtreleri temizle" variant="secondary" onPress={resetFilters} />} />
        ) : undefined}
        ListFooterComponent={directory.hasNextPage ? (
          <View style={styles.loadMore}>
            <AppButton label="Daha fazla göster" variant="secondary" busy={directory.isFetchingNextPage} onPress={() => void directory.fetchNextPage()} />
          </View>
        ) : undefined}
      />
      {filtersOpen ? <BusinessFilterSheet value={filters} categories={categories.data?.categories ?? []} allowNearest={Boolean(location.position)} onApply={applyFilters} onClose={() => setFiltersOpen(false)} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 28 },
  activeFilters: { flexDirection: "row", gap: 10, alignItems: "center", paddingLeft: 20, paddingRight: 12, backgroundColor: "#FBFAFF", borderBottomWidth: 1, borderBottomColor: theme.colors.border }, activeSummary: { flex: 1, color: theme.colors.muted, fontSize: 12, lineHeight: 18 }, reset: { minHeight: 48, paddingHorizontal: 8, justifyContent: "center" }, resetText: { color: theme.colors.primaryDark, fontSize: 12, fontWeight: theme.typography.weight.medium },
  intro: { paddingHorizontal: 20, paddingBottom: 14, paddingTop: 8 },
  title: { color: theme.colors.text, fontSize: 26, fontWeight: theme.typography.weight.semibold, letterSpacing: -0.8 },
  subtitle: { color: theme.colors.muted, fontSize: 14, lineHeight: 21, marginTop: 4 },
  searchGroup: { flexDirection: "row", gap: 9, paddingHorizontal: 20 },
  input: { backgroundColor: "#fff", borderColor: theme.colors.border, borderRadius: theme.radius.md, borderWidth: 1, color: theme.colors.text, flex: 1, paddingHorizontal: 15, paddingVertical: 14 },
  cityInput: { backgroundColor: "#fff", borderColor: theme.colors.border, borderRadius: theme.radius.md, borderWidth: 1, color: theme.colors.text, paddingHorizontal: 13, width: 105 },
  viewControls: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingHorizontal: 20, paddingBottom: 8 },
  resultHeader: { alignItems: "baseline", flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 12, paddingTop: 24 },
  resultTitle: { color: theme.colors.text, fontSize: 20, fontWeight: theme.typography.weight.semibold },
  resultCount: { color: theme.colors.muted, fontSize: 13 },
  list: { paddingHorizontal: 20, paddingBottom: 14 },
  location: { marginHorizontal: 20, paddingBottom: 10 },
  map: { marginHorizontal: 20, marginTop: 16, gap: 10 }, mapNote: { color: theme.colors.muted, fontSize: 11, lineHeight: 17 },
  mapLoading: { height: 320, borderRadius: 18, justifyContent: "center", backgroundColor: "#F0ECFF" },
  loadMore: { paddingHorizontal: 20 },
});
