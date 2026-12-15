import { coachConversation, type CoachContext, type CoachReply } from '@formiq/fitness-engine';

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'http://127.0.0.1:8787').replace(/\/$/, '');

export type CoachClientResult = CoachReply & {
  provider: 'local' | 'openai' | 'anthropic' | 'api-local';
};

/** Prefer API (optional Anthropic/OpenAI behind it). Always fall back to on-device conversation. */
export async function askCoach(context: CoachContext): Promise<CoachClientResult> {
  const local = coachConversation(context);
  if (local.safety.level !== 'normal') return { ...local, provider: 'local' };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const response = await fetch(`${API_URL}/v1/coach/reply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: context.message,
        completedSessionsThisWeek: context.completedSessionsThisWeek,
        plannedSessionsThisWeek: context.plannedSessionsThisWeek,
        mealsLoggedToday: context.mealsLoggedToday,
        latestCheckIn: context.latestCheckIn,
        conditionHints: context.conditionHints,
        medicationNames: context.medicationNames,
        displayName: context.displayName,
        goalLabel: context.goalLabel,
        balance: context.balance ?? null,
        latestGlucoseLabel: context.latestGlucoseLabel ?? null,
        latestBpLabel: context.latestBpLabel ?? null,
        latestSleepLabel: context.latestSleepLabel ?? null,
        medRhythmToday: context.medRhythmToday ?? null,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!response.ok) return { ...local, provider: 'local' };
    const json = (await response.json()) as CoachReply & {
      provider?: 'openai' | 'anthropic' | 'local';
    };
    if (!json?.message) return { ...local, provider: 'local' };
    const cloud =
      json.provider === 'openai' || json.provider === 'anthropic' ? json.provider : 'api-local';
    return {
      ...local,
      message: json.message,
      proposedActions: Array.isArray(json.proposedActions) ? json.proposedActions : local.proposedActions,
      followUpQuestions: Array.isArray(json.followUpQuestions) ? json.followUpQuestions : local.followUpQuestions,
      safety: json.safety ?? local.safety,
      provider: cloud,
    };
  } catch {
    return { ...local, provider: 'local' };
  }
}
