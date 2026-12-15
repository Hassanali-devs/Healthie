import { useResponsive } from '../responsive';

export function useStageMetrics() {
  const { width, height, dual, isDesktop, gutter } = useResponsive();
  const compact = height < 720;
  const narrow = width < 360;
  return {
    width,
    height,
    dual,
    isDesktop,
    compact,
    gutter: dual ? Math.max(gutter, 40) : gutter,
    column: dual ? 540 : 620,
    titleSize: isDesktop ? 52 : dual ? 46 : compact || narrow ? 32 : 38,
    displaySize: isDesktop ? 72 : dual ? 60 : compact || narrow ? 44 : 52,
    labelSize: dual ? 34 : compact || narrow ? 25 : 29,
    numeralSize: dual ? 96 : compact ? 64 : 78,
    posterHeight: compact ? 104 : 128,
  };
}
