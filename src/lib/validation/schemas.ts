import { z } from 'zod';

export const goalCategorySchema = z.enum([
  'emergency',
  'wedding',
  'housing',
  'education',
  'travel',
  'custom',
]);

export const goalStatusSchema = z.enum(['active', 'completed', 'archived']);
export const allocationModeSchema = z.enum(['waterfall', 'percentage_split']);
export const overflowStrategySchema = z.enum(['proportional', 'highest_priority']);
export const contributorSlotSchema = z.enum(['partner_a', 'partner_b', 'joint', 'bonus']);
export const entryTypeSchema = z.enum(['deposit', 'withdrawal', 'yield_adjustment']);

export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(1).max(80),
  partnerALabel: z.string().trim().min(1).max(40).default('Partner A'),
  partnerBLabel: z.string().trim().min(1).max(40).default('Partner B'),
  partnerAMonthly: z.number().int().min(0).max(1_000_000_000).default(0),
  partnerBMonthly: z.number().int().min(0).max(1_000_000_000).default(0),
  partnerAIncome: z.number().int().min(0).max(10_000_000_000).nullable().optional(),
  partnerBIncome: z.number().int().min(0).max(10_000_000_000).nullable().optional(),
  contributionDay: z.number().int().min(1).max(28).default(25),
  inflationEnabled: z.boolean().default(false),
  inflationRateBps: z.number().int().min(0).max(3000).default(400),
});

export const updateWorkspaceSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  partnerALabel: z.string().trim().min(1).max(40).optional(),
  partnerBLabel: z.string().trim().min(1).max(40).optional(),
  partnerAMonthly: z.number().int().min(0).max(1_000_000_000).optional(),
  partnerBMonthly: z.number().int().min(0).max(1_000_000_000).optional(),
  partnerAIncome: z.number().int().min(0).max(10_000_000_000).nullable().optional(),
  partnerBIncome: z.number().int().min(0).max(10_000_000_000).nullable().optional(),
  contributionDay: z.number().int().min(1).max(28).optional(),
  planStartDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  inflationEnabled: z.boolean().optional(),
  inflationRateBps: z.number().int().min(0).max(3000).optional(),
});

export const milestoneInputSchema = z.object({
  id: z.string().optional(),
  label: z.string().trim().min(1).max(80),
  thresholdAmount: z.number().int().positive(),
});

export const createGoalSchema = z.object({
  title: z.string().trim().min(1).max(100),
  category: goalCategorySchema.default('custom'),
  targetAmount: z.number().int().positive().max(100_000_000_000),
  initialBalance: z.number().int().min(0).max(100_000_000_000).default(0),
  expectedAnnualYieldBps: z.number().int().min(0).max(5000).default(0),
  targetDateOverride: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  milestones: z.array(milestoneInputSchema).max(10).default([]),
});

export const updateGoalSchema = z.object({
  title: z.string().trim().min(1).max(100).optional(),
  category: goalCategorySchema.optional(),
  targetAmount: z.number().int().positive().max(100_000_000_000).optional(),
  expectedAnnualYieldBps: z.number().int().min(0).max(5000).optional(),
  status: goalStatusSchema.optional(),
  targetDateOverride: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  milestones: z.array(milestoneInputSchema).max(10).optional(),
});

export const reorderGoalsSchema = z.object({
  orderedGoalIds: z.array(z.string().min(1)).min(1),
});

export const updateAllocationSchema = z
  .object({
    mode: allocationModeSchema,
    overflowStrategy: overflowStrategySchema.default('proportional'),
    goalWeights: z.record(z.string(), z.number().int().min(0).max(10_000)).default({}),
  })
  .superRefine((data, ctx) => {
    if (data.mode === 'percentage_split') {
      const entries = Object.values(data.goalWeights);
      if (entries.length > 0) {
        const sum = entries.reduce((a, b) => a + b, 0);
        if (sum !== 10_000) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Active goal weights must sum to 100% (10000 bps), got ${sum}`,
            path: ['goalWeights'],
          });
        }
      }
    }
  });

export const createContributionSchema = z.object({
  goalId: z.string().min(1),
  contributorSlot: contributorSlotSchema,
  entryType: entryTypeSchema.default('deposit'),
  amount: z.number().int().positive().max(100_000_000_000),
  contributionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  note: z.string().trim().max(280).nullable().optional(),
  receiptStoragePath: z.string().trim().max(500).nullable().optional(),
});

export const reverseCalcSchema = z.object({
  goalId: z.string().optional(),
  targetAmount: z.number().int().positive().max(100_000_000_000),
  currentBalance: z.number().int().min(0).max(100_000_000_000),
  desiredTargetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  expectedAnnualYieldBps: z.number().int().min(0).max(5000).default(0),
  includeWorkspaceInflation: z.boolean().default(false),
});

export const createShareLinkSchema = z.object({
  passcode: z
    .string()
    .regex(/^\d{4,6}$/, 'Passcode must be 4 to 6 digits')
    .nullable()
    .optional(),
  allowSimulator: z.boolean().default(true),
  showReceipts: z.boolean().default(true),
  expiresInDays: z.number().int().min(1).max(365).nullable().optional(),
});

export const partnerViewSchema = z.object({
  passcode: z.string().regex(/^\d{4,6}$/).optional(),
});

export const createInvitationSchema = z.object({
  invitedEmail: z.string().trim().email(),
  partnerSlot: z.enum(['partner_a', 'partner_b']).default('partner_b'),
});

export const presignReceiptSchema = z.object({
  logId: z.string().min(1).max(64).optional(),
  contentType: z.enum(['image/webp', 'image/jpeg', 'image/png', 'application/pdf']),
  fileSizeBytes: z.number().int().positive().max(5 * 1024 * 1024),
});
