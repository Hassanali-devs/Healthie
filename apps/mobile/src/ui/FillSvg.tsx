import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg from 'react-native-svg';

/**
 * A drawing that covers its whole card. An Svg with no size falls back to 150 px tall in a browser, which left a hard
 * line across taller cards; one sized in percent leaves out the card's padding on iOS. So a View does the filling.
 */
export function FillSvg({ children }: { children: ReactNode }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        {children}
      </Svg>
    </View>
  );
}
