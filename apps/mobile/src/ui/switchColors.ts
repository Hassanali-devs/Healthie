import { Platform } from 'react-native';

/** Browsers paint an "on" thumb teal unless told otherwise; phones keep the system white thumb. */
export function switchColors(theme: { primary: string; cardMuted: string }) {
  const track = { trackColor: { true: theme.primary, false: theme.cardMuted } };
  return Platform.OS === 'web' ? { ...track, thumbColor: '#FFFFFF', activeThumbColor: '#FFFFFF' } : track;
}
