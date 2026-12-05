import { useCallback, useEffect, useRef, useState } from "react";
import type { Map as GLMap, GeoJSONSource, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { businessBounds, businessFeatures, businessMapStyle, sameMapPoint, validBusinesses, type BusinessMapProps } from "@/lib/map";
export function BusinessMap({ items, selectedId, onSelect, height = 300, position }: BusinessMapProps) {
  const container = useRef<HTMLDivElement>(null); const map = useRef<GLMap | null>(null);
  const glRef = useRef<typeof import("maplibre-gl") | null>(null);
  const markers = useRef(new Map<string, Marker>());
  const userMarker = useRef<Marker | null>(null);
  const positionRef = useRef(position);
  const itemsRef = useRef(items); const selectRef = useRef(onSelect);
  const [failed, setFailed] = useState(false);
  const [mapAttempt, setMapAttempt] = useState(0);
  useEffect(() => {
    const handleOffline = () => setFailed(true);
    window.addEventListener("offline", handleOffline);
    return () => window.removeEventListener("offline", handleOffline);
  }, []);
  const syncMarkers = useCallback(() => {
    const current = map.current; const gl = glRef.current; if (!current || !gl) return;
    // Small views get accessible named pins; large views keep GPU clustering.
    const small = itemsRef.current.length <= 24 ? validBusinesses(itemsRef.current) : [];
    const ids = new Set(small.map((item) => item.id));
    for (const [id, marker] of markers.current) if (!ids.has(id)) { marker.remove(); markers.current.delete(id); }
    for (const business of small) if (!markers.current.has(business.id)) {
      const button = document.createElement("button"); button.type = "button"; button.textContent = business.name;
      button.setAttribute("aria-label", `${business.name}, ${business.district} işletmesini seç`);
      Object.assign(button.style, { background: "#6C4BF4", color: "#fff", border: "2px solid #fff", borderRadius: "12px", padding: "7px 10px", fontSize: "11px", fontWeight: "600", cursor: "pointer", boxShadow: "0 3px 10px #33256633" });
      button.onclick = (event) => { event.stopPropagation(); const selected = itemsRef.current.find((item) => item.id === business.id); if (selected) selectRef.current(selected); };
      markers.current.set(business.id, new gl.Marker({ element: button, anchor: "bottom" }).setLngLat([business.lng, business.lat]).addTo(current));
    }
  }, []);
  const syncPosition = useCallback(() => {
    const current = map.current; const gl = glRef.current;
    if (!current?.getSource("businesses") || !gl) return;
    const point = positionRef.current;
    if (point) {
      if (!userMarker.current) {
        const dot = document.createElement("span");
        dot.setAttribute("aria-label", "Yaklaşık konumun");
        dot.setAttribute("role", "img");
        Object.assign(dot.style, { width: "16px", height: "16px", background: "#1377D3", border: "2px solid #fff", borderRadius: "50%", pointerEvents: "none" });
        userMarker.current = new gl.Marker({ element: dot }).setLngLat([point.lng, point.lat]).addTo(current);
      } else userMarker.current.setLngLat([point.lng, point.lat]);
    } else {
      userMarker.current?.remove();
      userMarker.current = null;
    }
    const bounds = businessBounds(itemsRef.current, point);
    if (bounds && sameMapPoint(bounds)) current.jumpTo({ center: bounds[0], zoom: 13 });
    else if (bounds) current.fitBounds(bounds, { padding: 48, maxZoom: 13, duration: 0 });
  }, []);
  useEffect(() => { itemsRef.current = items; selectRef.current = onSelect; positionRef.current = position; syncMarkers(); }, [items, onSelect, position, syncMarkers]);
  useEffect(() => {
    let active = true; let instance: GLMap | undefined;
    void import("maplibre-gl").then((gl) => {
      if (!active || !container.current) return;
      glRef.current = gl;
      instance = new gl.Map({ container: container.current, style: businessMapStyle, center: [35.24, 38.96], zoom: 5.2, attributionControl: { compact: true }, locale: { "NavigationControl.ZoomIn": "Yakınlaştır", "NavigationControl.ZoomOut": "Uzaklaştır", "AttributionControl.ToggleAttribution": "Harita atıfları", "Map.Title": "İşletme haritası" } }); map.current = instance;
      const current = instance;
      current.on("load", () => {
        current.addSource("businesses", { type: "geojson", data: businessFeatures(itemsRef.current), cluster: true, clusterRadius: 44, clusterMaxZoom: 13 });
        current.addLayer({ id: "business-clusters", type: "circle", source: "businesses", filter: ["has", "point_count"], paint: { "circle-color": "#6C4BF4", "circle-radius": 18, "circle-stroke-color": "#fff", "circle-stroke-width": 3 } });
        current.addLayer({ id: "business-pins", type: "circle", source: "businesses", filter: ["!", ["has", "point_count"]], paint: { "circle-color": "#6C4BF4", "circle-radius": 9, "circle-stroke-color": "#fff", "circle-stroke-width": 3 } });
        syncPosition();
        syncMarkers();
      });
      current.on("click", "business-pins", (event) => { const id = event.features?.[0]?.properties?.id; const business = itemsRef.current.find((item) => item.id === id); if (business) selectRef.current(business); });
      current.on("click", "business-clusters", (event) => { const feature = event.features?.[0]; if (!feature || feature.geometry.type !== "Point") return; const coordinates = feature.geometry.coordinates as [number, number]; const clusterId = Number(feature.properties?.cluster_id); void (current.getSource("businesses") as GeoJSONSource).getClusterExpansionZoom(clusterId).then((zoom) => current.easeTo({ center: coordinates, zoom })).catch(() => setFailed(true)); });
      current.on("error", () => { if (active) setFailed(true); });
      current.addControl(new gl.NavigationControl({ showCompass: false }), "top-right");
    }).catch(() => { if (active) setFailed(true); });
    const markerSet = markers.current;
    return () => { active = false; for (const marker of markerSet.values()) marker.remove(); markerSet.clear(); userMarker.current?.remove(); userMarker.current = null; instance?.remove(); map.current = null; glRef.current = null; };
  }, [mapAttempt, syncMarkers, syncPosition]);
  useEffect(() => {
    const current = map.current; if (!current?.getSource("businesses")) return;
    (current.getSource("businesses") as GeoJSONSource).setData(businessFeatures(items));
    syncPosition();
  }, [items, position, syncPosition]);
  useEffect(() => { if (map.current?.getLayer("business-pins")) map.current.setPaintProperty("business-pins", "circle-radius", ["case", ["==", ["get", "id"], selectedId ?? ""], 13, 9]); }, [selectedId]);
  return <div data-testid="business-map" role="region" aria-label="İşletme konumları" style={{ height, borderRadius: 18, overflow: "hidden", position: "relative", background: "#F0ECFF" }}><div ref={container} style={{ width: "100%", height: "100%" }} />{failed ? <div role="alert" style={{ position: "absolute", bottom: 18, left: 12, right: 12, background: "#fff", borderRadius: 14, padding: 12, boxShadow: "0 12px 30px #2516682e", fontSize: 12 }}><strong style={{ display: "block", color: "#30313B" }}>Harita yüklenemedi</strong><span style={{ display: "block", marginTop: 4, color: "#686872", lineHeight: 1.5 }}>İşletme listesi kullanılabilir. Bağlantını kontrol edip yeniden deneyebilirsin.</span><button type="button" aria-label="Haritayı tekrar yükle" onClick={() => { setFailed(false); setMapAttempt((value) => value + 1); }} style={{ marginTop: 10, border: 0, borderRadius: 10, background: "#6C4BF4", color: "#fff", padding: "9px 14px", fontWeight: 600, cursor: "pointer" }}>Tekrar dene</button></div> : null}</div>;
}
