import { MongoClient } from 'mongodb';

import { StoreError } from '@/lib/store-error';

const DB_NAME = process.env.MONGODB_DB || 'weplay_blacklist';
const globalCache = globalThis;

export function isMongoConfigured() {
  return Boolean(process.env.MONGODB_URI);
}

export async function getCollection(name = 'blacklist') {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new StoreError(
      'DB_NOT_CONFIGURED',
      503,
      'Banco de dados não configurado. Defina a variável MONGODB_URI.'
    );
  }

  if (!globalCache.__wpMongoPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      minPoolSize: 0,
      serverSelectionTimeoutMS: 9000,
      connectTimeoutMS: 9000,
      socketTimeoutMS: 20000,
      promoteBuffers: true,
    });

    globalCache.__wpMongoPromise = client.connect().catch((error) => {
      globalCache.__wpMongoPromise = null;
      console.error('[mongo] falha na conexão:', error.message);
      throw new StoreError(
        'DB_UNAVAILABLE',
        503,
        'Não foi possível conectar ao MongoDB. Verifique a MONGODB_URI e a liberação de IP no Atlas.'
      );
    });
  }

  let client;
  try {
    client = await globalCache.__wpMongoPromise;
  } catch (error) {
    if (error instanceof StoreError) throw error;
    throw new StoreError(
      'DB_UNAVAILABLE',
      503,
      'Não foi possível conectar ao MongoDB. Tente novamente em instantes.'
    );
  }

  const collection = client.db(DB_NAME).collection(name);

  if (name === 'blacklist') {
    if (!globalCache.__wpMongoIndexes) {
      globalCache.__wpMongoIndexes = collection
        .createIndexes([
          { key: { idKey: 1 }, name: 'uniq_player_id', unique: true },
          { key: { createdAt: -1 }, name: 'recent_entries' },
          { key: { severity: 1 }, name: 'by_severity' },
        ])
        .catch((error) => {
          globalCache.__wpMongoIndexes = null;
          console.error('[mongo] não foi possível criar índices:', error.message);
        });
    }

    await globalCache.__wpMongoIndexes;
  }

  if (name === 'audit_logs') {
    if (!globalCache.__wpAuditIndexes) {
      globalCache.__wpAuditIndexes = collection
        .createIndexes([{ key: { createdAt: -1 }, name: 'recent_audit_logs' }])
        .catch((error) => {
          globalCache.__wpAuditIndexes = null;
          console.error('[mongo] não foi possível criar índice de auditoria:', error.message);
        });
    }

    await globalCache.__wpAuditIndexes;
  }

  return collection;
}
