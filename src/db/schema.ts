import { relations, sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  char,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  fullName: text('full_name').notNull(),
  emailVerified: boolean('email_verified').notNull().default(false),
  avatarUrl: text('avatar_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// Better Auth supporting tables
export const authSessions = pgTable('auth_sessions', {
  id: text('id')
    .primaryKey()
    .default(sql`gen_random_uuid()::text`),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  token: text('token').notNull().unique(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
});

export const authAccounts = pgTable('auth_accounts', {
  id: text('id')
    .primaryKey()
    .default(sql`gen_random_uuid()::text`),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
  refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const authVerifications = pgTable('auth_verifications', {
  id: text('id')
    .primaryKey()
    .default(sql`gen_random_uuid()::text`),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
});

export const workspaces = pgTable('workspaces', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull().default('Our Future Plan'),
  currencyCode: char('currency_code', { length: 3 }).notNull().default('IDR'),
  partnerALabel: text('partner_a_label').notNull().default('Partner A'),
  partnerBLabel: text('partner_b_label').notNull().default('Partner B'),
  partnerAMonthly: bigint('partner_a_monthly', { mode: 'number' }).notNull().default(0),
  partnerBMonthly: bigint('partner_b_monthly', { mode: 'number' }).notNull().default(0),
  partnerAIncome: bigint('partner_a_income', { mode: 'number' }),
  partnerBIncome: bigint('partner_b_income', { mode: 'number' }),
  contributionDay: smallint('contribution_day').notNull().default(25),
  planStartDate: date('plan_start_date').notNull().defaultNow(),
  inflationEnabled: boolean('inflation_enabled').notNull().default(false),
  inflationRateBps: integer('inflation_rate_bps').notNull().default(400),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const workspaceMembers = pgTable(
  'workspace_members',
  {
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: text('role').notNull(), // 'owner' | 'partner'
    partnerSlot: text('partner_slot').notNull(), // 'partner_a' | 'partner_b'
    joinedAt: timestamp('joined_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.workspaceId, table.userId] }),
    unique('uq_workspace_partner_slot').on(table.workspaceId, table.partnerSlot),
  ]
);

export const financialGoals = pgTable(
  'financial_goals',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    category: text('category').notNull().default('custom'),
    priorityRank: integer('priority_rank').notNull(),
    targetAmount: bigint('target_amount', { mode: 'number' }).notNull(),
    initialBalance: bigint('initial_balance', { mode: 'number' }).notNull().default(0),
    currentBalance: bigint('current_balance', { mode: 'number' }).notNull().default(0),
    expectedAnnualYieldBps: integer('expected_annual_yield_bps').notNull().default(0),
    status: text('status').notNull().default('active'),
    targetDateOverride: date('target_date_override'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('idx_goals_workspace_rank').on(table.workspaceId, table.priorityRank)]
);

export const goalMilestones = pgTable('goal_milestones', {
  id: uuid('id').primaryKey().defaultRandom(),
  goalId: uuid('goal_id')
    .notNull()
    .references(() => financialGoals.id, { onDelete: 'cascade' }),
  label: text('label').notNull(),
  thresholdAmount: bigint('threshold_amount', { mode: 'number' }).notNull(),
  sortOrder: integer('sort_order').notNull().default(1),
  achievedAt: timestamp('achieved_at', { withTimezone: true }),
});

export const allocationRules = pgTable('allocation_rules', {
  id: uuid('id').primaryKey().defaultRandom(),
  workspaceId: uuid('workspace_id')
    .notNull()
    .unique()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  mode: text('mode').notNull().default('waterfall'),
  overflowStrategy: text('overflow_strategy').notNull().default('proportional'),
  goalWeights: jsonb('goal_weights').$type<Record<string, number>>().notNull().default({}),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const contributionLogs = pgTable(
  'contribution_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    goalId: uuid('goal_id')
      .notNull()
      .references(() => financialGoals.id, { onDelete: 'cascade' }),
    loggedByUserId: uuid('logged_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    contributorSlot: text('contributor_slot').notNull(), // 'partner_a' | 'partner_b' | 'joint' | 'bonus'
    entryType: text('entry_type').notNull().default('deposit'), // 'deposit' | 'withdrawal' | 'yield_adjustment'
    amount: bigint('amount', { mode: 'number' }).notNull(),
    contributionDate: date('contribution_date').notNull().defaultNow(),
    note: text('note'),
    receiptStoragePath: text('receipt_storage_path'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_logs_workspace_date').on(table.workspaceId, table.contributionDate),
    index('idx_logs_goal').on(table.goalId),
  ]
);

export const shareLinks = pgTable('share_links', {
  id: uuid('id').primaryKey().defaultRandom(),
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  passcodeHash: text('passcode_hash'),
  allowSimulator: boolean('allow_simulator').notNull().default(true),
  showReceipts: boolean('show_receipts').notNull().default(true),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const workspaceInvitations = pgTable('workspace_invitations', {
  id: uuid('id').primaryKey().defaultRandom(),
  workspaceId: uuid('workspace_id')
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  invitedEmail: text('invited_email').notNull(),
  partnerSlot: text('partner_slot').notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  acceptedAt: timestamp('accepted_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// Drizzle Relations
export const workspacesRelations = relations(workspaces, ({ many, one }) => ({
  members: many(workspaceMembers),
  goals: many(financialGoals),
  allocationRule: one(allocationRules),
  contributionLogs: many(contributionLogs),
  shareLinks: many(shareLinks),
  invitations: many(workspaceInvitations),
}));

export const financialGoalsRelations = relations(financialGoals, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [financialGoals.workspaceId],
    references: [workspaces.id],
  }),
  milestones: many(goalMilestones),
  contributions: many(contributionLogs),
}));

export const goalMilestonesRelations = relations(goalMilestones, ({ one }) => ({
  goal: one(financialGoals, {
    fields: [goalMilestones.goalId],
    references: [financialGoals.id],
  }),
}));

export const contributionLogsRelations = relations(contributionLogs, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [contributionLogs.workspaceId],
    references: [workspaces.id],
  }),
  goal: one(financialGoals, {
    fields: [contributionLogs.goalId],
    references: [financialGoals.id],
  }),
  loggedBy: one(users, {
    fields: [contributionLogs.loggedByUserId],
    references: [users.id],
  }),
}));
