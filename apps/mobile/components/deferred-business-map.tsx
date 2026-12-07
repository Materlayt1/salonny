import { lazy, Suspense } from "react";
import { View } from "react-native";
import { LoadingState } from "@/components/app-ui";
import type { BusinessMapProps } from "@/lib/map";

const BusinessMap = lazy(() => import("@/components/business-map").then((module) => ({ default: module.BusinessMap })));

export function DeferredBusinessMap({ height = 300, ...props }: BusinessMapProps) {
  return <Suspense fallback={<View style={{ height, borderRadius: 18, justifyContent: "center", backgroundColor: "#F0ECFF" }}><LoadingState label="Harita hazırlanıyor…" /></View>}>
    <BusinessMap {...props} height={height} />
  </Suspense>;
}
