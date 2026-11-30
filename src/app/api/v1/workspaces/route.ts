import { createWorkspaceSchema } from '@/lib/validation/schemas';
import { requireUser } from '@/server/auth/session';
import { handleApiError, jsonOk, parseJsonBody } from '@/server/http/api-helpers';
import { getRepository } from '@/server/repositories';

export async function GET() {
  try {
    const user = await requireUser();
    const repo = getRepository();
    const workspaces = await repo.listWorkspacesForUser(user.id);
    return jsonOk({ workspaces });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await parseJsonBody(request, createWorkspaceSchema);
    const repo = getRepository();
    const workspace = await repo.createWorkspace(user.id, body);
    return jsonOk({ workspace }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
