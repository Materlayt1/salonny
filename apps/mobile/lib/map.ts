import type { Business } from "@salonny/contracts";
import type { ApproximatePosition } from "@salonny/contracts/browse-area";
export type BusinessMapProps = { items: Business[]; selectedId?: string; onSelect: (business: Business) => void; height?: number; position?: ApproximatePosition };
export function validBusinesses(items: Business[]) { return items.filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng) && Math.abs(item.lat) <= 90 && Math.abs(item.lng) <= 180 && (item.lat !== 0 || item.lng !== 0)); }
export function businessFeatures(items: Business[]) { return { type: "FeatureCollection" as const, features: validBusinesses(items).map((item) => ({ type: "Feature" as const, id: item.id, properties: { id: item.id, name: item.name }, geometry: { type: "Point" as const, coordinates: [item.lng, item.lat] } })) }; }
export function locationFeatures(position?: ApproximatePosition) {
  return { type: "FeatureCollection" as const, features: position ? [{ type: "Feature" as const, properties: {}, geometry: { type: "Point" as const, coordinates: [position.lng, position.lat] } }] : [] };
}
export function businessBounds(items: Business[], position?: ApproximatePosition): [[number, number], [number, number]] | null {
  const valid = validBusinesses(items).map(({ lat, lng }) => ({ lat, lng }));
  if (position) valid.push(position);
  if (!valid.length) return null;
  return [[Math.min(...valid.map((item) => item.lng)), Math.min(...valid.map((item) => item.lat))], [Math.max(...valid.map((item) => item.lng)), Math.max(...valid.map((item) => item.lat))]];
}
export function sameMapPoint(bounds: [[number, number], [number, number]]) {
  return bounds[0][0] === bounds[1][0] && bounds[0][1] === bounds[1][1];
}
export const businessMapStyle = {
  version: 8 as const,
  sources: { salonny: { type: "raster" as const, tiles: [process.env.EXPO_PUBLIC_MAP_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png"], tileSize: 256, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>' } },
  layers: [{ id: "basemap", type: "raster" as const, source: "salonny", paint: { "raster-saturation": -0.14, "raster-contrast": -0.06, "raster-brightness-min": 0.06, "raster-brightness-max": 0.98 } }],
};
