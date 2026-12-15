export const stackScreenOptions = {
  headerShown: false,
  contentStyle: { backgroundColor: '#000000' },
  animation: 'fade_from_bottom' as const,
  animationDuration: 280,
  gestureEnabled: true,
};

/** Signup and intake dissolve frame-to-frame on black, so the whole flow plays as one continuous film. */
export const filmScreenOptions = {
  ...stackScreenOptions,
  animation: 'fade' as const,
  animationDuration: 420,
};
