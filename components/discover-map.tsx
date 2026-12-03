"use client";

import Image from "next/image";
import Link from "next/link";
import { AlertTriangle, ArrowRight, MapPin, RotateCcw, Star, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";
import { isValidCoordinate } from "@/lib/geo";
import { createSalonnyMapStyle } from "@/lib/map-theme";
import { canonicalBusinessPath } from "@/lib/seo";
import type { Business } from "@/lib/types";
import { browserLocation } from "@/lib/browser-location";
import { browseAreaStore } from "@/lib/browse-area-store";

const TURKEY_CENTER: [number, number] = [35.24, 38.96];
type MapLibreModule = typeof import("maplibre-gl");
type BusinessMarker = { marker: Marker; element: HTMLButtonElement };

function fitItems(map: MapLibreMap, items: Business[]) {
  const validItems = items.filter((item) =>
    isValidCoordinate(item.lat, item.lng),
  );
  if (!validItems.length) {
    map.jumpTo({ center: TURKEY_CENTER, zoom: 5.2 });
    return;
  }
  if (validItems.length === 1) {
    map.jumpTo({ center: [validItems[0].lng, validItems[0].lat], zoom: 13 });
    return;
  }
  const coordinates = validItems.map(
    (item) => [item.lng, item.lat] as [number, number],
  );
  const west = Math.min(...coordinates.map(([lng]) => lng));
  const east = Math.max(...coordinates.map(([lng]) => lng));
  const south = Math.min(...coordinates.map(([, lat]) => lat));
  const north = Math.max(...coordinates.map(([, lat]) => lat));
  map.fitBounds(
    [
      [west, south],
      [east, north],
    ],
    { padding: 68, maxZoom: 13.2, duration: 0 },
  );
}

export function DiscoverMap({
  items,
  selected,
  onSelect,
  onClearSelection,
  showSelectedCard = false,
  showFailureAtTop = false,
  testId = "discover-map",
}: {
  items: Business[];
  selected?: Business;
  onSelect: (business: Business) => void;
  onClearSelection?: () => void;
  showSelectedCard?: boolean;
  showFailureAtTop?: boolean;
  testId?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const maplibreRef = useRef<MapLibreModule | null>(null);
  const markersRef = useRef<Map<string, BusinessMarker>>(new Map());
  const itemsRef = useRef(items);
  const selectedRef = useRef(selected);
  const onSelectRef = useRef(onSelect);
  const [failed, setFailed] = useState(false);
  const [mapAttempt, setMapAttempt] = useState(0);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    const handleOffline = () => setFailed(true);
    window.addEventListener("offline", handleOffline);
    return () => window.removeEventListener("offline", handleOffline);
  }, []);

  const syncMarkers = useCallback(() => {
    const map = mapRef.current;
    const maplibregl = maplibreRef.current;
    if (!map || !maplibregl) return;

    const validItems = itemsRef.current.filter((item) =>
      isValidCoordinate(item.lat, item.lng),
    );
    const validIds = new Set(validItems.map((item) => item.id));
    const nameOccurrences = new Map<string, number>();

    for (const [id, entry] of markersRef.current) {
      if (validIds.has(id)) continue;
      entry.marker.remove();
      markersRef.current.delete(id);
    }

    for (const business of validItems) {
      const occurrence = nameOccurrences.get(business.name) ?? 0;
      nameOccurrences.set(business.name, occurrence + 1);
      let entry = markersRef.current.get(business.id);
      if (!entry) {
        const element = document.createElement("button");
        element.type = "button";
        element.className = "salonny-selected-marker";
        element.innerHTML =
          '<span class="salonny-selected-marker-label"></span><span class="salonny-selected-marker-pin"><span></span></span>';
        element.addEventListener("click", (event) => {
          event.stopPropagation();
          const current = itemsRef.current.find(
            (item) => item.id === business.id,
          );
          if (current) onSelectRef.current(current);
        });
        const marker = new maplibregl.Marker({ element, anchor: "bottom" })
          .setLngLat([business.lng, business.lat])
          .addTo(map);
        entry = { marker, element };
        markersRef.current.set(business.id, entry);
      }

      const active = business.id === selectedRef.current?.id;
      entry.marker.setLngLat([business.lng, business.lat]);
      entry.element.classList.toggle("is-active", active);
      entry.element.style.zIndex = active ? "2" : "1";
      entry.element.setAttribute(
        "aria-label",
        occurrence === 0
          ? `${business.name} harita işareti`
          : `${business.name} ${business.district} harita işareti`,
      );
      const label = entry.element.querySelector<HTMLElement>(
        ".salonny-selected-marker-label",
      );
      if (label) label.textContent = business.name;
    }
  }, []);

  useEffect(() => {
    if (!containerRef.current) return;
    let disposed = false;
    const markers = markersRef.current;
    void import("maplibre-gl").then((maplibregl) => {
      if (disposed || !containerRef.current) return;
      let map: MapLibreMap;
      try {
        map = new maplibregl.Map({
          container: containerRef.current,
          center: TURKEY_CENTER,
          zoom: 5.2,
          attributionControl: false,
          style: createSalonnyMapStyle(),
          dragRotate: false,
          pitchWithRotate: false,
          maxPitch: 0,
        });
      } catch {
        setFailed(true);
        return;
      }
      mapRef.current = map;
      maplibreRef.current = maplibregl;
      map.addControl(
        new maplibregl.AttributionControl({ compact: true }),
        "bottom-left",
      );
      map.addControl(
        new maplibregl.NavigationControl({ showCompass: false }),
        "bottom-right",
      );
      const geolocate = new maplibregl.GeolocateControl({
        positionOptions: { enableHighAccuracy: false },
        trackUserLocation: false,
      });
      // The map's location button uses the same approximate in-memory scope as
      // the header/hero, rather than centering on Izmir while listing Istanbul.
      geolocate.on("geolocate", (event) => {
        if (browserLocation.acceptPosition(event.coords.latitude, event.coords.longitude)) browseAreaStore.select("auto");
      });
      map.addControl(geolocate, "bottom-right");
      map.on("load", () => {
        if (disposed) return;
        setFailed(false);
        syncMarkers();
        fitItems(map, itemsRef.current);
      });
      map.on("error", () => {
        if (!disposed) setFailed(true);
      });
    }).catch(() => {
      if (!disposed) setFailed(true);
    });
    return () => {
      disposed = true;
      for (const entry of markers.values()) entry.marker.remove();
      markers.clear();
      mapRef.current?.remove();
      mapRef.current = null;
      maplibreRef.current = null;
    };
  }, [mapAttempt, syncMarkers]);

  useEffect(() => {
    itemsRef.current = items;
    const map = mapRef.current;
    if (!map) return;
    syncMarkers();
    fitItems(map, items);
  }, [items, syncMarkers]);

  useEffect(() => {
    selectedRef.current = selected;
    syncMarkers();
    const map = mapRef.current;
    if (map && selected && isValidCoordinate(selected.lat, selected.lng)) {
      map.easeTo({
        center: [selected.lng, selected.lat],
        zoom: Math.max(map.getZoom(), 12.5),
        offset: [0, -46],
        duration: 450,
      });
    }
  }, [selected, syncMarkers]);

  const mappedCount = items.filter((item) =>
    isValidCoordinate(item.lat, item.lng),
  ).length;
  const selectedOnMap =
    selected &&
    items.some((item) => item.id === selected.id) &&
    isValidCoordinate(selected.lat, selected.lng)
      ? selected
      : undefined;
  return (
    <div
      data-testid={testId}
      className="salonny-map relative h-full w-full overflow-hidden bg-[#F3F0FF]"
    >
      <div
        ref={containerRef}
        aria-label="İşletme haritası"
        className="h-full w-full"
      />
      <div className="pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-2 rounded-full border border-white/80 bg-white/90 px-3 py-2 text-[10px] font-semibold text-[#4B3B89] shadow-[0_8px_24px_rgba(46,31,105,.12)] backdrop-blur-md sm:left-4 sm:top-4 sm:text-xs">
        <span className="h-2 w-2 rounded-full bg-[#6C4BF4] shadow-[0_0_0_5px_rgba(108,75,244,.12)]" />
        {mappedCount
          ? `${mappedCount} işletme haritada`
          : "Harita konumu bekleniyor"}
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#6C4BF4]/[.05] to-transparent" />
      {failed && (
        <div
          role="alert"
          className={`absolute inset-x-3 z-30 rounded-2xl border border-[#E1DAFB] bg-white/95 p-3 shadow-[0_16px_42px_rgba(37,22,104,.2)] backdrop-blur-xl sm:inset-x-auto sm:left-4 sm:w-[330px] ${showFailureAtTop ? "top-14" : "bottom-3"}`}
        >
          <div className="flex items-start gap-3">
            <span className="hidden h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#F0ECFF] text-[#5B3BE7] sm:grid">
              <AlertTriangle aria-hidden className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <strong className="block text-xs text-[#262131]">Harita yüklenemedi</strong>
              <p className="mt-1 text-[11px] leading-4 text-[#686872]">
                İşletme listesi kullanılabilir. Bağlantını kontrol edip yeniden deneyebilirsin.
              </p>
            </div>
            <button
              type="button"
              onClick={() => { setFailed(false); setMapAttempt((value) => value + 1); }}
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl bg-[#5B3BE7] px-3 text-[11px] font-semibold text-white"
              aria-label="Haritayı tekrar yükle"
            >
              <RotateCcw aria-hidden className="h-3.5 w-3.5" /> Tekrar dene
            </button>
          </div>
        </div>
      )}
      {showSelectedCard && selectedOnMap && (
        <article
          data-testid="map-business-card"
          className="animate-pop absolute inset-x-2.5 bottom-2.5 z-20 overflow-hidden rounded-[20px] border border-white/90 bg-white/95 p-2 shadow-[0_14px_38px_rgba(37,22,104,.22)] backdrop-blur-xl sm:left-4 sm:right-auto sm:bottom-4 sm:w-[320px]"
        >
          <div className="flex items-center gap-2.5">
            <Link
              href={canonicalBusinessPath(selectedOnMap)}
              className="relative h-[66px] w-[74px] shrink-0 overflow-hidden rounded-[15px] bg-[#EEEAFB]"
            >
              <Image
                src={selectedOnMap.image}
                alt={`${selectedOnMap.name} işletme görünümü`}
                fill
                priority
                loading="eager"
                className="object-cover"
                sizes="74px"
              />
            </Link>
            <div className="min-w-0 flex-1 pr-9">
              <div className="flex items-start">
                <Link
                  href={canonicalBusinessPath(selectedOnMap)}
                  className="min-w-0 flex-1"
                >
                  <h3 className="truncate text-[13px] font-bold text-[#1E1933]">
                    {selectedOnMap.name}
                  </h3>
                  <div className="mt-0.5 flex items-center gap-1 text-[9px] text-[#756F85] sm:text-[10px]">
                    {selectedOnMap.reviews > 0 ? (
                      <>
                        <Star className="h-3.5 w-3.5 fill-[#F5B942] text-[#F5B942]" />
                        <strong className="text-[#292333]">
                          {selectedOnMap.rating.toFixed(1)}
                        </strong>
                        <span>({selectedOnMap.reviews})</span>
                        <span>·</span>
                      </>
                    ) : (
                      <>
                        <strong className="text-[#6C4BF4]">Yeni</strong>
                        <span>·</span>
                      </>
                    )}
                    <span className="truncate">{selectedOnMap.category}</span>
                  </div>
                </Link>
              </div>
              <div className="mt-2 flex items-center gap-1 text-[9px] text-[#756F85] sm:text-[10px]">
                <MapPin className="h-3 w-3 shrink-0 text-[#6C4BF4]" />
                <span className="min-w-0 flex-1 truncate">
                  {selectedOnMap.district}, {selectedOnMap.city}
                </span>
                <strong className="shrink-0 text-[10px] text-[#292333]">
                  {selectedOnMap.startingPrice > 0
                    ? `₺${selectedOnMap.startingPrice.toLocaleString("tr-TR")}+`
                    : "Fiyatı gör"}
                </strong>
              </div>
            </div>
            {onClearSelection && (
              <button
                type="button"
                onClick={onClearSelection}
                aria-label="İşletme kartını kapat"
                className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-[#F3F0FB] text-[#655D78] transition hover:bg-[#EAE4FF] hover:text-[#5635E6]"
              >
                <X className="h-3 w-3" />
              </button>
            )}
            <Link
              href={canonicalBusinessPath(selectedOnMap)}
              aria-label={`${selectedOnMap.name} işletmesini incele`}
              className="absolute bottom-2 right-2 grid h-8 w-8 place-items-center rounded-full bg-[#6C4BF4] text-white shadow-[0_6px_16px_rgba(74,44,196,.28)] transition hover:bg-[#5635E6]"
            >
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </article>
      )}
    </div>
  );
}
