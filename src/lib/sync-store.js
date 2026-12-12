import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { getCollection } from '@/lib/mongo';
import { StoreError } from '@/lib/store-error';

const DEMO_FILE = path.join(process.cwd(), '.data', 'sync-jobs.json');

function isDemoMode() {
  return !process.env.MONGODB_URI && process.env.NODE_ENV !== 'production';
}

function toIso(value) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : String(value);
}

function fromDocument(document) {
  if (!document) return null;

  return {
    id: document.id || document._id,
    status: document.status,
    delayMs: document.delayMs,
    total: document.total,
    processed: document.processed,
    updated: document.updated,
    unchanged: document.unchanged,
    skipped: document.skipped,
    failed: document.failed,
    entryIds: Array.isArray(document.entryIds) ? document.entryIds : [],
    results: Array.isArray(document.results) ? document.results : [],
    createdAt: toIso(document.createdAt),
    updatedAt: toIso(document.updatedAt),
    finishedAt: toIso(document.finishedAt),
    actor: document.actor || null,
    baseUrl: document.baseUrl || null,
  };
}

export function toPublicSyncJob(job) {
  if (!job) return null;

  return {
    id: job.id,
    status: job.status,
    delayMs: job.delayMs,
    total: job.total,
    processed: job.processed,
    updated: job.updated,
    unchanged: job.unchanged,
    skipped: job.skipped,
    failed: job.failed,
    results: job.results,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
    finishedAt: job.finishedAt,
    actor: job.actor,
  };
}

async function readDemoJobs() {
  try {
    const parsed = JSON.parse(await readFile(DEMO_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

async function writeDemoJobs(jobs) {
  await mkdir(path.dirname(DEMO_FILE), { recursive: true });
  const temporary = `${DEMO_FILE}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(temporary, `${JSON.stringify(jobs, null, 2)}\n`, 'utf8');
  await rename(temporary, DEMO_FILE);
}

export async function getRunningSyncJob() {
  if (isDemoMode()) {
    const jobs = await readDemoJobs();
    return fromDocument(jobs.find((job) => job.status === 'running') || null);
  }

  const collection = await getCollection('sync_jobs');
  return fromDocument(await collection.findOne({ status: 'running' }));
}

export async function getSyncJob(id) {
  if (!id) return null;

  if (isDemoMode()) {
    const jobs = await readDemoJobs();
    return fromDocument(jobs.find((job) => job.id === id) || null);
  }

  const collection = await getCollection('sync_jobs');
  return fromDocument(await collection.findOne({ _id: id }));
}

export async function getLatestSyncJob() {
  if (isDemoMode()) {
    const jobs = await readDemoJobs();
    return fromDocument(
      jobs
        .slice()
        .sort((left, right) => String(right.createdAt).localeCompare(String(left.createdAt)))[0] ||
        null
    );
  }

  const collection = await getCollection('sync_jobs');
  const document = await collection.find({}).sort({ createdAt: -1 }).limit(1).toArray();
  return fromDocument(document[0] || null);
}

export async function createSyncJob({ entryIds, delayMs, actor, baseUrl }) {
  const running = await getRunningSyncJob();
  if (running) {
    throw new StoreError(
      'SYNC_ALREADY_RUNNING',
      409,
      'Já existe uma sincronização em andamento. Aguarde ou cancele antes de iniciar outra.'
    );
  }

  const now = new Date();
  const job = {
    id: randomUUID(),
    status: 'running',
    delayMs,
    total: entryIds.length,
    processed: 0,
    updated: 0,
    unchanged: 0,
    skipped: 0,
    failed: 0,
    entryIds,
    results: [],
    createdAt: isDemoMode() ? now.toISOString() : now,
    updatedAt: isDemoMode() ? now.toISOString() : now,
    finishedAt: null,
    actor,
    baseUrl: baseUrl || null,
  };

  if (isDemoMode()) {
    const jobs = await readDemoJobs();
    await writeDemoJobs([job, ...jobs].slice(0, 20));
    return fromDocument(job);
  }

  const collection = await getCollection('sync_jobs');
  await collection.insertOne({ _id: job.id, ...job });
  return fromDocument(job);
}

export async function updateSyncJob(id, patch) {
  if (isDemoMode()) {
    const jobs = await readDemoJobs();
    const index = jobs.findIndex((job) => job.id === id);
    if (index === -1) return null;

    jobs[index] = {
      ...jobs[index],
      ...patch,
      updatedAt: new Date().toISOString(),
    };

    await writeDemoJobs(jobs);
    return fromDocument(jobs[index]);
  }

  const collection = await getCollection('sync_jobs');
  const updated = await collection.findOneAndUpdate(
    { _id: id },
    { $set: { ...patch, updatedAt: new Date() } },
    { returnDocument: 'after' }
  );

  return fromDocument(updated);
}

export async function cancelSyncJob(id) {
  const job = await getSyncJob(id);
  if (!job) return null;
  if (job.status !== 'running') return job;

  return updateSyncJob(id, {
    status: 'cancelled',
    finishedAt: new Date().toISOString(),
  });
}
