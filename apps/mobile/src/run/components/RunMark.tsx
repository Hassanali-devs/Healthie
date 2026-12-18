import { Image, type ImageStyle, type StyleProp } from 'react-native';
import { runIconPng, type RunIconName } from '../assets';

export function RunMark({
  name,
  tone = 'white',
  size = 22,
  style,
}: {
  name: RunIconName;
  tone?: 'lime' | 'white';
  size?: number;
  style?: StyleProp<ImageStyle>;
}) {
  const source = runIconPng[name][tone];
  return (
    <Image
      source={source}
      style={[{ width: size, height: size }, style]}
      resizeMode="contain"
      accessibilityIgnoresInvertColors
    />
  );
}
