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
  type: z.string(),
  title: z.string(),
  rationale: z.string(),
  payload: z.record(z.string(), z.unknown()),
  requiresConfirmation: z.literal(true),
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
});

export const coachRequestSchema = z.object({
  message: z.string().min(1).max(2000),
  completedSessionsThisWeek: z.number().int().nonnegative(),
  plannedSessionsThisWeek: z.number().int().nonnegative(),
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
  importedHealth: z.unknown().optional(),
});

export type CoachResponse = z.infer<typeof coachResponseSchema>;
export type CoachRequest = z.infer<typeof coachRequestSchema>;
export type HealthSample = z.infer<typeof sampleSchema>;
export type AccessState = z.infer<typeof accessStateSchema>;
