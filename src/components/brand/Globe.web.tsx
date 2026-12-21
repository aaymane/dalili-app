import { View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';

export type Place = { lon: number; lat: number };
export const PLACES: Record<string, Place> = {};
export function useGlobeView(start: { lon: number; lat: number; zoom?: number; draw?: number; sun?: number }) {
  return { lon: useSharedValue(start.lon), lat: useSharedValue(start.lat), zoom: useSharedValue(start.zoom ?? 1), draw: useSharedValue(start.draw ?? 1), sun: useSharedValue(start.sun ?? 58) };
}
export const placeFor = (_city?: string | null, _fallback?: string): Place => ({ lon: 2, lat: 48 });
export const startOf = (_country?: string | null, _city?: string | null): Place => ({ lon: -7, lat: 33 });
export type Route = { from: Place; to: Place };
/** Sur le web (sans Skia), le globe n'est pas dessiné : l'emplacement reste. */
export function Globe({ width, height }: { width: number; height: number; [k: string]: unknown }) {
  return <View style={{ width, height }} />;
}
