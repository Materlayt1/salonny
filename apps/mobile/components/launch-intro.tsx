import { LinearGradient } from "expo-linear-gradient";
import * as SplashScreen from "expo-splash-screen";
import { ArrowRight } from "lucide-react-native";
import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Image, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { launchCategories, launchColors, launchMotion } from "@salonny/contracts/launch-intro";
import salonnyMark from "@/assets/images/salonny-mark.png";

export function LaunchIntro({ onFinish }: { onFinish: () => void }) {
  const insets = useSafeAreaInsets();
  const [time] = useState(() => new Animated.Value(0));
  const [laidOut, setLaidOut] = useState(Platform.OS === "web");

  useEffect(() => {
    if (!laidOut) return;
    let active = true;
    let frame = 0;
    const timeline = Animated.timing(time, {
      toValue: launchMotion.duration,
      duration: Math.round(launchMotion.duration * 0.75),
      easing: Easing.linear,
      isInteraction: false,
      useNativeDriver: Platform.OS !== "web",
    });
    function play() {
      timeline.start(({ finished }) => { if (active && finished) onFinish(); });
    }
    function start(reduceMotion: boolean) {
      if (!active) return;
      if (reduceMotion) { onFinish(); return; }
      if (Platform.OS === "web") { play(); return; }
      // Let the laid-out cover replace the system splash before playing its first beat.
      SplashScreen.hide();
      frame = requestAnimationFrame(() => { frame = requestAnimationFrame(play); });
    }
    void AccessibilityInfo.isReduceMotionEnabled().then(start, () => start(false));
    const preference = AccessibilityInfo.addEventListener("reduceMotionChanged", (reduced) => {
      if (reduced) onFinish();
    });
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      timeline.stop();
      preference.remove();
    };
  }, [laidOut, onFinish, time]);

  function interpolate(inputRange: number[], outputRange: number[]) {
    return time.interpolate({ inputRange, outputRange, extrapolate: "clamp" });
  }

  return (
    <Animated.View testID="launch-intro" onLayout={() => setLaidOut(true)} style={[styles.cover, { opacity: interpolate([launchMotion.fadeStart, launchMotion.duration], [1, 0]) }]}>
      <LinearGradient colors={launchColors} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />
      <View aria-hidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
        <View style={[styles.orbit, styles.topOrbit]} />
        <View style={[styles.orbit, styles.bottomOrbit]} />
      </View>
      <View aria-hidden importantForAccessibility="no-hide-descendants" style={styles.stage}>
        <Animated.View style={[styles.brand, {
          opacity: interpolate([0, 205], [0, 1]),
          transform: [
            { translateY: interpolate([0, 420, 540, launchMotion.logoDuration], [74, -6, 2, 0]) },
            { scale: interpolate([0, 420, 540, launchMotion.logoDuration], [0.77, 1.024, 0.997, 1]) },
          ],
        }]}>
          <Image source={salonnyMark} alt="" style={styles.mark} />
          <Text style={styles.name}>salonny</Text>
        </Animated.View>
        <Animated.View style={[styles.frame, { opacity: interpolate([0, launchMotion.wordStart], [0.35, 1]) }]}>
          <View style={styles.wordWindow}>
            {launchCategories.map((label, index) => {
              const start = launchMotion.wordStart + index * launchMotion.wordStep;
              const beats = [start, start + launchMotion.wordSlide, start + launchMotion.wordStep, start + launchMotion.wordStep + launchMotion.wordSlide];
              return (
                <Animated.Text key={label} testID={`launch-word-${index}`} style={[styles.word, {
                  opacity: interpolate(beats, [0, 1, 1, 0]),
                  transform: [{ translateY: interpolate(beats, [20, 0, 0, -20]) }],
                }]}>{label}</Animated.Text>
              );
            })}
          </View>
        </Animated.View>
      </View>
      <Pressable accessibilityRole="button" onPress={onFinish} style={[styles.skip, { bottom: Math.max(insets.bottom, 16) + 8 }]}>
        <Text style={styles.skipText}>Geç</Text>
        <ArrowRight aria-hidden size={15} color="#F2ECFF" />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cover: { ...StyleSheet.absoluteFill, zIndex: 20, backgroundColor: launchColors[0], alignItems: "center", justifyContent: "center", overflow: "hidden" },
  orbit: { position: "absolute", width: 420, height: 420, borderRadius: 210, borderWidth: 1, borderColor: "rgba(255,255,255,0.18)" },
  topOrbit: { top: -225, right: -140 },
  bottomOrbit: { bottom: -275, left: -175 },
  stage: { width: 232, alignItems: "center", gap: 16 },
  brand: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12, height: 60, zIndex: 1 },
  mark: { width: 49, height: 49, borderRadius: 15, borderColor: "rgba(255,255,255,0.3)", borderWidth: 1 },
  name: { color: "#FFF", fontSize: 50, lineHeight: 60, fontWeight: "800", letterSpacing: -3, includeFontPadding: false },
  frame: { width: "100%", height: 50, justifyContent: "center", paddingHorizontal: 12, borderRadius: 15, borderWidth: 1, borderColor: "rgba(255,255,255,0.38)", backgroundColor: "rgba(255,255,255,0.13)" },
  wordWindow: { overflow: "hidden", height: 32 },
  word: { ...StyleSheet.absoluteFill, textAlign: "center", color: "#FFF", fontSize: 19, lineHeight: 32, fontWeight: "600", includeFontPadding: false },
  skip: { position: "absolute", minHeight: 44, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 22 },
  skipText: { color: "#F2ECFF", fontSize: 14, fontWeight: "600" },
});
