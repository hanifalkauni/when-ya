import { eq } from 'drizzle-orm';
import { getDb, isDatabaseConfigured } from './index';
import {
  allocationRules,
  contributionLogs,
  financialGoals,
  goalMilestones,
  shareLinks,
  users,
  workspaceMembers,
  workspaces,
} from './schema';
import { hashToken } from '../server/security/crypto';

export async function seedDatabase(): Promise<void> {
  if (!isDatabaseConfigured()) {
    console.log('DATABASE_URL not set; skipping Neon seed (Demo mode uses in-memory repository).');
    return;
  }

  const db = getDb();

  const rakaId = '00000000-0000-4000-8000-000000000001';
  const nadiaId = '00000000-0000-4000-8000-000000000002';
  const wsId = '10000000-0000-4000-8000-000000000001';

  const existing = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.id, wsId))
    .limit(1);

  if (existing.length > 0) {
    console.log('when-ya seed workspace already exists.');
    return;
  }

  await db.transaction(async (tx) => {
    await tx
      .insert(users)
      .values([
        {
          id: rakaId,
          email: 'raka@when-ya.id',
          fullName: 'Raka Pratama',
          emailVerified: true,
        },
        {
          id: nadiaId,
          email: 'nadia@when-ya.id',
          fullName: 'Nadia Kusuma',
          emailVerified: true,
        },
      ])
      .onConflictDoNothing();

    await tx.insert(workspaces).values({
      id: wsId,
      name: 'Raka & Nadia Future Plan',
      currencyCode: 'IDR',
      partnerALabel: 'Raka',
      partnerBLabel: 'Nadia',
      partnerAMonthly: 4_500_000,
      partnerBMonthly: 3_000_000,
      partnerAIncome: 15_000_000,
      partnerBIncome: 11_000_000,
      contributionDay: 25,
      planStartDate: '2026-06-01',
      inflationEnabled: false,
      inflationRateBps: 400,
    });

    await tx.insert(workspaceMembers).values([
      { workspaceId: wsId, userId: rakaId, role: 'owner', partnerSlot: 'partner_a' },
      { workspaceId: wsId, userId: nadiaId, role: 'partner', partnerSlot: 'partner_b' },
    ]);

    const goal1Id = '20000000-0000-4000-8000-000000000001';
    const goal2Id = '20000000-0000-4000-8000-000000000002';
    const goal3Id = '20000000-0000-4000-8000-000000000003';

    await tx.insert(financialGoals).values([
      {
        id: goal1Id,
        workspaceId: wsId,
        title: 'Emergency Fund (6 Months)',
        category: 'emergency',
        priorityRank: 1,
        targetAmount: 30_000_000,
        initialBalance: 8_000_000,
        currentBalance: 24_500_000,
        expectedAnnualYieldBps: 500,
        status: 'active',
      },
      {
        id: goal2Id,
        workspaceId: wsId,
        title: 'Intimate Wedding Fund',
        category: 'wedding',
        priorityRank: 2,
        targetAmount: 100_000_000,
        initialBalance: 10_000_000,
        currentBalance: 22_000_000,
        expectedAnnualYieldBps: 525,
        status: 'active',
        targetDateOverride: '2028-04-30',
      },
      {
        id: goal3Id,
        workspaceId: wsId,
        title: 'First Home Down Payment (DP)',
        category: 'housing',
        priorityRank: 3,
        targetAmount: 80_000_000,
        initialBalance: 5_000_000,
        currentBalance: 5_000_000,
        expectedAnnualYieldBps: 550,
        status: 'active',
      },
    ]);

    await tx.insert(goalMilestones).values([
      {
        goalId: goal1Id,
        label: '3-Month Safety Cushion (50%)',
        thresholdAmount: 15_000_000,
        sortOrder: 1,
        achievedAt: new Date('2026-08-25T00:00:00Z'),
      },
      {
        goalId: goal2Id,
        label: 'Venue Deposit (25%)',
        thresholdAmount: 25_000_000,
        sortOrder: 1,
      },
      {
        goalId: goal2Id,
        label: 'Catering & Vendors (50%)',
        thresholdAmount: 50_000_000,
        sortOrder: 2,
      },
      {
        goalId: goal2Id,
        label: 'Final Settlement Ready (100%)',
        thresholdAmount: 100_000_000,
        sortOrder: 3,
      },
      {
        goalId: goal3Id,
        label: 'Booking Fee Ready (15%)',
        thresholdAmount: 12_000_000,
        sortOrder: 1,
      },
    ]);

    await tx.insert(allocationRules).values({
      workspaceId: wsId,
      mode: 'waterfall',
      overflowStrategy: 'proportional',
      goalWeights: {
        [goal1Id]: 5000,
        [goal2Id]: 3500,
        [goal3Id]: 1500,
      },
    });

    await tx.insert(contributionLogs).values([
      {
        workspaceId: wsId,
        goalId: goal1Id,
        loggedByUserId: rakaId,
        contributorSlot: 'partner_a',
        entryType: 'deposit',
        amount: 4_500_000,
        contributionDate: '2026-06-25',
        note: 'June RDPU auto-transfer',
      },
      {
        workspaceId: wsId,
        goalId: goal1Id,
        loggedByUserId: nadiaId,
        contributorSlot: 'partner_b',
        entryType: 'deposit',
        amount: 3_000_000,
        contributionDate: '2026-06-26',
        note: 'June joint commitment',
      },
      {
        workspaceId: wsId,
        goalId: goal1Id,
        loggedByUserId: rakaId,
        contributorSlot: 'partner_a',
        entryType: 'deposit',
        amount: 4_500_000,
        contributionDate: '2026-07-25',
        note: 'July savings',
      },
      {
        workspaceId: wsId,
        goalId: goal1Id,
        loggedByUserId: nadiaId,
        contributorSlot: 'partner_b',
        entryType: 'deposit',
        amount: 3_000_000,
        contributionDate: '2026-07-26',
        note: 'July savings',
      },
      {
        workspaceId: wsId,
        goalId: goal1Id,
        loggedByUserId: rakaId,
        contributorSlot: 'partner_a',
        entryType: 'deposit',
        amount: 1_500_000,
        contributionDate: '2026-09-25',
        note: 'Partial month (car service expense)',
      },
      {
        workspaceId: wsId,
        goalId: goal2Id,
        loggedByUserId: rakaId,
        contributorSlot: 'bonus',
        entryType: 'deposit',
        amount: 12_000_000,
        contributionDate: '2026-10-15',
        note: 'Q3 project bonus toward wedding venue',
      },
    ]);

    await tx.insert(shareLinks).values({
      workspaceId: wsId,
      tokenHash: hashToken('raka-nadia-demo'),
      allowSimulator: true,
      showReceipts: true,
    });
  });

  console.log('Seeded when-ya demo workspace successfully.');
}

if (require.main === module) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
