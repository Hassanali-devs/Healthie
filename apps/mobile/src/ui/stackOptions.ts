export const stackScreenOptions = {
  headerShown: false,
  contentStyle: { backgroundColor: '#000000' },
  // iOS takes the clock and battery colour from the screen, not from <StatusBar>. Without this they are black on black in light mode.
  statusBarStyle: 'light' as const,
  // slide_from_right keeps the iOS edge swipe-back gesture working; fade_from_bottom does not.
  animation: 'slide_from_right' as const,
  animationDuration: 280,
  gestureEnabled: true,
  fullScreenGestureEnabled: true,
};

/** Signup and intake dissolve frame-to-frame on black, so the whole flow plays as one continuous film. */
export const filmScreenOptions = {
  ...stackScreenOptions,
  animation: 'fade' as const,
  animationDuration: 420,
};
