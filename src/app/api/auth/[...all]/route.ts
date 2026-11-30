import { toNextJsHandler } from 'better-auth/next-js';
import { NextResponse } from 'next/server';
import { getAuth } from '@/lib/auth';

export async function GET(request: Request): Promise<Response> {
  const auth = getAuth();
  if (!auth) {
    return NextResponse.json(
      { ok: true, mode: 'demo', message: 'Running in Demo Mode without DATABASE_URL.' },
      { status: 200 }
    );
  }
  const handler = toNextJsHandler(auth);
  return handler.GET(request);
}

export async function POST(request: Request): Promise<Response> {
  const auth = getAuth();
  if (!auth) {
    return NextResponse.json(
      { error: 'AUTH_DISABLED_IN_DEMO', message: 'Configure DATABASE_URL to enable live Better Auth.' },
      { status: 400 }
    );
  }
  const handler = toNextJsHandler(auth);
  return handler.POST(request);
}
