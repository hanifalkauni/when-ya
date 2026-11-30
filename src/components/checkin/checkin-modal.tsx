'use client';

import { CheckCircle2, FileImage, Loader2, Upload } from 'lucide-react';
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
import { useLogContributionMutation } from '@/hooks/use-roadmap';
import { formatIDR } from '@/lib/finance';
import { compressReceiptFile } from '@/lib/image/compress-receipt';
import type { GoalRecord, WorkspaceRecord } from '@/server/repositories/types';

export function CheckinModal({
  open,
  onOpenChange,
  workspace,
  goals,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspace: WorkspaceRecord;
  goals: GoalRecord[];
}) {
  const logMutation = useLogContributionMutation(workspace.id);

  const defaultGoal = goals.find((g) => g.status === 'active') ?? goals[0];
  const [goalId, setGoalId] = useState(defaultGoal?.id ?? '');
  const [contributorSlot, setContributorSlot] = useState<
    'partner_a' | 'partner_b' | 'joint' | 'bonus'
  >('partner_a');
  const [entryType, setEntryType] = useState<'deposit' | 'withdrawal' | 'yield_adjustment'>(
    'deposit'
  );
  const [amount, setAmount] = useState(String(workspace.partnerAMonthly || 1_000_000));
  const [contributionDate, setContributionDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [note, setNote] = useState('');
  const [receiptDataPath, setReceiptDataPath] = useState<string | null>(null);
  const [receiptLabel, setReceiptLabel] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const active = goals.find((g) => g.status === 'active') ?? goals[0];
    setGoalId(active?.id ?? '');
    setContributorSlot('partner_a');
    setEntryType('deposit');
    setAmount(String(workspace.partnerAMonthly || 1_000_000));
    setContributionDate(new Date().toISOString().slice(0, 10));
    setErrorMsg(null);
  }, [open, workspace.partnerAMonthly, goals]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setUploading(true);
    try {
      const compressed = await compressReceiptFile(file);
      const presignRes = await fetch(
        `/api/v1/workspaces/${workspace.id}/receipts/presign`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contentType: compressed.contentType,
            fileSizeBytes: compressed.fileSizeBytes,
          }),
        }
      );
      const presignJson = await presignRes.json();
      if (!presignRes.ok) {
        throw new Error(presignJson?.error?.message ?? 'Failed to prepare receipt upload.');
      }

      if (presignJson.provider === 'r2' && presignJson.uploadUrl) {
        const putRes = await fetch(presignJson.uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': compressed.contentType },
          body: compressed.blob,
        });
        if (!putRes.ok) throw new Error('Direct R2 upload failed.');
        setReceiptDataPath(presignJson.storagePath);
      } else if (presignJson.provider === 'vercel_blob' && presignJson.uploadUrl) {
        const formData = new FormData();
        formData.append(
          'file',
          new File([compressed.blob], file.name, { type: compressed.contentType })
        );
        formData.append('storagePath', presignJson.storagePath);
        const blobRes = await fetch(presignJson.uploadUrl, {
          method: 'POST',
          body: formData,
        });
        const blobJson = await blobRes.json();
        if (!blobRes.ok || !blobJson.storagePath) {
          throw new Error(blobJson?.error?.message ?? 'Vercel Blob upload failed.');
        }
        setReceiptDataPath(blobJson.storagePath);
      } else {
        setReceiptDataPath(compressed.dataUrl);
      }
      setReceiptLabel(`${file.name} (${Math.round(compressed.fileSizeBytes / 1024)} KB)`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Receipt upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const targetGoalId = goalId || goals[0]?.id;
    if (!targetGoalId) {
      setErrorMsg('Please create a goal before logging a contribution.');
      return;
    }
    const parsedAmount = Math.round(Number(amount) || 0);
    if (parsedAmount <= 0) {
      setErrorMsg('Amount must be greater than IDR 0.');
      return;
    }

    try {
      await logMutation.mutateAsync({
        goalId: targetGoalId,
        contributorSlot,
        entryType,
        amount: parsedAmount,
        contributionDate,
        note: note.trim() || null,
        receiptStoragePath: receiptDataPath,
      });
      setNote('');
      setReceiptDataPath(null);
      setReceiptLabel(null);
      onOpenChange(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to log contribution.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Monthly Check-in & Proof Log</DialogTitle>
          <DialogDescription>
            Record a verified deposit, emergency withdrawal, or yield update to keep your trajectory accurate.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="checkin-goal">Target Goal</Label>
            <select
              id="checkin-goal"
              value={goalId || defaultGoal?.id || ''}
              onChange={(e) => setGoalId(e.target.value)}
              className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
            >
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  #{g.priorityRank} {g.title} ({formatIDR(g.currentBalance)} /{' '}
                  {formatIDR(g.targetAmount, { compact: true })})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="checkin-who">Contributor</Label>
              <select
                id="checkin-who"
                value={contributorSlot}
                onChange={(e) => {
                  const val = e.target.value as typeof contributorSlot;
                  setContributorSlot(val);
                  if (val === 'partner_a' && workspace.partnerAMonthly > 0) {
                    setAmount(String(workspace.partnerAMonthly));
                  } else if (val === 'partner_b' && workspace.partnerBMonthly > 0) {
                    setAmount(String(workspace.partnerBMonthly));
                  }
                }}
                className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="partner_a">{workspace.partnerALabel}</option>
                <option value="partner_b">{workspace.partnerBLabel}</option>
                <option value="joint">Joint Account</option>
                <option value="bonus">THR / Bonus</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="checkin-type">Entry Type</Label>
              <select
                id="checkin-type"
                value={entryType}
                onChange={(e) => setEntryType(e.target.value as typeof entryType)}
                className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="deposit">Deposit (+)</option>
                <option value="withdrawal">Withdrawal (-)</option>
                <option value="yield_adjustment">Yield / Dividend (+)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="checkin-amount">Amount (IDR)</Label>
              <Input
                id="checkin-amount"
                type="number"
                min="1000"
                step="50000"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="checkin-date">Date</Label>
              <Input
                id="checkin-date"
                type="date"
                required
                value={contributionDate}
                onChange={(e) => setContributionDate(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="checkin-note">Note (Optional)</Label>
            <Input
              id="checkin-note"
              placeholder="e.g. November RDPU transfer via Bibit"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Transfer Receipt Proof (Optional, EXIF stripped)</Label>
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-xs text-slate-600 hover:bg-slate-100">
              <span className="flex items-center gap-2 truncate">
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#0F766E]" />
                ) : receiptLabel ? (
                  <CheckCircle2 className="h-4 w-4 text-[#059669]" />
                ) : (
                  <Upload className="h-4 w-4 text-slate-400" />
                )}
                {receiptLabel ?? 'Upload transfer screenshot or PDF (max 5MB)'}
              </span>
              <FileImage className="h-4 w-4 shrink-0 text-slate-400" />
              <input
                type="file"
                accept="image/*,application/pdf"
                className="hidden"
                onChange={handleFileChange}
              />
            </label>
          </div>

          {errorMsg && <p className="text-xs font-medium text-[#E11D48]">{errorMsg}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={logMutation.isPending || uploading}>
              {logMutation.isPending ? 'Saving...' : 'Save Check-in'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
