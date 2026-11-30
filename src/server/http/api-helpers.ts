import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { FinanceError } from '@/lib/finance';
import { AuthorizationError } from '@/server/auth/session';

export function jsonOk<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

export function jsonError(
  status: number,
  code: string,
  message: string,
  details?: unknown
): NextResponse {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    { status }
  );
}

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof AuthorizationError) {
    return jsonError(err.status, err.code, err.message);
  }
  if (err instanceof ZodError) {
    return jsonError(400, 'VALIDATION_ERROR', 'Invalid request payload', err.flatten());
  }
  if (err instanceof FinanceError) {
    return jsonError(400, err.code, err.message);
  }
  if (err instanceof Error && err.message === 'GOAL_NOT_FOUND') {
    return jsonError(404, 'GOAL_NOT_FOUND', 'Financial goal not found in this workspace.');
  }

  console.error('[API Error]', err);
  return jsonError(500, 'INTERNAL_ERROR', 'An unexpected server error occurred.');
}

export async function parseJsonBody<T>(
  request: Request,
  schema: { parse: (input: unknown) => T }
): Promise<T> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new FinanceError('INVALID_INPUT', 'Malformed JSON body');
  }
  return schema.parse(raw);
}
