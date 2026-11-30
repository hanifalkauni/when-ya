'use client';

import { CheckCircle2, HeartHandshake } from 'lucide-react';
import Link from 'next/link';
import { use, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function AcceptInvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const [status, setStatus] = useState<'idle' | 'loading' | 'accepted' | 'error'>('idle');
  const [requiresAuth, setRequiresAuth] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleAccept = async () => {
    setStatus('loading');
    setErrorMsg(null);
    setRequiresAuth(false);
    try {
      const res = await fetch(`/api/v1/invitations/${encodeURIComponent(token)}/accept`, {
        method: 'POST',
      });
      const json = await res.json();
      if (res.status === 401) {
        setRequiresAuth(true);
        throw new Error('Please sign in first to connect this invitation to your account.');
      }
      if (!res.ok) {
        throw new Error(json?.error?.message ?? 'Invitation could not be accepted.');
      }
      setStatus('accepted');
    } catch (err) {
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Unable to accept invitation.');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-4">
      <Card className="max-w-md w-full text-center">
        <CardHeader>
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-[#0F766E]">
            {status === 'accepted' ? (
              <CheckCircle2 className="h-6 w-6 text-[#059669]" />
            ) : (
              <HeartHandshake className="h-6 w-6" />
            )}
          </div>
          <CardTitle>
            {status === 'accepted'
              ? 'Welcome to Your Shared Roadmap!'
              : 'Partner Co-Owner Invitation'}
          </CardTitle>
          <CardDescription>
            {status === 'accepted'
              ? 'Your partner slot is now connected. You can view milestones, run What-If scenarios, and log deposits together.'
              : 'Your partner invited you to collaborate on your shared financial goal roadmap in when-ya.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {errorMsg && <p className="text-xs font-medium text-[#E11D48]">{errorMsg}</p>}
          {status === 'accepted' ? (
            <Link href="/">
              <Button className="w-full">Open Shared Roadmap</Button>
            </Link>
          ) : requiresAuth ? (
            <Link href="/login">
              <Button className="w-full">Sign in to Accept Invite</Button>
            </Link>
          ) : (
            <Button
              className="w-full"
              onClick={handleAccept}
              disabled={status === 'loading'}
            >
              {status === 'loading' ? 'Joining Workspace...' : 'Accept & Join Roadmap'}
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
