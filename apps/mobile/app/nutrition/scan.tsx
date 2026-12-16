import { Redirect } from 'expo-router';

/** Legacy meal-scan route — Snap is the universal capture surface. */
export default function MealScanRedirect() {
  return <Redirect href="/snap" />;
}
