/** Catalogue rows carry developer wording for where a value came from. Say it in plain words. */
export function foodSourceLabel(source: string): string {
  if (source === 'fixture-approximate') return 'Approximate';
  if (source === 'usda-fdc') return 'USDA';
  if (source === 'custom') return 'Your food';
  if (source === 'snap-estimate') return 'Snap estimate';
  if (source === 'coach-estimate') return 'Coach estimate';
  return source;
}

export function foodNoteText(note: string): string {
  return note
    .replace(/Approximate fixture for/i, 'Approximate values for')
    .replace(/Approximate fixture\./i, 'Approximate values.')
    .replace(/\s*Not a live USDA record\./i, '')
    .trim();
}

export function mealForNow(now = new Date()): 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack' {
  const hour = now.getHours();
  if (hour >= 4 && hour < 11) return 'Breakfast';
  if (hour >= 11 && hour < 16) return 'Lunch';
  if (hour >= 18 && hour < 23) return 'Dinner';
  return 'Snack';
}

export function servingsText(servings: number): string {
  return `${servings} serving${servings === 1 ? '' : 's'}`;
}
