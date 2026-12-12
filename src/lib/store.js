import { randomInt, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { ObjectId } from 'mongodb';

import { getCollection } from '@/lib/mongo';
import { toIdKey } from '@/lib/player-id';
import { StoreError } from '@/lib/store-error';

const STORE_DIR = path.join(process.cwd(), '.data');
const STORE_FILE = path.join(STORE_DIR, 'blacklist.json');
const CASE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

let writeChain = Promise.resolve();

export function isDemoMode() {
  return !process.env.MONGODB_URI && process.env.NODE_ENV !== 'production';
}

export function toPublicEntry(entry) {
  return {
    caseCode: entry.caseCode,
    playerId: entry.playerId,
    nickname: entry.nickname,
    avatar: entry.avatar,
    reason: entry.reason,
    category: entry.category,
    severity: entry.severity,
    createdAt: entry.createdAt,
  };
}

function makeCaseCode() {
  let suffix = '';
  for (let index = 0; index < 6; index += 1) {
    suffix += CASE_ALPHABET[randomInt(0, CASE_ALPHABET.length)];
  }
  return `WP-${suffix}`;
}

function toIso(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

function fromMongo(doc) {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  return {
    ...rest,
    id: String(_id),
    createdAt: toIso(rest.createdAt),
    updatedAt: toIso(rest.updatedAt),
  };
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function clampLimit(limit, fallback = 100) {
  const parsed = Number.parseInt(limit, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(Math.max(parsed, 1), 200);
}

function demoSeed() {
  const now = Date.now();
  const hour = 60 * 60 * 1000;

  const specs = [
    {
      playerId: 'demo-cheat-01',
      nickname: 'NovaRage',
      category: 'theft',
      severity: 'critical',
      reason:
        'Uso recorrente de mira automática em partidas ranqueadas. Registros em vídeo e testemunhos de três equipes.',
      hoursAgo: 2,
    },
    {
      playerId: 'demo-scam-02',
      nickname: 'Lobo-Solitario',
      category: 'scam',
      severity: 'high',
      reason:
        'Aplicou golpe de recarga de moedas e deixou de entregar o serviço após o pagamento via Pix.',
      hoursAgo: 26,
    },
    {
      playerId: 'demo-toxic-03',
      nickname: 'M4sterX',
      category: 'toxic',
      severity: 'medium',
      reason:
        'Ofensas graves e sabotagem recorrente de partidas em equipe. Histórico de reincidência.',
      hoursAgo: 96,
    },
    {
      playerId: 'demo-abuse-04',
      nickname: 'PixelFada',
      category: 'abuse',
      severity: 'high',
      reason:
        'Assédio em chat de voz e ameaças a outros jogadores após derrota em torneio comunitário.',
      hoursAgo: 9 * 24,
    },
  ];

  return specs.map((spec) => {
    const createdAt = new Date(now - spec.hoursAgo * hour).toISOString();
    return {
      id: randomUUID(),
      caseCode: makeCaseCode(),
      playerId: spec.playerId,
      idKey: toIdKey(spec.playerId),
      nickname: spec.nickname,
      avatar: '',
      reason: spec.reason,
      category: spec.category,
      severity: spec.severity,
      evidenceUrl: '',
      notes: 'Registro fictício criado automaticamente para demonstração local.',
      createdAt,
      updatedAt: createdAt,
    };
  });
}

async function writeDemoStore(data) {
  await mkdir(STORE_DIR, { recursive: true });
  const temporary = `${STORE_FILE}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(temporary, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  await rename(temporary, STORE_FILE);
}

async function readDemoStore() {
  if (!isDemoMode()) {
    throw new StoreError(
      'DB_NOT_CONFIGURED',
      503,
      'Banco de dados não configurado. Defina a variável MONGODB_URI.'
    );
  }

  try {
    const raw = await readFile(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.entries)) throw new Error('Formato inválido');
    return parsed;
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.error('[demo-store] não foi possível ler .data/blacklist.json:', error.message);
      throw new StoreError(
        'DEMO_STORE_ERROR',
        500,
        'O armazenamento local de demonstração está corrompido. Apague a pasta .data e tente novamente.'
      );
    }

    const seeded = { version: 1, entries: demoSeed() };
    await writeDemoStore(seeded);
    return seeded;
  }
}

function mutateDemo(mutator) {
  const task = writeChain.then(async () => {
    const data = await readDemoStore();
    const result = await mutator(data);
    await writeDemoStore(data);
    return result;
  });

  writeChain = task.then(
    () => undefined,
    () => undefined
  );

  return task;
}

async function withMongo(operation) {
  try {
    return await operation();
  } catch (error) {
    if (error instanceof StoreError) throw error;

    if (error?.code === 11000) {
      throw new StoreError('DUPLICATE_ENTRY', 409, 'Este ID já está na blacklist.');
    }

    console.error('[store] erro no MongoDB:', error?.message || error);
    throw new StoreError(
      'DB_ERROR',
      503,
      'Não foi possível acessar o banco de dados. Tente novamente em instantes.'
    );
  }
}

export async function listEntries({ query = '', category = '', severity = '', limit = 100 } = {}) {
  const safeLimit = clampLimit(limit);

  if (isDemoMode()) {
    const data = await readDemoStore();
    const search = String(query).trim().toLowerCase();

    let entries = data.entries.slice();

    if (search) {
      entries = entries.filter((entry) =>
        [entry.playerId, entry.nickname, entry.reason, entry.caseCode].some((value) =>
          String(value ?? '').toLowerCase().includes(search)
        )
      );
    }

    if (category) entries = entries.filter((entry) => entry.category === category);
    if (severity) entries = entries.filter((entry) => entry.severity === severity);

    entries.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return { entries: entries.slice(0, safeLimit), total: entries.length };
  }

  return withMongo(async () => {
    const collection = await getCollection();
    const filter = {};

    const search = String(query).trim();
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [
        { playerId: regex },
        { nickname: regex },
        { reason: regex },
        { caseCode: regex },
      ];
    }

    if (category) filter.category = category;
    if (severity) filter.severity = severity;

    const [documents, total] = await Promise.all([
      collection.find(filter).sort({ createdAt: -1 }).limit(safeLimit).toArray(),
      collection.countDocuments(filter),
    ]);

    return { entries: documents.map(fromMongo), total };
  });
}

export async function listAllEntriesForSync() {
  if (isDemoMode()) {
    const data = await readDemoStore();
    return data.entries.map((entry) => ({
      id: entry.id,
      playerId: entry.playerId,
      nickname: entry.nickname,
      avatar: entry.avatar || '',
    }));
  }

  return withMongo(async () => {
    const collection = await getCollection();
    const documents = await collection
      .find({})
      .project({ _id: 1, playerId: 1, nickname: 1, avatar: 1 })
      .toArray();

    return documents.map((entry) => ({
      id: String(entry._id),
      playerId: entry.playerId,
      nickname: entry.nickname,
      avatar: entry.avatar || '',
    }));
  });
}

export async function getEntryById(id) {
  if (!id || typeof id !== 'string') return null;

  if (isDemoMode()) {
    const data = await readDemoStore();
    return data.entries.find((entry) => entry.id === id) ?? null;
  }

  if (!ObjectId.isValid(id)) return null;

  return withMongo(async () => {
    const collection = await getCollection();
    return fromMongo(await collection.findOne({ _id: new ObjectId(id) }));
  });
}

export async function findActiveByPlayerId(playerId) {
  const idKey = toIdKey(playerId);
  if (!idKey) return null;

  if (isDemoMode()) {
    const data = await readDemoStore();
    return data.entries.find((entry) => entry.idKey === idKey) ?? null;
  }

  return withMongo(async () => {
    const collection = await getCollection();
    return fromMongo(await collection.findOne({ idKey }));
  });
}

export async function createEntry(input) {
  const now = new Date();
  const base = {
    caseCode: makeCaseCode(),
    playerId: input.playerId,
    idKey: toIdKey(input.playerId),
    nickname: input.nickname,
    avatar: input.avatar || '',
    reason: input.reason,
    category: input.category,
    severity: input.severity,
    evidenceUrl: input.evidenceUrl || '',
    evidenceImages: Array.isArray(input.evidenceImages) ? input.evidenceImages : [],
    notes: input.notes || '',
  };

  if (isDemoMode()) {
    return mutateDemo((data) => {
      const duplicate = data.entries.find((entry) => entry.idKey === base.idKey);
      if (duplicate) {
        throw new StoreError('DUPLICATE_ENTRY', 409, 'Este ID já está na blacklist.');
      }

      const entry = {
        ...base,
        id: randomUUID(),
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };

      data.entries.push(entry);
      return entry;
    });
  }

  return withMongo(async () => {
    const collection = await getCollection();
    const result = await collection.insertOne({ ...base, createdAt: now, updatedAt: now });
    return fromMongo({ ...base, _id: result.insertedId, createdAt: now, updatedAt: now });
  });
}

export async function updateEntry(id, patch) {
  if (!id || typeof id !== 'string') return null;

  if (isDemoMode()) {
    return mutateDemo((data) => {
      const index = data.entries.findIndex((entry) => entry.id === id);
      if (index === -1) return null;

      data.entries[index] = {
        ...data.entries[index],
        ...patch,
        updatedAt: new Date().toISOString(),
      };

      return data.entries[index];
    });
  }

  if (!ObjectId.isValid(id)) return null;

  return withMongo(async () => {
    const collection = await getCollection();
    const document = await collection.findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: { ...patch, updatedAt: new Date() } },
      { returnDocument: 'after' }
    );

    return fromMongo(document);
  });
}

export async function removeEntry(id) {
  if (!id || typeof id !== 'string') return false;

  if (isDemoMode()) {
    return mutateDemo((data) => {
      const index = data.entries.findIndex((entry) => entry.id === id);
      if (index === -1) return false;
      data.entries.splice(index, 1);
      return true;
    });
  }

  if (!ObjectId.isValid(id)) return false;

  return withMongo(async () => {
    const collection = await getCollection();
    const result = await collection.deleteOne({ _id: new ObjectId(id) });
    return result.deletedCount === 1;
  });
}

export async function getRecentPublic(limit = 6) {
  const { entries } = await listEntries({ limit });
  return entries.map(toPublicEntry);
}

export async function getStats() {
  if (isDemoMode()) {
    const data = await readDemoStore();
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

    const highRisk = data.entries.filter(
      (entry) => entry.severity === 'high' || entry.severity === 'critical'
    ).length;
    const last7Days = data.entries.filter(
      (entry) => new Date(entry.createdAt).getTime() >= weekAgo
    ).length;
    const latestAt = data.entries.reduce(
      (latest, entry) => (entry.createdAt > latest ? entry.createdAt : latest),
      ''
    );

    return { total: data.entries.length, highRisk, last7Days, latestAt: latestAt || null };
  }

  return withMongo(async () => {
    const collection = await getCollection();
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [total, highRisk, last7Days, latest] = await Promise.all([
      collection.countDocuments({}),
      collection.countDocuments({ severity: { $in: ['high', 'critical'] } }),
      collection.countDocuments({ createdAt: { $gte: weekAgo } }),
      collection.find({}).sort({ createdAt: -1 }).limit(1).toArray(),
    ]);

    return {
      total,
      highRisk,
      last7Days,
      latestAt: latest[0]?.createdAt ? toIso(latest[0].createdAt) : null,
    };
  });
}
