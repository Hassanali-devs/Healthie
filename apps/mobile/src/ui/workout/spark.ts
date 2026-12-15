/** Short lines that react to how far into the exercise you are — not generic coach fluff. */
export function setSpark(logged: number, total: number, name: string): string | null {
  if (total <= 0) return null;
  const short = name.split(' ')[0] ?? 'Move';
  if (logged <= 0) return `First frame. Own the *${short.toLowerCase()}*.`;
  if (logged >= total) return `Every set is in. *${short}* is done.`;
  if (logged === total - 1) return `Last open set. Finish *clean*.`;
  if (logged === 1) return `One logged. Keep the *quality*.`;
  return `${logged} of ${total} in. Stay *sharp*.`;
}

export function volumeLine(sets: { weightKg: number | null; reps: number | null; completedAt: string | null }[], unit: 'metric' | 'imperial'): string | null {
  const done = sets.filter((set) => set.completedAt);
  if (!done.length) return null;
  const kg = done.reduce((sum, set) => sum + (set.weightKg ?? 0) * (set.reps ?? 0), 0);
  if (kg <= 0) return `${done.length} set${done.length === 1 ? '' : 's'} logged`;
  const shown = unit === 'imperial' ? Math.round(kg * 2.20462) : Math.round(kg);
  return `${shown.toLocaleString('en-US')} ${unit === 'imperial' ? 'lb' : 'kg'} moved`;
}
