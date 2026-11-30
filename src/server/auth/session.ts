import { headers } from 'next/headers';
import { and, eq } from 'drizzle-orm';
import { getDb, isDatabaseConfigured } from '@/db';
import { workspaceMembers } from '@/db/schema';
import { getAuth } from '@/lib/auth';

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  isDemo: boolean;
}

export const DEMO_USER: SessionUser = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'raka@when-ya.id',
  fullName: 'Raka Pratama',
  isDemo: true,
};

export class AuthorizationError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  if (!isDatabaseConfigured()) {
    return DEMO_USER;
  }

  const auth = getAuth();
  if (!auth) return null;
  const reqHeaders = await headers();
  const session = await auth.api.getSession({ headers: reqHeaders });
  if (!session?.user) return null;

  return {
    id: session.user.id,
    email: session.user.email,
    fullName: session.user.name,
    isDemo: false,
  };
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthorizationError(401, 'UNAUTHORIZED', 'Authentication required.');
  }
  return user;
}

export async function requireWorkspaceMember(
  workspaceId: string,
  requiredRole?: 'owner' | 'partner'
): Promise<{ user: SessionUser; role: 'owner' | 'partner'; partnerSlot: 'partner_a' | 'partner_b' }> {
  const user = await requireUser();

  if (!isDatabaseConfigured()) {
    return {
      user,
      role: 'owner',
      partnerSlot: 'partner_a',
    };
  }

  const db = getDb();
  const [membership] = await db
    .select()
    .from(workspaceMembers)
    .where(
      and(
        eq(workspaceMembers.workspaceId, workspaceId),
        eq(workspaceMembers.userId, user.id)
      )
    )
    .limit(1);

  if (!membership) {
    throw new AuthorizationError(403, 'FORBIDDEN', 'You do not have access to this workspace.');
  }

  const role = membership.role === 'owner' ? 'owner' : 'partner';
  if (requiredRole === 'owner' && role !== 'owner') {
    throw new AuthorizationError(403, 'OWNER_REQUIRED', 'Only the workspace owner can perform this action.');
  }

  return {
    user,
    role,
    partnerSlot: membership.partnerSlot === 'partner_b' ? 'partner_b' : 'partner_a',
  };
}
