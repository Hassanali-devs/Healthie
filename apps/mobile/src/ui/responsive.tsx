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
    const isTablet = width >= breakpoints.tablet;
    const isDesktop = width >= breakpoints.desktop;
    const isWide = width >= breakpoints.wide;
    const isLandscape = width > height;
    const contentMax = isWide ? 1180 : isDesktop ? 980 : isTablet ? 740 : Math.min(width, 560);
    const gutter = isDesktop ? 28 : isTablet ? 24 : 20;
    const columns = isWide ? 3 : isDesktop || (isTablet && !isLandscape) ? 2 : isTablet && isLandscape ? 3 : 1;
    const dual = width >= breakpoints.tablet;
    return {
      width,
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
      tabBottomPad: isDesktop ? 110 : 120,
      titleSize: isDesktop ? 40 : isTablet ? 36 : 34,
      sectionGap: isDesktop ? 18 : 12,
    };
  }, [width, height]);
}

/** Centers page content and caps width so layouts breathe on large screens. */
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
  const { contentMax, gutter, isWeb } = useResponsive();
  return (
    <View
      style={[
        {
          width: '100%',
          maxWidth: maxWidth ?? contentMax,
          alignSelf: 'center',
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
  const { columns } = useResponsive();
  const cols = Math.max(1, forceColumns ?? columns);
  const items = Children.toArray(children).filter(Boolean);
  if (cols === 1) {
    return <View style={[{ gap }, style]}>{items}</View>;
  }

  const widthPercent = `${(100 - gap * (cols - 1) * 0.15) / cols}%` as `${number}%`;

  return (
    <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap }, style]}>
      {items.map((child, index) => (
        <View
          key={index}
          style={{
            flexGrow: 1,
            flexBasis: cols >= 3 ? '30%' : '46%',
            maxWidth: cols >= 3 ? '32.5%' : '49%',
            minWidth: cols >= 3 ? 200 : 240,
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
  if (!right) return <View style={style}>{left}</View>;
  if (!left) return <View style={style}>{right}</View>;
  return (
    <View style={[{ flexDirection: dual ? 'row' : 'column', gap }, style]}>
      <View style={{ flex: dual ? leftFlex : undefined, minWidth: 0 }}>{left}</View>
      <View style={{ flex: dual ? rightFlex : undefined, minWidth: 0 }}>{right}</View>
    </View>
  );
}
