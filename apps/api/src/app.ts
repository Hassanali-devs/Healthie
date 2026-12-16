import {
  coachRequestSchema,
  coachResponseSchema,
  coachTranscribeRequestSchema,
  snapAnalyzeRequestSchema,
} from '@flex/contracts';
import {
  buildWeeklyPlan,
  coachConversation,
  EXERCISES,
  searchFoods,
  type Equipment,
  type Experience,
  type Goal,
} from '@flex/fitness-engine';
import Fastify, { type FastifyInstance } from 'fastify';
import { requireSnapAuth } from './auth.js';
import { generateCoachMessage } from './llmCoach.js';
import { analyzeMealPhoto } from './mealVision.js';
import { analyzeSnap, lookupBarcodeProduct } from './snapVision.js';
import { transcribeCoachAudio } from './transcribe.js';

export function buildApp(): FastifyInstance {
  const app = Fastify({
    logger: false,
    bodyLimit: 12 * 1024 * 1024,
  });

  app.get('/health', async () => ({ ok: true, service: 'flex-api', healthSync: 'not-accepted' }));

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

  app.post('/v1/coach/transcribe', async (request, reply) => {
    const userId = await requireSnapAuth(request, reply);
    if (!userId) return;

    const parsed = coachTranscribeRequestSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request', message: 'Invalid voice payload.' });

    const result = await transcribeCoachAudio(parsed.data);
    if (!result.ok) {
      const code =
        result.error === 'too_large' ? 413 : result.error === 'missing_key' ? 503 : result.error === 'empty' ? 422 : 502;
      return reply.code(code).send({ error: result.error, message: result.message });
    }
    return { text: result.text, provider: result.provider, model: result.model };
  });

  app.post('/v1/coach/reply', async (request, reply) => {
    const userId = await requireSnapAuth(request, reply);
    if (!userId) return;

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
      experience: parsed.data.experience ?? null,
      daysPerWeek: parsed.data.daysPerWeek ?? null,
      sessionMinutes: parsed.data.sessionMinutes ?? null,
      equipment: parsed.data.equipment,
      limitationTags: parsed.data.limitationTags,
      allergens: parsed.data.allergens,
      dietPattern: parsed.data.dietPattern,
      todayPlan: parsed.data.todayPlan ?? null,
      weekPlanSummary: parsed.data.weekPlanSummary,
      macrosToday: parsed.data.macrosToday ?? null,
      waterMlToday: parsed.data.waterMlToday ?? null,
      activeSessionLabel: parsed.data.activeSessionLabel ?? null,
      recentSessionLabels: parsed.data.recentSessionLabels,
      activeJourney: parsed.data.activeJourney ?? null,
      conversationTail: parsed.data.conversationTail,
      memoryNotes: parsed.data.memoryNotes,
      userSnapshot: parsed.data.userSnapshot,
      recentSnaps: parsed.data.recentSnaps,
    };
    const local = coachConversation(context);
    // Urgent/caution safety never goes through the LLM.
    const llm =
      local.safety.level === 'normal'
        ? await generateCoachMessage(context)
        : {
            message: local.message,
            provider: 'local' as const,
            proposedActions: local.proposedActions,
            followUpQuestions: local.followUpQuestions,
            memoryUpdates: [] as { key: string; value: string; kind?: string }[],
          };
    // When the LLM answered, trust its (possibly empty) actions — never refill local spam.
    const rawActions =
      llm.provider === 'local' ? (llm.proposedActions?.length ? llm.proposedActions : local.proposedActions) : (llm.proposedActions ?? []);
    const proposedActions = rawActions.slice(0, 1).map((action) => ({
      ...action,
      payload: action.payload ?? {},
      requiresConfirmation: true as const,
    }));
    const followUpQuestions =
      llm.provider === 'local'
        ? (llm.followUpQuestions?.length ? llm.followUpQuestions : local.followUpQuestions).slice(0, 1)
        : (llm.followUpQuestions ?? []).slice(0, 1);
    const replyBody = {
      ...local,
      message: llm.message,
      proposedActions,
      followUpQuestions,
      memoryUpdates: ('memoryUpdates' in llm ? llm.memoryUpdates : undefined) ?? [],
    };
    const validated = coachResponseSchema.parse({
      ...replyBody,
      observations: replyBody.observations.map((item) => ({ ...item, measuredAt: null })),
      proposedActions,
      memoryUpdates: replyBody.memoryUpdates,
    });
    return { ...validated, provider: llm.provider };
  });

  /** Legacy meal vision — kept for older clients; prefer /v1/snap/analyze. */
  app.post('/v1/meals/vision', async (request, reply) => {
    const body = request.body as {
      imageBase64?: string;
      mimeType?: string;
      source?: 'sample' | 'camera' | 'library';
    };
    if (body.source !== 'sample' && body.imageBase64 && body.imageBase64.length > 6_000_000) {
      return reply.code(413).send({ error: 'too_large', message: 'Image is too large.' });
    }
    const result = await analyzeMealPhoto(body);
    return result;
  });

  app.post('/v1/snap/analyze', async (request, reply) => {
    const userId = await requireSnapAuth(request, reply);
    if (!userId) return;

    // Soft-fail profile context: a too-long memory note must not block photo analysis.
    let parsed = snapAnalyzeRequestSchema.safeParse(request.body);
    if (!parsed.success && request.body && typeof request.body === 'object') {
      const { profile: _ignored, ...withoutProfile } = request.body as Record<string, unknown>;
      parsed = snapAnalyzeRequestSchema.safeParse(withoutProfile);
    }
    if (!parsed.success) {
      return reply.code(400).send({ error: 'invalid_request', message: 'Invalid snap request.' });
    }

    if (parsed.data.imageBase64 && parsed.data.imageBase64.length > 6_000_000) {
      return reply.code(413).send({ error: 'too_large', message: 'Image is too large. Retake closer or lower quality.' });
    }

    const outcome = await analyzeSnap(parsed.data);
    if (outcome.ok === false) {
      const status =
        outcome.error.error === 'too_large'
          ? 413
          : outcome.error.error === 'invalid_request'
            ? 400
            : 502;
      return reply.code(status).send(outcome.error);
    }
    return outcome.result;
  });

  app.get('/v1/products/:barcode', async (request, reply) => {
    const userId = await requireSnapAuth(request, reply);
    if (!userId) return;

    const barcode = (request.params as { barcode?: string }).barcode ?? '';
    const outcome = await lookupBarcodeProduct(barcode);
    if (outcome.ok === false) {
      return reply.code(404).send(outcome.error);
    }
    return outcome.result;
  });

  return app;
}
