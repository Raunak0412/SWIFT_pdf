import path from 'path';

export const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024;
export const CHUNK_SIZE_BYTES = 1 * 1024 * 1024;
export const FILE_RETENTION_MS = 60 * 60 * 1000;
export const DOWNLOAD_TOKEN_TTL_MS = 30 * 60 * 1000;
export const SHARE_LINK_TTL_MS = 24 * 60 * 60 * 1000;
export const CLEANUP_INTERVAL_MS = 30 * 60 * 1000;

export const storageRoot = path.resolve(__dirname, '../tmp');
export const uploadRoot = path.join(storageRoot, 'uploads');
export const chunkRoot = path.join(storageRoot, 'chunks');
export const outputRoot = path.join(storageRoot, 'outputs');

export const QUEUE_BACKEND = (process.env.QUEUE_BACKEND || 'local').toLowerCase();
export const STORAGE_BACKEND = (process.env.STORAGE_BACKEND || 'local').toLowerCase();

export const REDIS_URL = process.env.REDIS_URL || '';
export const BULLMQ_QUEUE_NAME = process.env.BULLMQ_QUEUE_NAME || 'swiftpdf-jobs';
export const WORKER_CONCURRENCY = Number(process.env.WORKER_CONCURRENCY || 1);

export const R2_ENDPOINT = process.env.R2_ENDPOINT || '';
export const R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID || '';
export const R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY || '';
export const R2_BUCKET = process.env.R2_BUCKET || '';
export const R2_REGION = process.env.R2_REGION || 'auto';

export const PYTHON_BIN = process.env.PYTHON_BIN || '';
