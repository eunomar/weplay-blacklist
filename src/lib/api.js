import { NextResponse } from 'next/server';

import { StoreError } from '@/lib/store-error';

export function apiError(message, status = 400, code = 'BAD_REQUEST', extra = {}) {
  return NextResponse.json(
    { error: message, code, ...extra },
    { status, headers: { 'Cache-Control': 'no-store' } }
  );
}

export function storeErrorResponse(error) {
  if (error instanceof StoreError) {
    return apiError(error.message, error.status, error.code);
  }

  console.error('[api] erro inesperado:', error);
  return apiError('Erro interno inesperado. Tente novamente.', 500, 'INTERNAL_ERROR');
}

export function noStoreJson(payload, status = 200) {
  return NextResponse.json(payload, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

export function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export async function readJson(request) {
  try {
    const body = await request.json();
    return isPlainObject(body) ? body : null;
  } catch {
    return null;
  }
}
