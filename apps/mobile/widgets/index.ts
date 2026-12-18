/** Side-effect registration for home screen widgets (expo-widgets). */
import './SnapWidget';
import './TodayWidget';
import './FuelWidget';
import './StreakWidget';
import './QuickActionsWidget';

export { default as SnapWidget } from './SnapWidget';
export { default as TodayWidget } from './TodayWidget';
export { default as FuelWidget } from './FuelWidget';
export { default as StreakWidget } from './StreakWidget';
export { default as QuickActionsWidget } from './QuickActionsWidget';

export { default as WorkoutSessionLiveActivity } from './live/WorkoutSessionLiveActivity';
export { default as OutdoorRunLiveActivity } from './live/OutdoorRunLiveActivity';
export { default as SnapAnalysisLiveActivity } from './live/SnapAnalysisLiveActivity';
export { default as HealthSyncLiveActivity } from './live/HealthSyncLiveActivity';
export { default as CoachVoiceLiveActivity } from './live/CoachVoiceLiveActivity';