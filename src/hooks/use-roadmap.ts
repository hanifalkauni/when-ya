'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AllocationMode, GoalCategory, OverflowStrategy } from '@/lib/finance';
import type { RoadmapPayload, ShareLinkRecord, WorkspaceInvitationRecord } from '@/server/repositories/types';

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const data = await res.json();
  if (!res.ok) {
    const message = data?.error?.message ?? 'Request failed';
    throw new Error(message);
  }
  return data as T;
}

export function useRoadmapQuery(workspaceId: string) {
  return useQuery<RoadmapPayload>({
    queryKey: ['roadmap', workspaceId],
    queryFn: () => apiFetch<RoadmapPayload>(`/api/v1/workspaces/${workspaceId}/roadmap`),
  });
}

export function useUpdateWorkspaceMutation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: Record<string, unknown>) =>
      apiFetch(`/api/v1/workspaces/${workspaceId}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['roadmap', workspaceId] });
    },
  });
}

export function useCreateGoalMutation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      title: string;
      category: GoalCategory;
      targetAmount: number;
      initialBalance: number;
      expectedAnnualYieldBps: number;
      targetDateOverride?: string | null;
      milestones: { label: string; thresholdAmount: number }[];
    }) =>
      apiFetch(`/api/v1/workspaces/${workspaceId}/goals`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['roadmap', workspaceId] });
    },
  });
}

export function useUpdateGoalMutation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      goalId,
      patch,
    }: {
      goalId: string;
      patch: Record<string, unknown>;
    }) =>
      apiFetch(`/api/v1/workspaces/${workspaceId}/goals/${goalId}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['roadmap', workspaceId] });
    },
  });
}

export function useDeleteGoalMutation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (goalId: string) =>
      apiFetch(`/api/v1/workspaces/${workspaceId}/goals/${goalId}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['roadmap', workspaceId] });
    },
  });
}

export function useReorderGoalsMutation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (orderedGoalIds: string[]) =>
      apiFetch(`/api/v1/workspaces/${workspaceId}/goals/reorder`, {
        method: 'PATCH',
        body: JSON.stringify({ orderedGoalIds }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['roadmap', workspaceId] });
    },
  });
}

export function useUpdateAllocationMutation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      mode: AllocationMode;
      overflowStrategy: OverflowStrategy;
      goalWeights: Record<string, number>;
    }) =>
      apiFetch(`/api/v1/workspaces/${workspaceId}/allocation`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['roadmap', workspaceId] });
    },
  });
}

export function useLogContributionMutation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      goalId: string;
      contributorSlot: 'partner_a' | 'partner_b' | 'joint' | 'bonus';
      entryType: 'deposit' | 'withdrawal' | 'yield_adjustment';
      amount: number;
      contributionDate: string;
      note?: string | null;
      receiptStoragePath?: string | null;
    }) =>
      apiFetch(`/api/v1/workspaces/${workspaceId}/contributions`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['roadmap', workspaceId] });
    },
  });
}

export function useShareLinksQuery(workspaceId: string, enabled: boolean) {
  return useQuery<{ shareLinks: ShareLinkRecord[] }>({
    queryKey: ['share-links', workspaceId],
    queryFn: () => apiFetch(`/api/v1/workspaces/${workspaceId}/share-links`),
    enabled,
  });
}

export function useCreateShareLinkMutation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      passcode?: string | null;
      allowSimulator: boolean;
      showReceipts: boolean;
      expiresInDays?: number | null;
    }) =>
      apiFetch<{ shareLink: ShareLinkRecord; rawToken: string; partnerPath: string }>(
        `/api/v1/workspaces/${workspaceId}/share-links`,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['share-links', workspaceId] });
    },
  });
}

export function useRevokeShareLinkMutation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (linkId: string) =>
      apiFetch(`/api/v1/workspaces/${workspaceId}/share-links/${linkId}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['share-links', workspaceId] });
    },
  });
}

export function useInvitationsQuery(workspaceId: string, enabled: boolean) {
  return useQuery<{ invitations: WorkspaceInvitationRecord[] }>({
    queryKey: ['invitations', workspaceId],
    queryFn: () => apiFetch(`/api/v1/workspaces/${workspaceId}/invitations`),
    enabled,
  });
}

export function useCreateInvitationMutation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { invitedEmail: string; partnerSlot: 'partner_a' | 'partner_b' }) =>
      apiFetch<{
        invitation: WorkspaceInvitationRecord;
        rawToken: string;
        invitePath: string;
      }>(`/api/v1/workspaces/${workspaceId}/invitations`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['invitations', workspaceId] });
    },
  });
}
