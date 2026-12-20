import {
  coachRequestSchema,
  coachResponseSchema,
  coachTranscribeRequestSchema,
  snapAnalyzeRequestSchema,
  type CoachResponse,
} from '@flex/contracts';
import {
  buildWeeklyDietPlan,
  buildWeeklyPlan,
  coachConversation,
  coachFixedReply,
  EXERCISES,
  searchFoods,
  type CoachContext,
  type Equipment,
  type Experience,
  type Goal,
  type WeeklyPlan,
} from '@flex/fitness-engine';
import Fastify, { type FastifyInstance } from 'fastify';
import { requireCaller } from './auth.js';
import { generateCoachReply } from './llmCoach.js';
import { labReportRequestSchema, readLabReport } from './labReport.js';
import { analyzeMealPhoto } from './mealVision.js';
import { analyzeSnap, lookupBarcodeProduct } from './snapVision.js';
import { transcribeCoachAudio } from './transcribe.js';
import { searchUsdaFdc, usdaApiKey } from './usdaFdc.js';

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
    const key = usdaApiKey();
    if (key) {
      try {
        const foods = await searchUsdaFdc(query, key);
        return {
          source: 'usda-fdc',
          notice:
            'Nutrient values from USDA FoodData Central. Allergen completeness is not guaranteed — verify labels.',
          foods,
        };
      } catch {
        // Fall through to fixtures when USDA is unreachable.
      }
    }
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

  app.post('/v1/meal-plans/propose', async (request, reply) => {
    const body = request.body as {
      allergens?: string[];
      dietPattern?: string;
      goal?: Goal;
      conditionIds?: string[];
      targetKcal?: number | null;
      proteinG?: number | null;
      hideCalories?: boolean;
      trainingPlan?: WeeklyPlan | null;
      journeyId?: string | null;
      fuelFocus?: string | null;
      mealsPerDay?: 3 | 4;
      weekKey?: string;
    };
    try {
      const plan = buildWeeklyDietPlan({
        allergens: body.allergens ?? [],
        dietPattern: body.dietPattern,
        goal: body.goal ?? 'fitness',
        conditionIds: body.conditionIds,
        targetKcal: body.targetKcal ?? null,
        proteinG: body.proteinG ?? null,
        hideCalories: !!body.hideCalories,
        trainingPlan: body.trainingPlan ?? null,
        journeyId: body.journeyId ?? null,
        fuelFocus: body.fuelFocus ?? null,
        mealsPerDay: body.mealsPerDay ?? 4,
        weekKey: body.weekKey,
      });
      return { plan, status: 'proposed', applied: false };
    } catch (error) {
      return reply.code(400).send({
        error: 'meal_plan_rejected',
        message: error instanceof Error ? error.message : 'Could not build a meal plan.',
      });
    }
  });

  app.post('/v1/coach/transcribe', async (request, reply) => {
    const userId = await requireCaller(request, reply, 'voice');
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
    const userId = await requireCaller(request, reply, 'coach');
    if (!userId) return;

    const parsed = coachRequestSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: 'invalid_request' });
    if (parsed.data.importedHealth !== undefined) {
      return reply.code(400).send({
        error: 'imported_health_not_accepted',
        message: 'Imported health records stay on the device. This endpoint only accepts manual log counts.',
      });
    }
    const context: CoachContext = parsed.data;
    const fixed = coachFixedReply(context);
    const written = fixed ? null : await generateCoachReply(context);
    const local = fixed ?? coachConversation(context);
    const bubbles = written?.bubbles ?? local.bubbles ?? [local.message];
    const answer: CoachResponse = coachResponseSchema.parse({
      message: bubbles.join('\n\n'),
      bubbles,
      observations: local.observations.map((item) => ({ ...item, measuredAt: null })),
      dataCoverage: local.dataCoverage,
      confidence: local.confidence,
      safety: written?.safety ?? local.safety,
      proposedActions: written?.proposedActions ?? local.proposedActions,
      followUpQuestions: written?.followUpQuestions ?? local.followUpQuestions,
      memoryUpdates: written?.memoryUpdates ?? [],
      forget: written?.forget ?? [],
      sources: written?.sources ?? [],
    });
    return { ...answer, provider: written?.provider ?? 'local' };
  });

  /** A blood test report, read into marker values. The file isn't kept: it goes to the model and back. */
  app.post('/v1/coach/report', async (request, reply) => {
    const userId = await requireCaller(request, reply, 'report');
    if (!userId) return;
    const parsed = labReportRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      const tooLarge = parsed.error.issues.some((issue) => issue.code === 'too_big');
      return reply.code(tooLarge ? 413 : 400).send(tooLarge ? { error: 'too_large', message: 'That file is too large. Send a photo of the results page instead.' } : { error: 'invalid_request', message: 'Send a photo or PDF of the report.' });
    }
    const outcome = await readLabReport(parsed.data);
    if (!outcome.ok) return reply.code(outcome.status).send({ error: outcome.error, message: outcome.message });
    return outcome.report;
  });

  /** Legacy meal vision — kept for older clients; prefer /v1/snap/analyze. */
  app.post('/v1/meals/vision', async (request, reply) => {
    const userId = await requireCaller(request, reply, 'snap');
    if (!userId) return;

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
    const userId = await requireCaller(request, reply, 'snap');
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
    const userId = await requireCaller(request, reply, 'lookup');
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
