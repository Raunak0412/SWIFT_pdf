import { randomUUID } from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { Readable } from 'stream';
import type { Express } from 'express';
import {
  chunkRoot,
  CLEANUP_INTERVAL_MS,
  DOWNLOAD_TOKEN_TTL_MS,
  FILE_RETENTION_MS,
  outputRoot,
  R2_ACCESS_KEY_ID,
  R2_BUCKET,
  R2_ENDPOINT,
  R2_REGION,
  R2_SECRET_ACCESS_KEY,
  SHARE_LINK_TTL_MS,
  STORAGE_BACKEND,
  uploadRoot,
} from '../config';
import type { OutputRecord, ShareRecord, UploadRecord } from '../types';

type ChunkUploadResult = { uploadId: string; completed: boolean; record?: UploadRecord };

interface StorageAdapter {
  initializeStorage: () => Promise<void>;
  saveDirectUpload: (file: Express.Multer.File) => Promise<UploadRecord>;
  saveUploadChunk: (params: {
    file: Express.Multer.File;
    uploadId?: string;
    chunkIndex: number;
    totalChunks: number;
    originalName: string;
    mimeType?: string;
  }) => Promise<ChunkUploadResult>;
  getUpload: (uploadId: string) => UploadRecord | null;
  createOutputRecord: (params: {
    jobToken: string;
    fileName: string;
    mimeType: string;
    content: Buffer | string;
    metadata?: Record<string, unknown>;
  }) => Promise<OutputRecord>;
  registerOutputFile: (params: {
    jobToken: string;
    fileName: string;
    mimeType: string;
    sourcePath: string;
    metadata?: Record<string, unknown>;
  }) => Promise<OutputRecord>;
  getOutput: (jobToken: string) => OutputRecord | null;
  consumeDownload: (jobToken: string) => OutputRecord | null;
  createShareRecord: (jobToken: string) => ShareRecord | null;
  getShareRecord: (shareToken: string) => ShareRecord | null;
  createReadStreamFromStoredPath: (storedPath: string) => Promise<NodeJS.ReadableStream>;
  cleanupExpiredArtifacts: () => Promise<void>;
}

abstract class BaseStorageAdapter implements StorageAdapter {
  protected readonly uploads = new Map<string, UploadRecord>();
  protected readonly outputs = new Map<string, OutputRecord>();
  protected readonly shares = new Map<string, ShareRecord>();

  abstract initializeStorage(): Promise<void>;
  abstract saveDirectUpload(file: Express.Multer.File): Promise<UploadRecord>;
  abstract saveUploadChunk(params: {
    file: Express.Multer.File;
    uploadId?: string;
    chunkIndex: number;
    totalChunks: number;
    originalName: string;
    mimeType?: string;
  }): Promise<ChunkUploadResult>;
  abstract createReadStreamFromStoredPath(storedPath: string): Promise<NodeJS.ReadableStream>;
  protected abstract writeOutput(params: {
    jobToken: string;
    fileName: string;
    mimeType: string;
    content: Buffer;
    metadata?: Record<string, unknown>;
  }): Promise<OutputRecord>;
  protected abstract deleteStoredFile(storedPath: string): Promise<void>;

  getUpload(uploadId: string) {
    return this.uploads.get(uploadId) ?? null;
  }

  async createOutputRecord(params: {
    jobToken: string;
    fileName: string;
    mimeType: string;
    content: Buffer | string;
    metadata?: Record<string, unknown>;
  }) {
    const contentBuffer = Buffer.isBuffer(params.content)
      ? params.content
      : Buffer.from(params.content, 'utf8');
    return this.writeOutput({ ...params, content: contentBuffer });
  }

  async registerOutputFile(params: {
    jobToken: string;
    fileName: string;
    mimeType: string;
    sourcePath: string;
    metadata?: Record<string, unknown>;
  }) {
    const content = await fs.readFile(params.sourcePath);
    return this.writeOutput({
      jobToken: params.jobToken,
      fileName: params.fileName,
      mimeType: params.mimeType,
      content,
      metadata: params.metadata,
    });
  }

  getOutput(jobToken: string) {
    return this.outputs.get(jobToken) ?? null;
  }

  consumeDownload(jobToken: string) {
    const output = this.outputs.get(jobToken);
    if (!output) return null;
    if (output.downloadConsumed || output.downloadExpiresAt < Date.now()) {
      return null;
    }

    output.downloadConsumed = true;
    this.outputs.set(jobToken, output);
    return output;
  }

  createShareRecord(jobToken: string) {
    const output = this.outputs.get(jobToken);
    if (!output) return null;

    const shareToken = randomUUID();
    const record: ShareRecord = {
      shareToken,
      jobToken,
      outputPath: output.storedPath,
      fileName: output.fileName,
      mimeType: output.mimeType,
      expiresAt: Date.now() + SHARE_LINK_TTL_MS,
    };

    this.shares.set(shareToken, record);
    return record;
  }

  getShareRecord(shareToken: string) {
    const share = this.shares.get(shareToken);
    if (!share) return null;
    if (share.expiresAt < Date.now()) {
      this.shares.delete(shareToken);
      return null;
    }

    return share;
  }

  async cleanupExpiredArtifacts() {
    const now = Date.now();

    for (const [uploadId, upload] of this.uploads.entries()) {
      if (upload.createdAt + FILE_RETENTION_MS >= now) continue;
      await this.deleteStoredFile(upload.storedPath);
      this.uploads.delete(uploadId);
    }

    for (const [jobToken, output] of this.outputs.entries()) {
      if (output.createdAt + FILE_RETENTION_MS >= now) continue;
      await this.deleteStoredFile(output.storedPath);
      this.outputs.delete(jobToken);
    }

    for (const [shareToken, share] of this.shares.entries()) {
      if (share.expiresAt < now) {
        this.shares.delete(shareToken);
      }
    }
  }

  protected buildOutputRecord(params: {
    jobToken: string;
    fileName: string;
    mimeType: string;
    storedPath: string;
    size: number;
    metadata?: Record<string, unknown>;
  }) {
    const output: OutputRecord = {
      jobToken: params.jobToken,
      fileName: params.fileName,
      storedPath: params.storedPath,
      mimeType: params.mimeType,
      size: params.size,
      createdAt: Date.now(),
      downloadExpiresAt: Date.now() + DOWNLOAD_TOKEN_TTL_MS,
      downloadConsumed: false,
      metadata: params.metadata,
    };

    this.outputs.set(params.jobToken, output);
    return output;
  }
}

class LocalStorageAdapter extends BaseStorageAdapter {
  async initializeStorage() {
    await fs.mkdir(uploadRoot, { recursive: true });
    await fs.mkdir(chunkRoot, { recursive: true });
    await fs.mkdir(outputRoot, { recursive: true });
  }

  async saveDirectUpload(file: Express.Multer.File) {
    const uploadId = randomUUID();
    const extension = path.extname(file.originalname) || '.bin';
    const storedPath = path.join(uploadRoot, `${uploadId}${extension}`);
    await fs.writeFile(storedPath, file.buffer);

    const record: UploadRecord = {
      uploadId,
      originalName: file.originalname,
      storedPath,
      mimeType: file.mimetype || 'application/octet-stream',
      size: file.size,
      createdAt: Date.now(),
    };

    this.uploads.set(uploadId, record);
    return record;
  }

  async saveUploadChunk(params: {
    file: Express.Multer.File;
    uploadId?: string;
    chunkIndex: number;
    totalChunks: number;
    originalName: string;
    mimeType?: string;
  }) {
    const uploadId = params.uploadId || randomUUID();
    const uploadChunkDir = path.join(chunkRoot, uploadId);
    await fs.mkdir(uploadChunkDir, { recursive: true });

    const chunkPath = path.join(uploadChunkDir, `${params.chunkIndex}.part`);
    await fs.writeFile(chunkPath, params.file.buffer);

    const chunkFiles = await fs.readdir(uploadChunkDir);
    if (chunkFiles.length < params.totalChunks) {
      return { uploadId, completed: false };
    }

    const extension = path.extname(params.originalName) || '.bin';
    const storedPath = path.join(uploadRoot, `${uploadId}${extension}`);
    const orderedChunks = Array.from({ length: params.totalChunks }, (_, index) =>
      path.join(uploadChunkDir, `${index}.part`)
    );
    const buffers = await Promise.all(orderedChunks.map((filePath) => fs.readFile(filePath)));
    await fs.writeFile(storedPath, Buffer.concat(buffers));
    await fs.rm(uploadChunkDir, { recursive: true, force: true });

    const stat = await fs.stat(storedPath);
    const record: UploadRecord = {
      uploadId,
      originalName: params.originalName,
      storedPath,
      mimeType: params.mimeType || params.file.mimetype || 'application/octet-stream',
      size: stat.size,
      createdAt: Date.now(),
    };

    this.uploads.set(uploadId, record);
    return { uploadId, completed: true, record };
  }

  protected async writeOutput(params: {
    jobToken: string;
    fileName: string;
    mimeType: string;
    content: Buffer;
    metadata?: Record<string, unknown>;
  }) {
    const storedPath = path.join(outputRoot, `${params.jobToken}-${params.fileName}`);
    await fs.writeFile(storedPath, params.content);
    const stat = await fs.stat(storedPath);
    return this.buildOutputRecord({
      jobToken: params.jobToken,
      fileName: params.fileName,
      mimeType: params.mimeType,
      storedPath,
      size: stat.size,
      metadata: params.metadata,
    });
  }

  async createReadStreamFromStoredPath(storedPath: string) {
    const fsStream = await import('fs');
    return fsStream.createReadStream(storedPath);
  }

  protected async deleteStoredFile(storedPath: string) {
    await fs.rm(storedPath, { force: true });
  }
}

type AwsSdkModule = {
  S3Client: new (config: Record<string, unknown>) => {
    send: (command: unknown) => Promise<unknown>;
  };
  PutObjectCommand: new (input: Record<string, unknown>) => unknown;
  GetObjectCommand: new (input: Record<string, unknown>) => unknown;
  DeleteObjectCommand: new (input: Record<string, unknown>) => unknown;
};

function loadAwsSdk(): AwsSdkModule {
  try {
    return require('@aws-sdk/client-s3') as AwsSdkModule;
  } catch {
    throw new Error(
      'STORAGE_BACKEND=r2 requires @aws-sdk/client-s3. Install it with: npm install @aws-sdk/client-s3'
    );
  }
}

class R2StorageAdapter extends BaseStorageAdapter {
  private readonly assemblyRoot = path.join(chunkRoot, 'r2');
  private readonly aws = loadAwsSdk();
  private client: InstanceType<AwsSdkModule['S3Client']> | null = null;

  async initializeStorage() {
    if (!R2_ENDPOINT || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET) {
      throw new Error(
        'STORAGE_BACKEND=r2 requires R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET.'
      );
    }

    this.client = new this.aws.S3Client({
      region: R2_REGION,
      endpoint: R2_ENDPOINT,
      forcePathStyle: true,
      credentials: {
        accessKeyId: R2_ACCESS_KEY_ID,
        secretAccessKey: R2_SECRET_ACCESS_KEY,
      },
    });

    await fs.mkdir(this.assemblyRoot, { recursive: true });
  }

  private getClient() {
    if (!this.client) {
      throw new Error('R2 storage is not initialized.');
    }
    return this.client;
  }

  private buildUploadKey(uploadId: string, originalName: string) {
    return `${uploadId}/input/${sanitizeName(originalName)}`;
  }

  private buildOutputKey(jobToken: string, fileName: string) {
    return `${jobToken}/output/${sanitizeName(fileName)}`;
  }

  async saveDirectUpload(file: Express.Multer.File) {
    const uploadId = randomUUID();
    const key = this.buildUploadKey(uploadId, file.originalname);
    await this.putObject(key, file.buffer, file.mimetype);

    const record: UploadRecord = {
      uploadId,
      originalName: file.originalname,
      storedPath: key,
      mimeType: file.mimetype || 'application/octet-stream',
      size: file.size,
      createdAt: Date.now(),
    };
    this.uploads.set(uploadId, record);
    return record;
  }

  async saveUploadChunk(params: {
    file: Express.Multer.File;
    uploadId?: string;
    chunkIndex: number;
    totalChunks: number;
    originalName: string;
    mimeType?: string;
  }) {
    const uploadId = params.uploadId || randomUUID();
    const uploadChunkDir = path.join(this.assemblyRoot, uploadId);
    await fs.mkdir(uploadChunkDir, { recursive: true });

    const chunkPath = path.join(uploadChunkDir, `${params.chunkIndex}.part`);
    await fs.writeFile(chunkPath, params.file.buffer);

    const chunkFiles = await fs.readdir(uploadChunkDir);
    if (chunkFiles.length < params.totalChunks) {
      return { uploadId, completed: false };
    }

    const orderedChunks = Array.from({ length: params.totalChunks }, (_, index) =>
      path.join(uploadChunkDir, `${index}.part`)
    );
    const buffers = await Promise.all(orderedChunks.map((filePath) => fs.readFile(filePath)));
    const merged = Buffer.concat(buffers);
    const key = this.buildUploadKey(uploadId, params.originalName);
    await this.putObject(key, merged, params.mimeType || params.file.mimetype);
    await fs.rm(uploadChunkDir, { recursive: true, force: true });

    const record: UploadRecord = {
      uploadId,
      originalName: params.originalName,
      storedPath: key,
      mimeType: params.mimeType || params.file.mimetype || 'application/octet-stream',
      size: merged.length,
      createdAt: Date.now(),
    };

    this.uploads.set(uploadId, record);
    return { uploadId, completed: true, record };
  }

  protected async writeOutput(params: {
    jobToken: string;
    fileName: string;
    mimeType: string;
    content: Buffer;
    metadata?: Record<string, unknown>;
  }) {
    const key = this.buildOutputKey(params.jobToken, params.fileName);
    await this.putObject(key, params.content, params.mimeType);
    return this.buildOutputRecord({
      jobToken: params.jobToken,
      fileName: params.fileName,
      mimeType: params.mimeType,
      storedPath: key,
      size: params.content.length,
      metadata: params.metadata,
    });
  }

  async createReadStreamFromStoredPath(storedPath: string) {
    const payload = (await this.getClient().send(
      new this.aws.GetObjectCommand({ Bucket: R2_BUCKET, Key: storedPath })
    )) as { Body?: unknown };

    if (!payload.Body) {
      throw new Error('R2 object body is empty.');
    }

    if (isReadable(payload.Body)) {
      return payload.Body;
    }

    if (hasTransformToByteArray(payload.Body)) {
      const bytes = await payload.Body.transformToByteArray();
      return Readable.from(Buffer.from(bytes));
    }

    throw new Error('Unsupported R2 stream body type.');
  }

  protected async deleteStoredFile(storedPath: string) {
    await this.getClient().send(new this.aws.DeleteObjectCommand({ Bucket: R2_BUCKET, Key: storedPath }));
  }

  private async putObject(key: string, body: Buffer, contentType?: string) {
    await this.getClient().send(
      new this.aws.PutObjectCommand({
        Bucket: R2_BUCKET,
        Key: key,
        Body: body,
        ContentType: contentType || 'application/octet-stream',
      })
    );
  }
}

function isReadable(value: unknown): value is NodeJS.ReadableStream {
  return typeof value === 'object' && value !== null && typeof (value as NodeJS.ReadableStream).pipe === 'function';
}

type TransformBody = {
  transformToByteArray: () => Promise<Uint8Array>;
};

function hasTransformToByteArray(value: unknown): value is TransformBody {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as TransformBody).transformToByteArray === 'function'
  );
}

function sanitizeName(name: string) {
  const normalized = name.replace(/[^a-zA-Z0-9._-]/g, '-').trim();
  return normalized || 'file.bin';
}

const storageAdapter: StorageAdapter =
  STORAGE_BACKEND === 'r2' ? new R2StorageAdapter() : new LocalStorageAdapter();

export async function initializeStorage() {
  await storageAdapter.initializeStorage();
}

export async function saveDirectUpload(file: Express.Multer.File) {
  return storageAdapter.saveDirectUpload(file);
}

export async function saveUploadChunk(params: {
  file: Express.Multer.File;
  uploadId?: string;
  chunkIndex: number;
  totalChunks: number;
  originalName: string;
  mimeType?: string;
}) {
  return storageAdapter.saveUploadChunk(params);
}

export function getUpload(uploadId: string) {
  return storageAdapter.getUpload(uploadId);
}

export function resolveUploadIds(value: string | string[]) {
  const ids = Array.isArray(value) ? value : value.split(',');
  return ids.map((id) => id.trim()).filter(Boolean);
}

export async function createOutputRecord(params: {
  jobToken: string;
  fileName: string;
  mimeType: string;
  content: Buffer | string;
  metadata?: Record<string, unknown>;
}) {
  return storageAdapter.createOutputRecord(params);
}

export async function registerOutputFile(params: {
  jobToken: string;
  fileName: string;
  mimeType: string;
  sourcePath: string;
  metadata?: Record<string, unknown>;
}) {
  return storageAdapter.registerOutputFile(params);
}

export function getOutput(jobToken: string) {
  return storageAdapter.getOutput(jobToken);
}

export function consumeDownload(jobToken: string) {
  return storageAdapter.consumeDownload(jobToken);
}

export function createShareRecord(jobToken: string) {
  return storageAdapter.createShareRecord(jobToken);
}

export function getShareRecord(shareToken: string) {
  return storageAdapter.getShareRecord(shareToken);
}

export async function createReadStreamFromStoredPath(storedPath: string) {
  return storageAdapter.createReadStreamFromStoredPath(storedPath);
}

export async function cleanupExpiredArtifacts() {
  await storageAdapter.cleanupExpiredArtifacts();
}

export function startCleanupScheduler() {
  return setInterval(() => {
    void cleanupExpiredArtifacts();
  }, CLEANUP_INTERVAL_MS);
}
