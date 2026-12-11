import { apiError, noStoreJson, storeErrorResponse } from '@/lib/api';
import { getSessionFromRequest } from '@/lib/auth';
import {
  ALLOWED_EVIDENCE_TYPES,
  MAX_EVIDENCE_BYTES,
  MAX_EVIDENCE_IMAGES,
} from '@/lib/evidence-constants';
import { saveEvidenceImages } from '@/lib/evidence-store';
import { clientIp, rateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function POST(request) {
  const session = getSessionFromRequest(request);
  if (!session) {
    return apiError('Sessão expirada. Entre novamente no painel.', 401, 'UNAUTHORIZED');
  }

  const limit = rateLimit(`evidence:${clientIp(request)}`, {
    limit: 30,
    windowMs: 60 * 1000,
  });

  if (!limit.ok) {
    return apiError(
      `Muitos envios. Aguarde ${limit.retryAfter} segundo(s).`,
      429,
      'RATE_LIMITED'
    );
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return apiError('Não foi possível ler os arquivos enviados.', 400, 'INVALID_FORM_DATA');
  }

  const files = form.getAll('images').filter((item) => item && typeof item.arrayBuffer === 'function');

  if (files.length === 0) {
    return apiError('Selecione ao menos uma imagem.', 400, 'EVIDENCE_REQUIRED');
  }

  if (files.length > MAX_EVIDENCE_IMAGES) {
    return apiError(
      `Anexe no máximo ${MAX_EVIDENCE_IMAGES} imagens.`,
      400,
      'TOO_MANY_EVIDENCE_IMAGES'
    );
  }

  const uploads = [];

  for (const file of files) {
    if (!ALLOWED_EVIDENCE_TYPES.includes(file.type)) {
      return apiError('Use imagens JPG, PNG ou WebP.', 400, 'INVALID_EVIDENCE_TYPE');
    }

    if (file.size > MAX_EVIDENCE_BYTES) {
      return apiError('Cada imagem deve ter no máximo 1,2 MB.', 400, 'EVIDENCE_TOO_LARGE');
    }

    uploads.push({
      buffer: Buffer.from(await file.arrayBuffer()),
      filename: file.name,
      mimeType: file.type,
    });
  }

  try {
    const images = await saveEvidenceImages(uploads, session.sub || 'admin');
    return noStoreJson({ images }, 201);
  } catch (error) {
    return storeErrorResponse(error);
  }
}
