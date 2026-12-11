import { NextResponse } from 'next/server';

import { apiError, noStoreJson, storeErrorResponse } from '@/lib/api';
import { getSessionFromRequest } from '@/lib/auth';
import { getEvidenceImage, removeEvidenceImages } from '@/lib/evidence-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 20;

export async function GET(request, { params }) {
  if (!getSessionFromRequest(request)) {
    return apiError('Sessão expirada. Entre novamente no painel.', 401, 'UNAUTHORIZED');
  }

  const { id } = await params;
  const image = await getEvidenceImage(id);

  if (!image) {
    return apiError('Imagem não encontrada.', 404, 'EVIDENCE_NOT_FOUND');
  }

  const safeName = String(image.filename || 'evidencia').replace(/["\\\r\n]/g, '').slice(0, 120);

  return new NextResponse(new Uint8Array(image.buffer), {
    status: 200,
    headers: {
      'Content-Type': image.mimeType,
      'Content-Disposition': `inline; filename="${safeName}"`,
      'Content-Length': String(image.buffer.length),
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export async function DELETE(request, { params }) {
  if (!getSessionFromRequest(request)) {
    return apiError('Sessão expirada. Entre novamente no painel.', 401, 'UNAUTHORIZED');
  }

  const { id } = await params;

  try {
    await removeEvidenceImages([id]);
    return noStoreJson({ ok: true });
  } catch (error) {
    return storeErrorResponse(error);
  }
}
