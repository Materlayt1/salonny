import { useEffect, useMemo, useRef, useState } from "react";
import { Map as NativeMap, Camera, GeoJSONSource, Layer, TransformRequestManager, type CameraRef, type GeoJSONSourceRef, type MapRef } from "@maplibre/maplibre-react-native";
import Constants from "expo-constants";
import { Pressable, Text, View } from "react-native";
import { businessBounds, businessFeatures, businessMapStyle, validBusinesses, type BusinessMapProps } from "@/lib/map";
import { theme } from "@/constants/theme";
// Identify the app only to the public tile host, never attach auth credentials.
TransformRequestManager.addHeader({ id: "salonny-osm-user-agent", match: /^https:\/\/tile\.openstreetmap\.org\//, name: "User-Agent", value: `Salonny/${Constants.expoConfig?.version ?? "0.1.1"} (com.salonny.app)` });
const clusterLayer = "business-clusters";
const pinLayer = "business-pins";
const hitRadius = 22;

export default function BusinessMapNative({ items, selectedId, onSelect, height = 300 }: BusinessMapProps) {
  const map = useRef<MapRef>(null);
  const camera = useRef<CameraRef>(null); const source = useRef<GeoJSONSourceRef>(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [mapAttempt, setMapAttempt] = useState(0);
  const features = useMemo(() => businessFeatures(items), [items]);
  useEffect(() => {
    if (!ready) return;
    const valid = validBusinesses(items); const bounds = businessBounds(items);
    if (valid.length === 1) camera.current?.jumpTo({ center: [valid[0].lng, valid[0].lat], zoom: 13 });
    else if (bounds) camera.current?.fitBounds([bounds[0][0], bounds[0][1], bounds[1][0], bounds[1][1]], { padding: { top: 48, bottom: 48, left: 48, right: 48 }, duration: 0 });
  }, [items, ready]);

  async function selectMapFeature(x: number, y: number) {
    const currentMap = map.current;
    if (!currentMap) return;

    try {
      const [feature] = await currentMap.queryRenderedFeatures(
        [[x - hitRadius, y - hitRadius], [x + hitRadius, y + hitRadius]],
        { layers: [pinLayer, clusterLayer] },
      );
      if (!feature || map.current !== currentMap) return;

      const cluster = feature.properties?.cluster_id;
      const currentSource = source.current;
      if (typeof cluster === "number" && feature.geometry.type === "Point" && currentSource) {
        const [longitude, latitude] = feature.geometry.coordinates;
        const zoom = await currentSource.getClusterExpansionZoom(cluster);
        if (map.current === currentMap) camera.current?.easeTo({ center: [longitude, latitude], zoom, duration: 300 });
        return;
      }

      const business = items.find((item) => item.id === feature.properties?.id);
      if (business) onSelect(business);
    } catch {
      if (map.current === currentMap) setFailed(true);
    }
  }

  return <View style={{ height, borderRadius: 18, overflow: "hidden", backgroundColor: "#F0ECFF" }}>
    <NativeMap key={mapAttempt} ref={map} mapStyle={businessMapStyle} attribution logo={false} touchRotate={false} androidView="texture" onDidFinishLoadingStyle={() => { setReady(true); setFailed(false); }} onDidFailLoadingMap={() => setFailed(true)} onPress={({ nativeEvent: { point: [x, y] } }) => void selectMapFeature(x, y)} testID="business-map">
      <Camera ref={camera} initialViewState={{ center: [35.24, 38.96], zoom: 5.2 }} />
      <GeoJSONSource id="businesses" ref={source} data={features} cluster clusterRadius={44} clusterMaxZoom={13}>
        <Layer id={clusterLayer} type="circle" filter={["has", "point_count"]} paint={{ "circle-color": theme.colors.primary, "circle-radius": 18, "circle-stroke-color": "#fff", "circle-stroke-width": 3 }} />
        <Layer id={pinLayer} type="circle" filter={["!", ["has", "point_count"]]} paint={{ "circle-color": theme.colors.primary, "circle-radius": ["case", ["==", ["get", "id"], selectedId ?? ""], 13, 9], "circle-stroke-color": "#fff", "circle-stroke-width": 3 }} />
      </GeoJSONSource>
    </NativeMap>
    {failed ? <View accessibilityRole="alert" style={{ position: "absolute", bottom: 18, left: 12, right: 12, backgroundColor: "#fff", borderRadius: 14, padding: 12, shadowColor: "#251668", shadowOpacity: 0.18, shadowRadius: 14, elevation: 5 }}><Text style={{ color: theme.colors.text, fontSize: 13, fontWeight: "600" }}>Harita yüklenemedi</Text><Text style={{ marginTop: 4, color: theme.colors.muted, fontSize: 12, lineHeight: 18 }}>İşletme listesi kullanılabilir. Bağlantını kontrol edip yeniden deneyebilirsin.</Text><Pressable accessibilityRole="button" accessibilityLabel="Haritayı tekrar yükle" onPress={() => { setFailed(false); setReady(false); setMapAttempt((value) => value + 1); }} style={{ alignSelf: "flex-start", marginTop: 10, borderRadius: 10, backgroundColor: theme.colors.primary, paddingHorizontal: 14, paddingVertical: 9 }}><Text style={{ color: "#fff", fontSize: 12, fontWeight: "600" }}>Tekrar dene</Text></Pressable></View> : null}
  </View>;
}
