import { StyleSheet, View } from 'react-native';
import { Icon } from '@/src/ui/kit';
import { LivingPhoto } from '@/src/ui/media';
import { photos } from '@/src/ui/photos';
import { useTheme } from '@/src/ui/theme';
import { foodPhotoKey } from './foodPhoto';

/** The food's own photo, or an icon tile when there is none that really shows it. */
export function FoodThumb({ name, size = 56 }: { name: string; size?: number }) {
  const theme = useTheme();
  const key = foodPhotoKey(name);
  const box = { width: size, height: size, borderRadius: 16, overflow: 'hidden' as const };
  if (key) return <LivingPhoto source={photos[key]} style={box} intensity={0.25} />;
  return (
    <View style={[box, styles.tile, { backgroundColor: theme.primarySoft }]}>
      <Icon name="fuel" color={theme.primary} size={Math.round(size * 0.42)} />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center' },
});
