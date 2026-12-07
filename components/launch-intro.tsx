"use client";

import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { useEffect, useState, type CSSProperties } from "react";
import { launchCategories, launchColors, launchMotion } from "@salonny/contracts/launch-intro";
import { BRAND_NAME } from "@/config/brand";
import styles from "./launch-intro.module.css";

const timing = {
  "--intro-background": `linear-gradient(145deg, ${launchColors.join(", ")})`,
  "--intro-logo-duration": `${launchMotion.logoDuration}ms`,
  "--intro-word-duration": `${launchMotion.wordStep + launchMotion.wordSlide}ms`,
  "--intro-fade-delay": `${launchMotion.fadeStart}ms`,
  "--intro-fade-duration": `${launchMotion.fadeDuration}ms`,
} as CSSProperties;

export function LaunchIntro() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timeout: number | undefined;
    const frame = window.requestAnimationFrame(() => {
      if (motionPreference.matches || document.hidden || document.activeElement !== document.body) return;
      try {
        const key = "salonny.launch-intro.web.v1";
        if (window.sessionStorage.getItem(key)) return;
        window.sessionStorage.setItem(key, "1");
      } catch { /* The page can still open without session storage. */ }
      setVisible(true);
      timeout = window.setTimeout(() => setVisible(false), launchMotion.duration);
    });

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" || event.key === "Tab") setVisible(false);
    }
    function onMotionChange(event: MediaQueryListEvent) {
      if (event.matches) setVisible(false);
    }
    window.addEventListener("keydown", onKeyDown);
    motionPreference.addEventListener("change", onMotionChange);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timeout);
      window.removeEventListener("keydown", onKeyDown);
      motionPreference.removeEventListener("change", onMotionChange);
    };
  }, []);

  if (!visible) return null;

  return (
    <div className={styles.cover} data-testid="launch-intro" style={timing}>
      <div className={styles.stage} aria-hidden="true">
        <div className={styles.brand}>
          <Image className={styles.mark} src="/brand/salonny-mark.png" alt="" width={49} height={49} sizes="40px" loading="eager" />
          <span>{BRAND_NAME.toLocaleLowerCase("tr-TR")}</span>
        </div>
        <div className={styles.frame}>
          <div className={styles.wordWindow}>
            {launchCategories.map((category, index) => (
              <span className={styles.word} key={category} data-testid={`launch-word-${index}`} style={{ animationDelay: `${launchMotion.wordStart + launchMotion.wordStep * index}ms` }}>{category}</span>
            ))}
          </div>
        </div>
      </div>
      <button className={styles.skip} type="button" onClick={() => setVisible(false)}>
        Geç <ArrowRight aria-hidden="true" size={15} />
      </button>
    </div>
  );
}
