type Listener = () => void;

const listeners = new Set<Listener>();

/** Runs after a save earns a badge, wherever in the app that save happened. */
export function onUnlocked(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function announceUnlocked(): void {
  for (const listener of listeners) listener();
}
