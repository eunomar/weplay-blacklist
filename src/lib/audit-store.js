import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { getCollection } from '@/lib/mongo';

const DEMO_FILE = path.join(process.cwd(), '.data', 'audit-logs.json');
const MAX_DEMO_LOGS = 500;
const MAX_LIMIT = 200;

function isDemoMode() {
  return !process.env.MONGODB_URI && process.env.NODE_ENV !== 'production';
}

function cleanText(value, maxLength = 300) {
  return String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, maxLength);
}

function normalizeEntry(entry) {
  return {
    entryId: entry?.id || null,
    playerId: cleanText(entry?.playerId, 64),
    nickname: cleanText(entry?.nickname, 80),
    caseCode: cleanText(entry?.caseCode, 32),
  };
}

function normalizeLog(input) {
  return {
    id: randomUUID(),
    action: input.action,
    actor: cleanText(input.actor || 'admin', 64),
    ...normalizeEntry(input.entry),
    changes: input.changes || null,
  };
}

async function readDemoLogs() {
  try {
    const parsed = JSON.parse(await readFile(DEMO_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

async function writeDemoLogs(logs) {
  await mkdir(path.dirname(DEMO_FILE), { recursive: true });
  const temporary = `${DEMO_FILE}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(temporary, `${JSON.stringify(logs, null, 2)}\n`, 'utf8');
  await rename(temporary, DEMO_FILE);
}

export async function createAuditLog({ action, actor, entry, changes = null }) {
  const log = normalizeLog({ action, actor, entry, changes });

  if (isDemoMode()) {
    const existing = await readDemoLogs();
    const createdAt = new Date().toISOString();
    const next = [{ ...log, createdAt }, ...existing].slice(0, MAX_DEMO_LOGS);
    await writeDemoLogs(next);
    return { ...log, createdAt };
  }

  const collection = await getCollection('audit_logs');
  const createdAt = new Date();
  await collection.insertOne({ _id: log.id, ...log, createdAt });
  return { ...log, createdAt: createdAt.toISOString() };
}

export async function recordAudit(payload) {
  try {
    return await createAuditLog(payload);
  } catch (error) {
    console.error('[audit] não foi possível registrar a alteração:', error.message);
    return null;
  }
}

export async function listAuditLogs(limit = 100) {
  const parsed = Number.parseInt(limit, 10);
  const safeLimit = Number.isFinite(parsed) ? Math.min(Math.max(parsed, 1), MAX_LIMIT) : 100;

  if (isDemoMode()) {
    const logs = await readDemoLogs();
    return logs.slice(0, safeLimit);
  }

  const collection = await getCollection('audit_logs');
  const documents = await collection
    .find({})
    .sort({ createdAt: -1 })
    .limit(safeLimit)
    .toArray();

  return documents.map((document) => ({
    id: document._id,
    action: document.action,
    actor: document.actor,
    entryId: document.entryId,
    playerId: document.playerId,
    nickname: document.nickname,
    caseCode: document.caseCode,
    changes: document.changes || null,
    createdAt:
      document.createdAt instanceof Date
        ? document.createdAt.toISOString()
        : String(document.createdAt),
  }));
}
