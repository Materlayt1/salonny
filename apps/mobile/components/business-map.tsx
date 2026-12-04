import { lazy, Suspense } from "react";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { Text, View } from "react-native";
import { LoadingState } from "@/components/app-ui";
import type { BusinessMapProps } from "@/lib/map";
const NativeMap = lazy(() => import("./business-map-native"));
export function BusinessMap(props: BusinessMapProps) {
  const height = props.height ?? 300;
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return <View style={{ height, backgroundColor: "#F0ECFF", padding: 24, justifyContent: "center" }}><Text style={{ color: "#5635E6", fontWeight: "600" }}>Haritayı Salonny uygulamasında aç</Text><Text style={{ marginTop: 8, color: "#686872" }}>Expo Go&apos;da işletme listesini kullanabilirsin. Harita, Salonny Android test paketinde açılır.</Text></View>;
  return <Suspense fallback={<View style={{ height, justifyContent: "center", borderRadius: 18, backgroundColor: "#F0ECFF" }}><LoadingState label="Harita hazırlanıyor…" /></View>}><NativeMap {...props} /></Suspense>;
}
