'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, Label } from '@/components/ui/input';
import { Switch } from '@/components/ui/primitives';
import { useUpdateWorkspaceMutation } from '@/hooks/use-roadmap';
import type { WorkspaceRecord } from '@/server/repositories/types';

export function WorkspaceSettingsModal({
  open,
  onOpenChange,
  workspace,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspace: WorkspaceRecord;
}) {
  const updateMutation = useUpdateWorkspaceMutation(workspace.id);

  const [name, setName] = useState(workspace.name);
  const [partnerALabel, setPartnerALabel] = useState(workspace.partnerALabel);
  const [partnerBLabel, setPartnerBLabel] = useState(workspace.partnerBLabel);
  const [partnerAMonthly, setPartnerAMonthly] = useState(String(workspace.partnerAMonthly));
  const [partnerBMonthly, setPartnerBMonthly] = useState(String(workspace.partnerBMonthly));
  const [partnerAIncome, setPartnerAIncome] = useState(
    workspace.partnerAIncome !== null ? String(workspace.partnerAIncome) : ''
  );
  const [partnerBIncome, setPartnerBIncome] = useState(
    workspace.partnerBIncome !== null ? String(workspace.partnerBIncome) : ''
  );
  const [contributionDay, setContributionDay] = useState(String(workspace.contributionDay));
  const [planStartDate, setPlanStartDate] = useState(workspace.planStartDate);
  const [inflationEnabled, setInflationEnabled] = useState(workspace.inflationEnabled);
  const [inflationPct, setInflationPct] = useState(String(workspace.inflationRateBps / 100));

  useEffect(() => {
    if (!open) return;
    setName(workspace.name);
    setPartnerALabel(workspace.partnerALabel);
    setPartnerBLabel(workspace.partnerBLabel);
    setPartnerAMonthly(String(workspace.partnerAMonthly));
    setPartnerBMonthly(String(workspace.partnerBMonthly));
    setPartnerAIncome(workspace.partnerAIncome !== null ? String(workspace.partnerAIncome) : '');
    setPartnerBIncome(workspace.partnerBIncome !== null ? String(workspace.partnerBIncome) : '');
    setContributionDay(String(workspace.contributionDay));
    setPlanStartDate(workspace.planStartDate);
    setInflationEnabled(workspace.inflationEnabled);
    setInflationPct(String(workspace.inflationRateBps / 100));
  }, [open, workspace]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateMutation.mutateAsync({
      name: name.trim(),
      partnerALabel: partnerALabel.trim(),
      partnerBLabel: partnerBLabel.trim(),
      partnerAMonthly: Math.max(0, Number(partnerAMonthly) || 0),
      partnerBMonthly: Math.max(0, Number(partnerBMonthly) || 0),
      partnerAIncome: partnerAIncome ? Math.max(0, Number(partnerAIncome)) : null,
      partnerBIncome: partnerBIncome ? Math.max(0, Number(partnerBIncome)) : null,
      contributionDay: Math.min(28, Math.max(1, Number(contributionDay) || 25)),
      planStartDate,
      inflationEnabled,
      inflationRateBps: Math.min(3000, Math.max(0, Math.round((Number(inflationPct) || 0) * 100))),
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Couple Workspace Settings</DialogTitle>
          <DialogDescription>
            Configure monthly saving commitments, optional incomes for habit guardrails, and inflation adjustment.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="ws-name">Roadmap Name</Label>
            <Input
              id="ws-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ws-pa-label">Partner A Name</Label>
              <Input
                id="ws-pa-label"
                required
                value={partnerALabel}
                onChange={(e) => setPartnerALabel(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ws-pb-label">Partner B Name</Label>
              <Input
                id="ws-pb-label"
                required
                value={partnerBLabel}
                onChange={(e) => setPartnerBLabel(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ws-pa-mo">{partnerALabel} Monthly Saving (IDR)</Label>
              <Input
                id="ws-pa-mo"
                type="number"
                min="0"
                step="100000"
                value={partnerAMonthly}
                onChange={(e) => setPartnerAMonthly(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ws-pb-mo">{partnerBLabel} Monthly Saving (IDR)</Label>
              <Input
                id="ws-pb-mo"
                type="number"
                min="0"
                step="100000"
                value={partnerBMonthly}
                onChange={(e) => setPartnerBMonthly(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ws-pa-inc">{partnerALabel} Net Income (Optional)</Label>
              <Input
                id="ws-pa-inc"
                type="number"
                min="0"
                step="500000"
                value={partnerAIncome}
                onChange={(e) => setPartnerAIncome(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ws-pb-inc">{partnerBLabel} Net Income (Optional)</Label>
              <Input
                id="ws-pb-inc"
                type="number"
                min="0"
                step="500000"
                value={partnerBIncome}
                onChange={(e) => setPartnerBIncome(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ws-payday">Payday (1–28)</Label>
              <Input
                id="ws-payday"
                type="number"
                min="1"
                max="28"
                value={contributionDay}
                onChange={(e) => setContributionDay(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ws-start-date">Plan Start</Label>
              <Input
                id="ws-start-date"
                type="date"
                value={planStartDate}
                onChange={(e) => setPlanStartDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ws-inf-rate">Inflation (%)</Label>
              <Input
                id="ws-inf-rate"
                type="number"
                step="0.5"
                min="0"
                max="30"
                value={inflationPct}
                onChange={(e) => setInflationPct(e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
            <div>
              <p className="text-xs font-semibold text-slate-900">Inflation Buffer Toggle</p>
              <p className="text-[11px] text-slate-500">
                Escalates target amounts monthly to protect future purchasing power.
              </p>
            </div>
            <Switch checked={inflationEnabled} onCheckedChange={setInflationEnabled} />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? 'Saving...' : 'Save Settings'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
