import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { PlanServiceError } from '@/lib/plans';
import { formatZodError } from '@/lib/validation';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function jsonError(message: string, status = 400, details?: unknown) {
  return NextResponse.json(
    { ok: false, error: message, ...(details ? { details } : {}) },
    { status, headers: { 'Cache-Control': 'no-store' } },
  );
}

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

/**
 * Minimal same-origin check for mutating requests. Cookies are SameSite=Lax,
 * and this check blocks a cross-site form/fetch from replaying an action.
 */
export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get('origin');
  if (!origin) return;
  const host = request.headers.get('host');
  let originHost = '';
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new ApiError('رأس Origin غير صالح.', 403);
  }
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  let configuredHost = '';
  if (configured) {
    try {
      configuredHost = new URL(configured).host;
    } catch {
      configuredHost = '';
    }
  }
  if (originHost !== host && originHost !== configuredHost) {
    throw new ApiError('طلب غير مصرح به من أصل مختلف.', 403);
  }
}

export function queryObject(request: Request): Record<string, string> {
  const url = new URL(request.url);
  const result: Record<string, string> = {};
  for (const [key, value] of url.searchParams.entries()) {
    if (value.trim() !== '') result[key] = value;
  }
  return result;
}

export async function readJson(request: Request, maxBytes = 512 * 1024): Promise<unknown> {
  const length = Number(request.headers.get('content-length') || 0);
  if (length > maxBytes) throw new ApiError('حجم الطلب كبير جداً.', 413);
  const text = await request.text();
  if (text.length > maxBytes) throw new ApiError('حجم الطلب كبير جداً.', 413);
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError('صيغة JSON غير صالحة.', 400);
  }
}

// Small in-memory write limiter. A production multi-instance deployment should
// replace it with a shared rate limiter (e.g. Upstash or the platform edge).
const writeWindows = new Map<string, { count: number; resetAt: number }>();
const WRITE_LIMIT = 60;
const WRITE_WINDOW_MS = 10 * 60 * 1000;

export function checkWriteLimit(key: string): void {
  const now = Date.now();
  const current = writeWindows.get(key);
  if (!current || current.resetAt <= now) {
    writeWindows.set(key, { count: 1, resetAt: now + WRITE_WINDOW_MS });
    return;
  }
  if (current.count >= WRITE_LIMIT) {
    throw new ApiError('عدد العمليات كبير جداً. أعد المحاولة بعد بضع دقائق.', 429);
  }
  current.count += 1;
}

export function handleApiError(error: unknown) {
  if (error instanceof ZodError) {
    return jsonError(formatZodError(error), 422, error.issues);
  }
  if (error instanceof PlanServiceError) {
    return jsonError(error.message, error.status);
  }
  if (error instanceof ApiError) {
    return jsonError(error.message, error.status);
  }
  console.error('API error:', error);
  return jsonError('حدث خطأ غير متوقع. لم تُحفظ أي تغييرات.', 500);
}
