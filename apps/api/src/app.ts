import { coachRequestSchema, coachResponseSchema } from '@formiq/contracts';
import {
  buildWeeklyPlan,
  coachConversation,
  EXERCISES,
  searchFoods,
  type Equipment,
  type Experience,
  type Goal,
} from '@formiq/fitness-engine';
import Fastify, { type FastifyInstance } from 'fastify';
import { generateCoachMessage } from './llmCoach.js';
import { analyzeMealPhoto } from './mealVision.js';

export function buildApp(): FastifyInstance {
  const app = Fastify({ logger: false });

  app.get('/health', async () => ({ ok: true, service: 'formiq-api', healthSync: 'not-accepted' }));

  app.get('/v1/exercises', async () => ({
    exercises: EXERCISES.map((exercise) => ({
      id: exercise.id,
      name: exercise.name,
      equipment: exercise.equipment,
      videoStatus: 'not-licensed',
      reviewStatus: 'draft',
    })),
  }));

  app.get('/v1/foods/search', async (request) => {
    const query = (request.query as { q?: string }).q ?? '';
    return {
      source: 'fixture-approximate',
      notice: 'USDA is not configured. These are labeled approximate fixtures, not verified database records.',
      foods: searchFoods(query),
    };
  });

  app.post('/v1/plans/propose', async (request, reply) => {
    const body = request.body as {
      goal?: Goal;
      daysPerWeek?: number;
      equipment?: Equipment[];
      experience?: Experience;
      sessionMinutes?: number;
      limitationTags?: string[];
    };
    try {
      const plan = buildWeeklyPlan({
        goal: body.goal ?? 'fitness',
        daysPerWeek: body.daysPerWeek ?? 3,
        equipment: body.equipment ?? ['bodyweight'],
        experience: body.experience ?? 'beginner',
        sessionMinutes: body.sessionMinutes ?? 40,
        limitationTags: body.limitationTags ?? [],
      });
      return { plan, status: 'proposed', applied: false };
    } catch (error) {
      return reply.code(400).send({ error: 'plan_rejected', message: error instanceof Error ? error.message : 'Could not build a plan.' });
    }
  });

  app.post('/v1/coach/reply', async (request, reply) => {
    const parsed = coachRequestSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request' });
    if (parsed.data.importedHealth !== undefined) {
      return reply.code(400).send({
        error: 'imported_health_not_accepted',
        message: 'Imported health records stay on the device. This endpoint only accepts manual log counts.',
      });
    }
    const context = {
      message: parsed.data.message,
      completedSessionsThisWeek: parsed.data.completedSessionsThisWeek,
      plannedSessionsThisWeek: parsed.data.plannedSessionsThisWeek,
      mealsLoggedToday: parsed.data.mealsLoggedToday,
      latestCheckIn: parsed.data.latestCheckIn,
      conditionHints: parsed.data.conditionHints,
      medicationNames: parsed.data.medicationNames,
      displayName: parsed.data.displayName,
      goalLabel: parsed.data.goalLabel,
      balance: parsed.data.balance ?? null,
      latestGlucoseLabel: parsed.data.latestGlucoseLabel ?? null,
      latestBpLabel: parsed.data.latestBpLabel ?? null,
      latestSleepLabel: parsed.data.latestSleepLabel ?? null,
      medRhythmToday: parsed.data.medRhythmToday ?? null,
    };
    const local = coachConversation(context);
    // Urgent/caution safety never goes through the LLM.
    const llm =
      local.safety.level === 'normal'
        ? await generateCoachMessage(context)
        : { message: local.message, provider: 'local' as const };
    const replyBody = { ...local, message: llm.message };
    const validated = coachResponseSchema.parse({
      ...replyBody,
      observations: replyBody.observations.map((item) => ({ ...item, measuredAt: null })),
      proposedActions: replyBody.proposedActions.map((action) => ({ ...action, payload: {} })),
    });
    return { ...validated, provider: llm.provider };
  });

  app.post('/v1/meals/vision', async (request, reply) => {
    const body = request.body as {
      imageBase64?: string;
      mimeType?: string;
      source?: 'sample' | 'camera' | 'library';
    };
    if (body.source !== 'sample' && body.imageBase64 && body.imageBase64.length > 4_000_000) {
      return reply.code(413).send({ error: 'image_too_large' });
    }
    const result = await analyzeMealPhoto(body);
    return result;
  });

  return app;
}
