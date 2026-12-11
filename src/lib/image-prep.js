import {
  ALLOWED_EVIDENCE_TYPES,
  MAX_EVIDENCE_BYTES,
  MAX_EVIDENCE_ORIGINAL_BYTES,
} from '@/lib/evidence-constants';

const TARGET_BYTES = 1_000_000;

function canvasToBlob(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Não foi possível processar a imagem.'));
      },
      'image/jpeg',
      quality
    );
  });
}

function makeJpegName(name) {
  const base = String(name || 'evidencia')
    .replace(/\.[^.]+$/, '')
    .replace(/[^\w.-]+/g, '-')
    .slice(0, 80);

  return `${base || 'evidencia'}.jpg`;
}

export async function prepareEvidenceImage(file) {
  if (!file) throw new Error('Selecione uma imagem.');
  if (!ALLOWED_EVIDENCE_TYPES.includes(file.type)) {
    throw new Error('Use imagens JPG, PNG ou WebP.');
  }

  if (file.size > MAX_EVIDENCE_ORIGINAL_BYTES) {
    throw new Error('A imagem original deve ter no máximo 12 MB.');
  }

  if (file.size <= TARGET_BYTES) return file;

  if (typeof createImageBitmap !== 'function') {
    if (file.size <= MAX_EVIDENCE_BYTES) return file;
    throw new Error('Seu navegador não conseguiu comprimir a imagem.');
  }

  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('Não foi possível ler a imagem. Tente outro arquivo.');
  }

  try {
    const attempts = [
      { maxDimension: 1600, quality: 0.82 },
      { maxDimension: 1200, quality: 0.75 },
      { maxDimension: 900, quality: 0.7 },
    ];

    for (const attempt of attempts) {
      const scale = Math.min(
        1,
        attempt.maxDimension / Math.max(bitmap.width, bitmap.height)
      );
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const context = canvas.getContext('2d');
      if (!context) throw new Error('Não foi possível processar a imagem.');

      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, width, height);
      context.drawImage(bitmap, 0, 0, width, height);

      const blob = await canvasToBlob(canvas, attempt.quality);
      if (blob.size <= TARGET_BYTES) {
        return new File([blob], makeJpegName(file.name), {
          type: 'image/jpeg',
          lastModified: Date.now(),
        });
      }
    }

    throw new Error('A imagem continua grande após a compressão. Use uma imagem menor.');
  } finally {
    bitmap.close?.();
  }
}
