import { z } from 'zod';

export const healthSourceSchema = z.enum(['healthkit', 'health_connect', 'samsung_direct']);

export const accessStateSchema = z.enum([
  'unsupported',
  'notRequested',
  'requested',
  'available',
  'noData',
  'revokedOrUnavailable',
  'error',
]);

export const sampleSchema = z.object({
  provider: healthSourceSchema,
  origin: z.string().min(1),
  externalId: z.string().min(1),
  metric: z.string().min(1),
  startAt: z.string().datetime(),
  endAt: z.string().datetime(),
  unit: z.string().min(1),
  value: z.number().finite(),
  quality: z.enum(['measured', 'device_estimate', 'manual']),
});

export const scopeSchema = z.object({
  metric: z.string().min(1),
  access: z.enum(['read', 'write']),
});

export const permissionResultSchema = z.object({
  metric: z.string(),
  access: z.enum(['read', 'write']),
  state: accessStateSchema,
  detail: z.string().optional(),
});

export const coachObservationSchema = z.object({
  metric: z.string(),
  value: z.number().nullable(),
  unit: z.string(),
  measuredAt: z.string().nullable(),
  sourceId: z.string(),
});

export const proposedActionSchema = z.object({
  id: z.string(),
  type: z.enum([
    'log-meal',
    'open-train',
    'adjust-session',
    'open-health',
    'open-recovery',
    'weekly',
    'adjust-diet',
    'open-diet',
    'log-food',
    'log-planned-meal',
    'log-water',
    'log-weight',
    'log-sleep',
    'log-check-in',
    'log-measurements',
    'log-bp',
    'log-glucose',
    'log-meds',
    'log-workout',
    'log-run',
    'open-screen',
    'swap-exercise',
    'move-session',
    'rebuild-plan',
    'set-targets',
    'set-reminder',
    'suggest-supplement',
  ]),
  title: z.string(),
  rationale: z.string(),
  payload: z.record(z.string(), z.unknown()).default({}),
  requiresConfirmation: z.literal(true),
});

const planDaySummarySchema = z.object({
  label: z.string(),
  kind: z.enum(['training', 'rest']),
  minutes: z.number().optional(),
  exerciseNames: z.array(z.string()).max(12).optional(),
});

export const snapKindSchema = z.enum([
  'meal',
  'drink',
  'packaged_product',
  'nutrition_label',
  'menu',
  'grocery_shelf',
  'not_food',
  'unclear',
]);

/** Recent snap summary for coach context. */
export const recentSnapSchema = z.object({
  title: z.string().max(120),
  kind: snapKindSchema,
  verdict: z.enum(['great', 'ok', 'caution', 'avoid']),
  kcal: z.number().nullable().optional(),
  logged: z.boolean(),
  localDate: z.string().max(12),
});

export const coachRequestSchema = z.object({
  message: z.string().min(1).max(2000),
  completedSessionsThisWeek: z.number().int().nonnegative(),
  plannedSessionsThisWeek: z.number().int().nonnegative(),
  runsThisWeek: z.number().int().nonnegative().optional(),
  mealsLoggedToday: z.number().int().nonnegative(),
  latestCheckIn: z
    .object({
      energy: z.number().int().min(1).max(5),
      soreness: z.number().int().min(1).max(5),
      stress: z.number().int().min(1).max(5),
    })
    .nullable(),
  conditionHints: z.array(z.string()).max(8).optional(),
  medicationNames: z.array(z.string()).max(12).optional(),
  displayName: z.string().max(80).optional(),
  goalLabel: z.string().max(40).optional(),
  balance: z
    .object({
      status: z.string(),
      headline: z.string(),
      detail: z.string(),
      loggedKcal: z.number(),
      targetKcal: z.number().nullable(),
    })
    .nullable()
    .optional(),
  latestGlucoseLabel: z.string().max(40).nullable().optional(),
  latestBpLabel: z.string().max(40).nullable().optional(),
  latestSleepLabel: z.string().max(40).nullable().optional(),
  medRhythmToday: z.boolean().nullable().optional(),
  // Rich context (optional — keeps older clients working)
  experience: z.string().max(40).nullable().optional(),
  daysPerWeek: z.number().int().nullable().optional(),
  sessionMinutes: z.number().int().nullable().optional(),
  equipment: z.array(z.string()).max(12).optional(),
  limitationTags: z.array(z.string()).max(12).optional(),
  allergens: z.array(z.string()).max(12).optional(),
  dietPattern: z.string().max(80).optional(),
  todayPlan: planDaySummarySchema.nullable().optional(),
  weekPlanSummary: z.array(planDaySummarySchema).max(14).optional(),
  macrosToday: z
    .object({
      proteinG: z.number(),
      carbsG: z.number(),
      fatG: z.number(),
      proteinTarget: z.number().nullable().optional(),
    })
    .nullable()
    .optional(),
  waterMlToday: z.number().nullable().optional(),
  activeSessionLabel: z.string().max(80).nullable().optional(),
  recentSessionLabels: z.array(z.string()).max(5).optional(),
  activeJourney: z
    .object({
      id: z.string().max(64),
      title: z.string().max(80),
      week: z.number().int().positive(),
      durationWeeks: z.number().int().positive(),
      phaseName: z.string().max(80).nullable().optional(),
    })
    .nullable()
    .optional(),
  conversationTail: z
    .array(
      z.object({
        role: z.enum(['user', 'coach']),
        body: z.string().max(600),
      }),
    )
    .max(16)
    .optional(),
  memoryNotes: z.array(z.string().max(200)).max(24).optional(),
  userSnapshot: z
    .object({
      name: z.string().max(80).nullable().optional(),
      goal: z.string().max(40).nullable().optional(),
      experience: z.string().max(40).nullable().optional(),
      conditions: z.array(z.string()).max(12).optional(),
      meds: z.array(z.string()).max(12).optional(),
      allergens: z.array(z.string()).max(12).optional(),
      limitations: z.array(z.string()).max(12).optional(),
      equipment: z.array(z.string()).max(12).optional(),
    })
    .optional(),
  recentSnaps: z.array(recentSnapSchema).max(8).optional(),
  hasDietPlan: z.boolean().optional(),
  dietPlanSummary: z.string().max(240).nullable().optional(),
  plannedMealSlotsToday: z.number().int().nonnegative().optional(),
  matchedMealSlotsToday: z.number().int().nonnegative().optional(),
  commitments: z.array(z.string().max(200)).max(8).optional(),
  followUpsDue: z.array(z.string().max(200)).max(8).optional(),
  hideCalories: z.boolean().optional(),
  suggestedDietSwap: z
    .object({
      weekday: z.number().int().min(0).max(6),
      mealType: z.enum(['Breakfast', 'Lunch', 'Dinner', 'Snack']),
      fromRecipeId: z.string().max(64),
      fromRecipeName: z.string().max(120),
      recipeId: z.string().max(64),
      recipeName: z.string().max(120),
      servings: z.number().positive().max(5),
    })
    .nullable()
    .optional(),
  // Everything below came with the coach that can search, log and speak first. Older apps don't send it.
  /** The phone's own clock. */
  clock: z
    .object({
      localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      localTime: z.string().regex(/^\d{2}:\d{2}$/),
      weekday: z.enum(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']),
      timeZone: z.string().max(64),
    })
    .optional(),
  /** The coach's notes on this person, written on the phone from its own logs. */
  dossier: z
    .array(z.object({ title: z.string().max(80), lines: z.array(z.string().max(420)).max(40) }))
    .max(16)
    .optional(),
  /** The conversation before `message`, oldest first. */
  history: z
    .array(z.object({ role: z.enum(['user', 'coach']), body: z.string().max(1500), at: z.string().max(20).optional() }))
    .max(30)
    .optional(),
  /** Action types this app version can carry out. */
  supportedActions: z.array(z.string().max(32)).max(40).optional(),
  /** The coach speaks first; `message` isn't something the person wrote. */
  opening: z.boolean().optional(),
  importedHealth: z.unknown().optional(),
});

export const coachResponseSchema = z.object({
  message: z.string(),
  observations: z.array(coachObservationSchema),
  dataCoverage: z.enum(['low', 'medium', 'high']),
  confidence: z.enum(['low', 'medium', 'high']),
  safety: z.object({
    level: z.enum(['normal', 'caution', 'urgent']),
    reason: z.string().optional(),
  }),
  proposedActions: z.array(proposedActionSchema),
  followUpQuestions: z.array(z.string()),
  memoryUpdates: z
    .array(
      z.object({
        key: z.string().max(64),
        value: z.string().max(280),
        kind: z.string().max(32).optional(),
      }),
    )
    .max(6)
    .optional(),
  /** `message` as the separate texts a person would send. */
  bubbles: z.array(z.string().max(1200)).max(4).optional(),
  /** Memory keys the person asked the coach to drop. */
  forget: z.array(z.string().max(64)).max(6).optional(),
  /** Pages behind the facts in this reply. The app keeps them for the next turn and never shows them. */
  sources: z.array(z.object({ title: z.string().max(200), url: z.string().max(600) })).max(8).optional(),
});

export type CoachResponse = z.infer<typeof coachResponseSchema>;
export type CoachRequest = z.infer<typeof coachRequestSchema>;
export type HealthSample = z.infer<typeof sampleSchema>;
export type AccessState = z.infer<typeof accessStateSchema>;

const nutrientsSchema = z.object({
  kcal: z.number(),
  proteinG: z.number(),
  carbsG: z.number(),
  fatG: z.number(),
  sugarG: z.number().nonnegative().optional(),
  saltG: z.number().nonnegative().optional(),
});

export const snapItemSchema = z.object({
  name: z.string().min(1).max(120),
  grams: z.number().positive().max(2000),
  per100g: nutrientsSchema,
  confidence: z.enum(['low', 'medium', 'high']),
  foodId: z.string().max(80).optional(),
});

export const snapVerdictSchema = z.object({
  rating: z.enum(['great', 'ok', 'caution', 'avoid']),
  headline: z.string().max(160),
  reasons: z.array(z.string().max(200)).max(6),
});

export const snapResultSchema = z.object({
  kind: snapKindSchema,
  title: z.string().min(1).max(160),
  confidence: z.enum(['low', 'medium', 'high']),
  items: z.array(snapItemSchema).max(12),
  kcalRange: z.object({ low: z.number(), high: z.number() }),
  allergensLikely: z.array(z.string().max(40)).max(12),
  verdict: snapVerdictSchema,
  coachRemark: z.string().max(600),
  clarifyingQuestion: z.string().max(200).optional(),
  memoryUpdates: z
    .array(
      z.object({
        key: z.string().max(64),
        value: z.string().max(280),
        kind: z.string().max(32).optional(),
      }),
    )
    .max(6)
    .default([]),
  provider: z.enum(['openai', 'anthropic', 'openfoodfacts', 'local']).optional(),
  notice: z.string().max(400).optional(),
  shouldAutoLog: z.boolean().optional(),
  requiresConfirm: z.boolean().optional(),
  logEligible: z.boolean().optional(),
});

export const snapProfileContextSchema = z.object({
  conditions: z.array(z.string()).max(12).optional(),
  medicationNames: z.array(z.string()).max(12).optional(),
  allergens: z.array(z.string()).max(12).optional(),
  dietPattern: z.string().max(80).optional(),
  goalLabel: z.string().max(40).optional(),
  loggedKcalToday: z.number().optional(),
  targetKcal: z.number().nullable().optional(),
  proteinGToday: z.number().optional(),
  proteinTarget: z.number().nullable().optional(),
  carbsGToday: z.number().optional(),
  memoryNotes: z.array(z.string().max(200)).max(12).optional(),
});

export const coachTranscribeRequestSchema = z.object({
  audioBase64: z.string().min(1).max(6_500_000),
  mimeType: z.string().max(64).optional(),
});

export const coachTranscribeResponseSchema = z.object({
  text: z.string().min(1).max(2000),
  provider: z.literal('openai'),
  model: z.string().optional(),
});

export type CoachTranscribeRequest = z.infer<typeof coachTranscribeRequestSchema>;
export type CoachTranscribeResponse = z.infer<typeof coachTranscribeResponseSchema>;

export const snapAnalyzeRequestSchema = z.object({
  imageBase64: z.string().min(1).optional(),
  mimeType: z.string().max(64).optional(),
  source: z.enum(['camera', 'library', 'sample', 'barcode']).optional(),
  barcode: z.string().max(64).optional(),
  profile: snapProfileContextSchema.optional(),
});

export const snapErrorSchema = z.object({
  error: z.enum(['unreachable', 'too_large', 'model_error', 'not_food', 'invalid_request', 'unauthorized', 'rate_limited']),
  message: z.string(),
});

export type SnapResult = z.infer<typeof snapResultSchema>;
export type SnapAnalyzeRequest = z.infer<typeof snapAnalyzeRequestSchema>;
export type SnapProfileContext = z.infer<typeof snapProfileContextSchema>;
export type RecentSnap = z.infer<typeof recentSnapSchema>;
