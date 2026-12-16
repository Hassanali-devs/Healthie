import { Children, type ReactNode, useMemo } from 'react';
import { Platform, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';

export const breakpoints = {
  phone: 0,
  tablet: 720,
  desktop: 1100,
  wide: 1400,
} as const;

export function useResponsive() {
  const { width, height } = useWindowDimensions();
  return useMemo(() => {
    // Guard against a 0-width first frame on iOS Fabric — treat as phone until real metrics arrive.
    const safeWidth = width > 0 ? width : 390;
    const isTablet = safeWidth >= breakpoints.tablet;
    const isDesktop = safeWidth >= breakpoints.desktop;
    const isWide = safeWidth >= breakpoints.wide;
    const isLandscape = safeWidth > height;
    const contentMax = isWide ? 1180 : isDesktop ? 980 : isTablet ? 740 : safeWidth;
    const gutter = isDesktop ? 28 : isTablet ? 24 : 20;
    const columns = isWide ? 3 : isDesktop || (isTablet && !isLandscape) ? 2 : isTablet && isLandscape ? 3 : 1;
    const dual = safeWidth >= breakpoints.tablet;
    return {
      width: safeWidth,
      height,
      isPhone: !isTablet,
      isTablet,
      isDesktop,
      isWide,
      isLandscape,
      isWeb: Platform.OS === 'web',
      contentMax,
      gutter,
      columns,
      dual,
      heroHeight: isDesktop ? 300 : isTablet ? 260 : 230,
      tabBarMax: isDesktop ? 720 : isTablet ? 640 : undefined,
      // Floating pill (~72) + SnapFab overhang (~10) + gap above home indicator (~16).
      // Safe-area inset is added separately by TabScreen — do not bake it in here.
      tabBottomPad: isDesktop ? 100 : 108,
      titleSize: isDesktop ? 40 : isTablet ? 36 : 34,
      sectionGap: isDesktop ? 18 : 12,
    };
  }, [width, height]);
}

/**
 * Centers page content and caps width so layouts breathe on large screens.
 * On phones: stretch to the full window width with a numeric width — percentage
 * width + maxWidth + alignSelf:center inside a ScrollView shrink-wraps on iOS
 * Yoga/Fabric and leaves a black void beside the content.
 */
export function ResponsiveShell({
  children,
  style,
  maxWidth,
  noPad,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  maxWidth?: number;
  noPad?: boolean;
}) {
  const { contentMax, gutter, isWeb, isPhone, width } = useResponsive();
  const cap = maxWidth ?? contentMax;
  const shellWidth = isPhone ? width : Math.min(width, cap);

  return (
    <View
      style={[
        {
          width: shellWidth,
          maxWidth: isPhone ? undefined : cap,
          alignSelf: isPhone ? 'stretch' : 'center',
          paddingHorizontal: noPad ? 0 : gutter,
          ...(isWeb ? ({ marginLeft: 'auto', marginRight: 'auto' } as ViewStyle) : null),
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** Multi-column wrapping grid that adapts to breakpoint. */
export function ResponsiveGrid({
  children,
  gap = 12,
  forceColumns,
  style,
}: {
  children: ReactNode;
  gap?: number;
  forceColumns?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { columns, width } = useResponsive();
  const cols = Math.max(1, forceColumns ?? columns);
  const items = Children.toArray(children).filter(Boolean);
  if (cols === 1) {
    return <View style={[{ width: '100%', gap }, style]}>{items}</View>;
  }

  const widthPercent = `${(100 - gap * (cols - 1) * 0.15) / cols}%` as `${number}%`;
  // Keep minWidth well under half the window so 2-col cards never force a single
  // column to overflow and leave a black gap on the opposite side.
  const minCol = Math.min(cols >= 3 ? 200 : 240, Math.floor((width - gap) / cols) - 8);

  return (
    <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap, width: '100%' }, style]}>
      {items.map((child, index) => (
        <View
          key={index}
          style={{
            flexGrow: 1,
            flexBasis: cols >= 3 ? '30%' : '46%',
            maxWidth: cols >= 3 ? '32.5%' : '49%',
            minWidth: Math.max(140, minCol),
            width: widthPercent,
          }}
        >
          {child}
        </View>
      ))}
    </View>
  );
}

/** Side-by-side on tablet+, stacked on phone. */
export function ResponsiveSplit({
  left,
  right,
  gap = 16,
  leftFlex = 1.15,
  rightFlex = 1,
  style,
}: {
  left: ReactNode;
  right: ReactNode;
  gap?: number;
  leftFlex?: number;
  rightFlex?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { dual } = useResponsive();
  if (!left && !right) return null;
  if (!right) return <View style={[{ width: '100%' }, style]}>{left}</View>;
  if (!left) return <View style={[{ width: '100%' }, style]}>{right}</View>;
  return (
    <View style={[{ flexDirection: dual ? 'row' : 'column', gap, width: '100%' }, style]}>
      <View style={{ flex: dual ? leftFlex : undefined, minWidth: 0, width: dual ? undefined : '100%' }}>{left}</View>
      <View style={{ flex: dual ? rightFlex : undefined, minWidth: 0, width: dual ? undefined : '100%' }}>{right}</View>
    </View>
  );
}
