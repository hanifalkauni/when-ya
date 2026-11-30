'use client';

import { Check, Copy, ExternalLink, Link2, Shield, Trash2, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input, Label } from '@/components/ui/input';
import { Switch, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/primitives';
import {
  useCreateInvitationMutation,
  useCreateShareLinkMutation,
  useInvitationsQuery,
  useRevokeShareLinkMutation,
  useShareLinksQuery,
} from '@/hooks/use-roadmap';
import { formatDisplayDate } from '@/lib/finance';
import { DEMO_PARTNER_TOKEN } from '@/lib/constants';

export function ShareModal({
  open,
  onOpenChange,
  workspaceId,
  isDemoMode,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  workspaceId: string;
  isDemoMode: boolean;
}) {
  const shareLinksQuery = useShareLinksQuery(workspaceId, open);
  const createShareLink = useCreateShareLinkMutation(workspaceId);
  const revokeShareLink = useRevokeShareLinkMutation(workspaceId);

  const invitationsQuery = useInvitationsQuery(workspaceId, open);
  const createInvitation = useCreateInvitationMutation(workspaceId);

  const [passcode, setPasscode] = useState('');
  const [allowSimulator, setAllowSimulator] = useState(true);
  const [showReceipts, setShowReceipts] = useState(true);
  const [expiresInDays, setExpiresInDays] = useState('30');
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteSlot, setInviteSlot] = useState<'partner_a' | 'partner_b'>('partner_b');
  const [generatedInviteUrl, setGeneratedInviteUrl] = useState<string | null>(null);

  const handleMintLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await createShareLink.mutateAsync({
      passcode: passcode.trim() ? passcode.trim() : null,
      allowSimulator,
      showReceipts,
      expiresInDays: expiresInDays ? Number(expiresInDays) : null,
    });
    const fullUrl = `${window.location.origin}${res.partnerPath}`;
    setGeneratedUrl(fullUrl);
    setPasscode('');
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await createInvitation.mutateAsync({
      invitedEmail: inviteEmail.trim(),
      partnerSlot: inviteSlot,
    });
    setGeneratedInviteUrl(`${window.location.origin}${res.invitePath}`);
    setInviteEmail('');
  };

  const copyText = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Partner Mode & Collaboration</DialogTitle>
          <DialogDescription>
            Share a calm read-only Magic Link or invite your partner as a co-owner.
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="magic-link">
          <TabsList className="w-full">
            <TabsTrigger value="magic-link" className="flex-1">
              <Link2 className="h-3.5 w-3.5" /> Read-Only Magic Link
            </TabsTrigger>
            <TabsTrigger value="co-owner" className="flex-1">
              <UserPlus className="h-3.5 w-3.5" /> Co-Owner Invite
            </TabsTrigger>
          </TabsList>

          <TabsContent value="magic-link" className="mt-4 space-y-4">
            {isDemoMode && (
              <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs">
                <div>
                  <p className="font-semibold text-[#0F766E]">Instant Demo Partner Mode</p>
                  <p className="text-slate-600">Preview what Nadia sees via Magic Link.</p>
                </div>
                <a
                  href={`/partner/${DEMO_PARTNER_TOKEN}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#0F766E] px-3 py-1.5 font-medium text-white hover:bg-[#0D655E]"
                >
                  Open Preview <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}

            <form onSubmit={handleMintLink} className="space-y-3 rounded-xl border border-slate-200 p-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="pin-input">Optional PIN (4–6 digits)</Label>
                  <Input
                    id="pin-input"
                    placeholder="Leave blank for 1-tap"
                    pattern="\d{4,6}"
                    maxLength={6}
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="exp-select">Expires In</Label>
                  <select
                    id="exp-select"
                    value={expiresInDays}
                    onChange={(e) => setExpiresInDays(e.target.value)}
                    className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                  >
                    <option value="7">7 days</option>
                    <option value="30">30 days</option>
                    <option value="">Never</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-700">Allow read-only What-If Simulator</span>
                <Switch checked={allowSimulator} onCheckedChange={setAllowSimulator} />
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-700">Show transfer receipt proofs</span>
                <Switch checked={showReceipts} onCheckedChange={setShowReceipts} />
              </div>

              <Button type="submit" className="w-full" disabled={createShareLink.isPending}>
                Generate Magic Link
              </Button>
            </form>

            {generatedUrl && (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3 space-y-2">
                <p className="text-xs font-semibold text-indigo-950">
                  Copy now — this raw link is shown once:
                </p>
                <div className="flex items-center gap-2">
                  <Input readOnly value={generatedUrl} className="text-xs bg-white" />
                  <Button size="sm" onClick={() => copyText(generatedUrl)}>
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label>Active & Past Links</Label>
              <div className="max-h-44 overflow-y-auto space-y-2">
                {(shareLinksQuery.data?.shareLinks ?? []).map((link) => (
                  <div
                    key={link.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Shield className="h-3.5 w-3.5 text-slate-400" />
                      <span>Created {formatDisplayDate(link.createdAt)}</span>
                      {link.hasPasscode && <Badge variant="indigo">PIN</Badge>}
                      {link.revokedAt ? (
                        <Badge variant="rose">Revoked</Badge>
                      ) : (
                        <Badge variant="emerald">Active</Badge>
                      )}
                    </div>
                    {!link.revokedAt && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => revokeShareLink.mutate(link.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-600" /> Revoke
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="co-owner" className="mt-4 space-y-4">
            <form onSubmit={handleInvite} className="space-y-3 rounded-xl border border-slate-200 p-4">
              <div className="space-y-1.5">
                <Label htmlFor="inv-email">Partner Email</Label>
                <Input
                  id="inv-email"
                  type="email"
                  required
                  placeholder="nadia@example.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="inv-slot">Assign Partner Slot</Label>
                <select
                  id="inv-slot"
                  value={inviteSlot}
                  onChange={(e) => setInviteSlot(e.target.value as 'partner_a' | 'partner_b')}
                  className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="partner_b">Partner B</option>
                  <option value="partner_a">Partner A</option>
                </select>
              </div>
              <Button type="submit" className="w-full" disabled={createInvitation.isPending}>
                Create Co-Owner Invite Link
              </Button>
            </form>

            {generatedInviteUrl && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 space-y-2">
                <p className="text-xs font-semibold text-[#0F766E]">
                  Share this invite link with your partner:
                </p>
                <div className="flex items-center gap-2">
                  <Input readOnly value={generatedInviteUrl} className="text-xs bg-white" />
                  <Button size="sm" onClick={() => copyText(generatedInviteUrl)}>
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}

            {(invitationsQuery.data?.invitations ?? []).length > 0 && (
              <div className="space-y-1.5">
                <Label>Sent Invitations</Label>
                {invitationsQuery.data!.invitations.map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  >
                    <span>{inv.invitedEmail}</span>
                    <Badge variant={inv.acceptedAt ? 'emerald' : 'slate'}>
                      {inv.acceptedAt ? 'Joined' : 'Pending'}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
