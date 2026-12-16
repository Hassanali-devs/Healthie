import { Image, type ImageStyle, type StyleProp, View, type ViewStyle } from 'react-native';
import { FLEX_IDENTITY } from './identity';
import { brandFlexAi, brandFlexPro, resolveLogo, type LogoSurface, type LogoVariant } from './assets';

/**
 * Measured from the kit PNGs (width / height), so `contain` never letterboxes.
 * Every file already carries its own clear space, so a lockup's visible artwork
 * is shorter than `height` (about 68% for horizontal, 57% for the AI / PRO lockups).
 * `inset` is the transparent share of the width on the leading edge.
 */
const GEOMETRY: Record<LogoVariant, { aspect: number; inset: number }> = {
  monogram: { aspect: 1196 / 934, inset: 0.084 },
  horizontal: { aspect: 3080 / 840, inset: 0.029 },
  stacked: { aspect: 2000 / 1360, inset: 0.076 },
  wordmark: { aspect: 1894 / 528, inset: 0.053 },
  capsule: { aspect: 3080 / 840, inset: 0.008 },
  'flex-ai': { aspect: 2550 / 630, inset: 0.047 },
  'flex-pro': { aspect: 2550 / 630, inset: 0.047 },
};

type Props = {
  variant?: LogoVariant;
  surface?: LogoSurface;
  /** Height of the whole file in pt, clear space included; width follows the artwork. */
  height?: number;
  /** Pull the artwork to the leading edge so it lines up with text set beside or below it. */
  flush?: boolean;
  style?: StyleProp<ViewStyle>;
  imageStyle?: StyleProp<ImageStyle>;
  accessibilityLabel?: string;
};

/** Official FLEX lockups. Never stretched, rotated, outlined or recoloured. */
export function FlexLogo({
  variant = 'horizontal',
  surface = 'dark',
  height,
  flush = false,
  style,
  imageStyle,
  accessibilityLabel,
}: Props) {
  const { aspect, inset } = GEOMETRY[variant];
  const floor = variant === 'monogram' ? FLEX_IDENTITY.logo.minMonogramPt : 20;
  const h = Math.max(height ?? (variant === 'monogram' ? 32 : 36), floor);
  const w = Math.round(h * aspect);
  const label =
    accessibilityLabel ??
    (variant === 'flex-ai'
      ? FLEX_IDENTITY.products.ai
      : variant === 'flex-pro'
        ? FLEX_IDENTITY.products.pro
        : FLEX_IDENTITY.displayName);

  return (
    <View
      style={[{ width: w, height: h, marginLeft: flush ? -Math.round(w * inset) : 0 }, style]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
    >
      <Image source={resolveLogo(variant, surface)} style={[{ width: w, height: h }, imageStyle]} resizeMode="contain" />
    </View>
  );
}

/** Small branding: the lime monogram. */
export function FlexMark({
  size = 32,
  surface = 'lime',
  flush,
  style,
}: {
  size?: number;
  surface?: LogoSurface;
  flush?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return <FlexLogo variant={FLEX_IDENTITY.usage.markLogo} surface={surface} height={size} flush={flush} style={style} />;
}

/** Headers: horizontal-on-dark. */
export function FlexHeaderLogo({ height = 36, flush, style }: { height?: number; flush?: boolean; style?: StyleProp<ViewStyle> }) {
  return <FlexLogo variant={FLEX_IDENTITY.usage.headerLogo} surface="dark" height={height} flush={flush} style={style} />;
}

/** Welcome: stacked-on-dark. */
export function FlexWelcomeLogo({ height = 120, flush, style }: { height?: number; flush?: boolean; style?: StyleProp<ViewStyle> }) {
  return <FlexLogo variant={FLEX_IDENTITY.usage.welcomeLogo} surface="dark" height={height} flush={flush} style={style} />;
}

/** Coach surfaces. */
export function FlexAiLockup({
  surface = 'dark',
  height = 40,
  flush,
  style,
}: {
  surface?: LogoSurface;
  height?: number;
  flush?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return <FlexLogo variant="flex-ai" surface={surface} height={height} flush={flush} style={style} />;
}

/** Premium surfaces. Branding only: never the purchase control itself. */
export function FlexProLockup({
  surface = 'dark',
  height = 40,
  flush,
  style,
}: {
  surface?: LogoSurface;
  height?: number;
  flush?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return <FlexLogo variant="flex-pro" surface={surface} height={height} flush={flush} style={style} />;
}

/** Round FLEX AI / FLEX PRO avatar, for message rows and identity tiles. */
export function FlexAvatar({
  product = 'ai',
  size = 32,
  style,
}: {
  product?: 'ai' | 'pro';
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden' }, style]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={product === 'ai' ? FLEX_IDENTITY.products.ai : FLEX_IDENTITY.products.pro}
    >
      <Image source={product === 'ai' ? brandFlexAi.avatar : brandFlexPro.avatar} style={{ width: size, height: size }} resizeMode="cover" />
    </View>
  );
}
