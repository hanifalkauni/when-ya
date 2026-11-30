'use client';

import { ArrowDownLeft, ArrowUpRight, FileText, Plus, Receipt } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatDisplayDate, formatIDR } from '@/lib/finance';
import type {
  ContributionLogRecord,
  PartnerBreakdown,
  WorkspaceRecord,
} from '@/server/repositories/types';

export function ContributionLedger({
  workspace,
  contributions,
  partnerBreakdown,
  onOpenCheckin,
  readOnly = false,
  partnerToken,
}: {
  workspace: Pick<
    WorkspaceRecord,
    'id' | 'partnerALabel' | 'partnerBLabel' | 'partnerAMonthly' | 'partnerBMonthly'
  >;
  contributions: ContributionLogRecord[];
  partnerBreakdown: PartnerBreakdown;
  onOpenCheckin?: () => void;
  readOnly?: boolean;
  partnerToken?: string;
}) {
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);

  const posA = Math.max(0, partnerBreakdown.partnerATotal);
  const posB = Math.max(0, partnerBreakdown.partnerBTotal);
  const totalPartnerLogged = posA + posB;
  const partnerAPct = totalPartnerLogged === 0 ? 0 : Math.round((posA / totalPartnerLogged) * 100);
  const partnerBPct = totalPartnerLogged === 0 ? 0 : 100 - partnerAPct;

  const handleOpenReceipt = async (log: ContributionLogRecord) => {
    if (!log.receiptStoragePath) return;
    if (log.receiptStoragePath.startsWith('data:')) {
      setReceiptUrl(log.receiptStoragePath);
      return;
    }

    const query = partnerToken ? `?token=${encodeURIComponent(partnerToken)}` : '';
    const res = await fetch(
      `/api/v1/workspaces/${workspace.id}/receipts/${log.id}${query}`
    );
    const json = await res.json();
    if (res.ok && json.url) {
      setReceiptUrl(json.url);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Couple Commitment & Proof Log</CardTitle>
          <CardDescription>
            Transparent breakdown of {workspace.partnerALabel} vs. {workspace.partnerBLabel}{' '}
            contributions and verified transfer proofs.
          </CardDescription>
        </div>
        {!readOnly && onOpenCheckin && (
          <Button size="sm" onClick={onOpenCheckin}>
            <Plus className="h-4 w-4" /> Log Deposit
          </Button>
        )}
      </CardHeader>

      <CardContent className="space-y-5">
        {/* Partner Split Commitment Bar */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
          <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <div>
              <p className="text-slate-500">{workspace.partnerALabel} (Logged)</p>
              <p className="font-heading text-sm font-bold text-[#0F766E] tabular-nums">
                {formatIDR(partnerBreakdown.partnerATotal)}
              </p>
              <p className="text-[11px] text-slate-400 tabular-nums">
                Plan: {formatIDR(workspace.partnerAMonthly)}/mo
              </p>
            </div>
            <div>
              <p className="text-slate-500">{workspace.partnerBLabel} (Logged)</p>
              <p className="font-heading text-sm font-bold text-[#4F46E5] tabular-nums">
                {formatIDR(partnerBreakdown.partnerBTotal)}
              </p>
              <p className="text-[11px] text-slate-400 tabular-nums">
                Plan: {formatIDR(workspace.partnerBMonthly)}/mo
              </p>
            </div>
            <div>
              <p className="text-slate-500">Joint / Shared</p>
              <p className="font-heading text-sm font-bold text-slate-800 tabular-nums">
                {formatIDR(partnerBreakdown.jointTotal)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">THR / Bonuses</p>
              <p className="font-heading text-sm font-bold text-emerald-700 tabular-nums">
                {formatIDR(partnerBreakdown.bonusTotal)}
              </p>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-medium text-slate-600">
              <span>
                {workspace.partnerALabel}: {partnerAPct}%
              </span>
              <span>
                {workspace.partnerBLabel}: {partnerBPct}%
              </span>
            </div>
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="bg-[#0F766E] transition-all"
                style={{ width: `${partnerAPct}%` }}
              />
              <div
                className="bg-[#4F46E5] transition-all"
                style={{ width: `${partnerBPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Feed */}
        <div className="divide-y divide-slate-100">
          {contributions.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              No monthly check-ins logged yet.
            </p>
          ) : (
            contributions.slice(0, 12).map((log) => {
              const isWithdrawal = log.entryType === 'withdrawal';
              const slotLabel =
                log.contributorSlot === 'partner_a'
                  ? workspace.partnerALabel
                  : log.contributorSlot === 'partner_b'
                    ? workspace.partnerBLabel
                    : log.contributorSlot === 'bonus'
                      ? 'Bonus / THR'
                      : 'Joint';

              return (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs sm:text-sm"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                        isWithdrawal
                          ? 'bg-amber-50 text-[#D97706]'
                          : 'bg-emerald-50 text-[#059669]'
                      }`}
                    >
                      {isWithdrawal ? (
                        <ArrowUpRight className="h-4 w-4" />
                      ) : (
                        <ArrowDownLeft className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-medium text-slate-900">
                          {log.goalTitle ?? 'Financial Goal'}
                        </span>
                        <Badge
                          variant={
                            log.contributorSlot === 'partner_b' ? 'indigo' : 'emerald'
                          }
                        >
                          {slotLabel}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-500 truncate">
                        {formatDisplayDate(log.contributionDate)}
                        {log.note ? ` · ${log.note}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {log.receiptStoragePath && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenReceipt(log)}
                      >
                        <Receipt className="h-3.5 w-3.5" />
                        Proof
                      </Button>
                    )}
                    <span
                      className={`font-heading font-bold tabular-nums ${
                        isWithdrawal ? 'text-[#D97706]' : 'text-[#059669]'
                      }`}
                    >
                      {isWithdrawal ? '-' : '+'}
                      {formatIDR(log.amount)}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </CardContent>

      <Dialog open={Boolean(receiptUrl)} onOpenChange={() => setReceiptUrl(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-[#0F766E]" />
              Transfer Proof Receipt
            </DialogTitle>
          </DialogHeader>
          {receiptUrl && (
            receiptUrl.startsWith('data:application/pdf') ? (
              <iframe src={receiptUrl} className="h-[420px] w-full rounded-lg border" title="Receipt PDF" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={receiptUrl}
                alt="Verified transfer receipt"
                className="max-h-[460px] w-full rounded-xl object-contain border border-slate-200"
              />
            )
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
