import { runBadges } from './assets';

export type DistanceBadgeId = keyof typeof runBadges;

export type DistanceBadge = {
  id: DistanceBadgeId;
  label: string;
  distanceM: number;
  earned: boolean;
  progress: number;
};

const MILESTONES: { id: DistanceBadgeId; label: string; distanceM: number }[] = [
  { id: '1k', label: '1K', distanceM: 1000 },
  { id: '5k', label: '5K', distanceM: 5000 },
  { id: '10k', label: '10K', distanceM: 10000 },
  { id: '21k', label: 'Half Marathon', distanceM: 21097 },
  { id: '42k', label: 'Marathon', distanceM: 42195 },
];

/** Best single-run distance unlocks (honest — no fabricated unlocks). */
export function distanceBadges(bestDistanceM: number): DistanceBadge[] {
  return MILESTONES.map((m) => ({
    id: m.id,
    label: m.label,
    distanceM: m.distanceM,
    earned: bestDistanceM >= m.distanceM,
    progress: Math.min(1, bestDistanceM / m.distanceM),
  }));
}

export function badgeArt(id: DistanceBadgeId, earned: boolean) {
  return earned ? runBadges[id].earned : runBadges[id].locked;
}
