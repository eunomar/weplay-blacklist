import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import {
  ALLOWED_EVIDENCE_TYPES,
  MAX_EVIDENCE_BYTES,
  MAX_EVIDENCE_IMAGES,
} from '@/lib/evidence-constants';
import { getCollection } from '@/lib/mongo';
import { StoreError } from '@/lib/store-error';

const DEMO_DIR = path.join(process.cwd(), '.data', 'evidence');
const DEMO_FILE = path.join(process.cwd(), '.data', 'evidence.json');

function isDemoMode() {
  return !process.env.MONGODB_URI && process.env.NODE_ENV !== 'production';
}

function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;

  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

function cleanFilename(value) {
  const name = path.basename(String(value || 'imagem')).replace(/[\u0000-\u001f\u007f"]/g, '');
  return name.trim().slice(0, 120) || 'imagem';
}

function validateUpload(upload) {
  if (!upload || !Buffer.isBuffer(upload.buffer)) {
    throw new StoreError('INVALID_EVIDENCE', 400, 'Arquivo de imagem inválido.');
  }

  if (upload.buffer.length === 0) {
    throw new StoreError('INVALID_EVIDENCE', 400, 'A imagem está vazia.');
  }

  if (upload.buffer.length > MAX_EVIDENCE_BYTES) {
    throw new StoreError(
      'EVIDENCE_TOO_LARGE',
      400,
      'Cada imagem deve ter no máximo 1,2 MB.'
    );
  }

  const detected = detectImageType(upload.buffer);
  if (!detected || !ALLOWED_EVIDENCE_TYPES.includes(detected)) {
    throw new StoreError(
      'INVALID_EVIDENCE_TYPE',
      400,
      'Envie imagens JPG, PNG ou WebP válidas.'
    );
  }

  return {
    mimeType: detected,
    filename: cleanFilename(upload.filename),
    size: upload.buffer.length,
  };
}

async function readDemoEvidence() {
  try {
    const parsed = JSON.parse(await readFile(DEMO_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

async function writeDemoEvidence(items) {
  await mkdir(path.dirname(DEMO_FILE), { recursive: true });
  const temporary = `${DEMO_FILE}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(temporary, `${JSON.stringify(items, null, 2)}\n`, 'utf8');
  const { rename } = await import('node:fs/promises');
  await rename(temporary, DEMO_FILE);
}

export async function saveEvidenceImages(uploads, createdBy = 'admin') {
  if (!Array.isArray(uploads) || uploads.length === 0) {
    throw new StoreError('EVIDENCE_REQUIRED', 400, 'Selecione ao menos uma imagem.');
  }

  if (uploads.length > MAX_EVIDENCE_IMAGES) {
    throw new StoreError(
      'TOO_MANY_EVIDENCE_IMAGES',
      400,
      `Envie no máximo ${MAX_EVIDENCE_IMAGES} imagens.`
    );
  }

  const validated = uploads.map((upload) => ({
    ...validateUpload(upload),
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    createdBy,
  }));

  if (isDemoMode()) {
    await mkdir(DEMO_DIR, { recursive: true });
    const existing = await readDemoEvidence();

    for (let index = 0; index < validated.length; index += 1) {
      const item = validated[index];
      await writeFile(path.join(DEMO_DIR, item.id), uploads[index].buffer);
    }

    const metadata = validated.map(({ buffer, ...item }) => item);
    await writeDemoEvidence([...existing, ...metadata]);
    return metadata.map(({ id, filename, mimeType, size }) => ({
      id,
      filename,
      mimeType,
      size,
    }));
  }

  const collection = await getCollection('evidence_images');
  const documents = validated.map((item, index) => ({
    _id: item.id,
    data: uploads[index].buffer,
    mimeType: item.mimeType,
    filename: item.filename,
    size: item.size,
    createdAt: new Date(),
    createdBy,
  }));

  await collection.insertMany(documents);

  return validated.map(({ id, filename, mimeType, size }) => ({
    id,
    filename,
    mimeType,
    size,
  }));
}

export async function getEvidenceImagesMetadata(ids) {
  const uniqueIds = [...new Set((ids || []).filter(Boolean))];
  if (uniqueIds.length === 0) return [];

  if (uniqueIds.length > MAX_EVIDENCE_IMAGES) {
    throw new StoreError(
      'TOO_MANY_EVIDENCE_IMAGES',
      400,
      `Use no máximo ${MAX_EVIDENCE_IMAGES} imagens.`
    );
  }

  if (isDemoMode()) {
    const items = await readDemoEvidence();
    const map = new Map(items.map((item) => [item.id, item]));

    return uniqueIds.map((id) => {
      const item = map.get(id);
      if (!item) {
        throw new StoreError(
          'EVIDENCE_NOT_FOUND',
          400,
          'Uma das imagens não foi encontrada. Anexe novamente.'
        );
      }
      return {
        id: item.id,
        filename: item.filename,
        mimeType: item.mimeType,
        size: item.size,
      };
    });
  }

  const collection = await getCollection('evidence_images');
  const documents = await collection
    .find({ _id: { $in: uniqueIds } })
    .project({ data: 0 })
    .toArray();
  const map = new Map(documents.map((item) => [item._id, item]));

  return uniqueIds.map((id) => {
    const item = map.get(id);
    if (!item) {
      throw new StoreError(
        'EVIDENCE_NOT_FOUND',
        400,
        'Uma das imagens não foi encontrada. Anexe novamente.'
      );
    }
    return {
      id: item._id,
      filename: item.filename,
      mimeType: item.mimeType,
      size: item.size,
    };
  });
}

export async function getEvidenceImage(id) {
  if (!id) return null;

  if (isDemoMode()) {
    const items = await readDemoEvidence();
    const item = items.find((candidate) => candidate.id === id);
    if (!item) return null;

    try {
      return {
        buffer: await readFile(path.join(DEMO_DIR, id)),
        mimeType: item.mimeType,
        filename: item.filename,
      };
    } catch {
      return null;
    }
  }

  const collection = await getCollection('evidence_images');
  const item = await collection.findOne({ _id: id });
  if (!item) return null;

  const buffer = Buffer.isBuffer(item.data)
    ? item.data
    : Buffer.from(item.data.buffer || item.data);

  return {
    buffer,
    mimeType: item.mimeType,
    filename: item.filename,
  };
}

export async function removeEvidenceImages(ids) {
  const uniqueIds = [...new Set((ids || []).filter(Boolean))];
  if (uniqueIds.length === 0) return;

  if (isDemoMode()) {
    const items = await readDemoEvidence();
    const keep = items.filter((item) => !uniqueIds.includes(item.id));
    await writeDemoEvidence(keep);
    await Promise.all(
      uniqueIds.map((id) => rm(path.join(DEMO_DIR, id), { force: true }))
    );
    return;
  }

  const collection = await getCollection('evidence_images');
  await collection.deleteMany({ _id: { $in: uniqueIds } });
}
