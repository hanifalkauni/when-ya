'use client';

import { Compass, HeartHandshake, Lock, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ContributionLedger } from '@/components/checkin/contribution-ledger';
import { HeroSummary } from '@/components/roadmap/hero-summary';
import { TrajectoryChart } from '@/components/roadmap/trajectory-chart';
import { VisualRoadmap } from '@/components/roadmap/visual-roadmap';
import { WhatIfDrawer } from '@/components/simulator/what-if-drawer';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import type { SimGoalInput } from '@/lib/finance';
import type { PartnerViewPayload } from '@/server/repositories/types';
import { useSimulatorStore } from '@/stores/simulator-store';

export function PartnerView({ token }: { token: string }) {
  const simStore = useSimulatorStore();
  const [loading, setLoading] = useState(true);
  const [requiresPasscode, setRequiresPasscode] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const [payload, setPayload] = useState<PartnerViewPayload | null>(null);

  const loadPartnerView = useCallback(
    async (pin?: string) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch(`/api/v1/partner/${encodeURIComponent(token)}/view`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(pin ? { passcode: pin } : {}),
        });
        const json = await res.json();

        if (res.status === 404) {
          setExpired(true);
          return;
        }
        if (!res.ok) {
          setErrorMsg(json?.error?.message ?? 'Unable to unlock Partner Mode.');
          return;
        }
        if (json.requiresPasscode) {
          setRequiresPasscode(true);
          return;
        }
        setRequiresPasscode(false);
        setPayload(json.data as PartnerViewPayload);
      } catch {
        setErrorMsg('Network error loading shared roadmap.');
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  useEffect(() => {
    void loadPartnerView();
  }, [loadPartnerView]);

  const simGoals: SimGoalInput[] = useMemo(() => {
    if (!payload) return [];
    return payload.goals.map((g) => ({
      id: g.id,
      title: g.title,
      category: g.category,
      priorityRank: g.priorityRank,
      targetAmount: g.targetAmount,
      currentBalance: g.currentBalance,
      expectedAnnualYieldBps: g.expectedAnnualYieldBps,
      weightBps: payload.allocationRule.goalWeights[g.id] ?? 0,
      targetDateOverride: g.targetDateOverride,
      milestones: g.milestones.map((m) => ({
        id: m.id,
        label: m.label,
        thresholdAmount: m.thresholdAmount,
        achievedAt: m.achievedAt,
      })),
    }));
  }, [payload]);

  if (expired) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-4">
        <Card className="max-w-md w-full text-center">
          <CardHeader>
            <CardTitle>Partner Link Expired or Revoked</CardTitle>
            <CardDescription>
              Ask your partner to generate a fresh when-ya Magic Link from workspace settings.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/">
              <Button variant="outline">Back to when-ya Home</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (requiresPasscode && !payload) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-4">
        <Card className="max-w-sm w-full">
          <CardHeader className="text-center">
            <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-[#4F46E5]">
              <Lock className="h-5 w-5" />
            </div>
            <CardTitle>Partner Mode Passcode</CardTitle>
            <CardDescription>
              Enter the 4–6 digit PIN shared by your partner to view your roadmap.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void loadPartnerView(passcode);
              }}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <Label htmlFor="partner-pin">Passcode</Label>
                <Input
                  id="partner-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  placeholder="••••"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                />
              </div>
              {errorMsg && <p className="text-xs font-medium text-[#E11D48]">{errorMsg}</p>}
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Verifying...' : 'Unlock Shared View'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!loading && !payload && errorMsg) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-4">
        <Card className="max-w-md w-full text-center">
          <CardHeader>
            <CardTitle>Unable to Load Shared Roadmap</CardTitle>
            <CardDescription>{errorMsg}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => void loadPartnerView()}>Try Again</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (loading || !payload) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm text-slate-500">
        Loading shared couple roadmap...
      </div>
    );
  }

  const { workspace, allocationRule, contributions, partnerBreakdown, simulation, trajectory, permissions } =
    payload;

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0F766E] text-white">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-heading text-base sm:text-lg font-bold text-slate-900">
                  {workspace.name}
                </h1>
                <Badge variant="indigo">Partner Mode (Read-Only)</Badge>
              </div>
              <p className="text-xs text-slate-500 flex items-center gap-1">
                <HeartHandshake className="h-3 w-3 text-[#0F766E]" />
                {workspace.partnerALabel} &amp; {workspace.partnerBLabel}
              </p>
            </div>
          </div>

          {permissions.allowSimulator && (
            <Button size="sm" onClick={() => simStore.open('all')}>
              <Sparkles className="h-4 w-4" />
              Try What-If
            </Button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <HeroSummary
          workspace={workspace}
          simulation={simulation}
          trajectory={trajectory}
          onOpenSimulator={permissions.allowSimulator ? () => simStore.open('all') : undefined}
          readOnly
        />

        <VisualRoadmap
          simulation={simulation}
          mode={allocationRule.mode}
          defaultView="vertical"
        />

        <TrajectoryChart trajectory={trajectory} />

        <ContributionLedger
          workspace={workspace}
          contributions={contributions}
          partnerBreakdown={partnerBreakdown}
          readOnly
          partnerToken={token}
        />
      </main>

      {permissions.allowSimulator && (
        <WhatIfDrawer
          workspace={workspace}
          goals={simGoals}
          mode={allocationRule.mode}
          overflowStrategy={allocationRule.overflowStrategy}
          weightMap={allocationRule.goalWeights}
          baselineSimulation={simulation}
          readOnly
        />
      )}
    </div>
  );
}
