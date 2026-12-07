export const launchCategories = ["Kuaför", "Berber", "Güzellik", "Spa", "Pilates"] as const;
export const launchColors = ["#6C4BF4", "#5833DC", "#392295"] as const;

const wordStart = 245;
const wordStep = 305;
const wordSlide = 150;
const fadeStart = wordStart + launchCategories.length * wordStep;
const fadeDuration = 200;

export const launchMotion = {
  logoDuration: 680,
  wordStart,
  wordStep,
  wordSlide,
  fadeStart,
  fadeDuration,
  duration: fadeStart + fadeDuration,
} as const;
