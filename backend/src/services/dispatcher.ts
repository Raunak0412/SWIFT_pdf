import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { getUpload, registerOutputFile } from './storage';
import { runPythonWorker } from './workerRunner';
import type { JobPayload, OutputRecord, UploadRecord } from '../types';

const pdfMime = 'application/pdf';
const zipMime = 'application/zip';
const txtMime = 'text/plain; charset=utf-8';
const imageToPdfExtensions = new Set(['.jpg', '.jpeg', '.png', '.heic', '.webp']);
const pdfExtensions = new Set(['.pdf']);
const scanInputExtensions = new Set([...pdfExtensions, ...imageToPdfExtensions]);

function sanitizeOutputName(value: unknown) {
  const raw = String(value || 'swiftpdf-output');
  const clean = raw.replace(/[<>:"/\\|?*]/g, '-').trim();
  return clean || 'swiftpdf-output';
}

function getOutputName(payload: JobPayload, extension: string) {
  return `${sanitizeOutputName(payload.options.outputName)}.${extension}`;
}

function getRequiredUploads(payload: JobPayload, expectedCount?: number) {
  const uploads = payload.uploadIds
    .map((uploadId) => getUpload(uploadId))
    .filter((record): record is UploadRecord => Boolean(record));

  if (uploads.length !== payload.uploadIds.length) {
    throw new Error('One or more uploaded files could not be found.');
  }

  if (typeof expectedCount === 'number' && uploads.length !== expectedCount) {
    throw new Error(`This tool requires exactly ${expectedCount} uploaded file(s).`);
  }

  return uploads;
}

function ensureExtensions(uploads: UploadRecord[], allowed: Set<string>, tool: string) {
  for (const upload of uploads) {
    const extension = path.extname(upload.originalName).toLowerCase();
    if (!allowed.has(extension)) {
      throw new Error(`Unsupported file for ${tool}: ${upload.originalName}`);
    }
  }
}

async function dispatchWithPythonScript(params: {
  payload: JobPayload;
  scriptName: string;
  outputExtension: string;
  mimeType: string;
  args: string[];
  onProgress?: (progress: number) => void;
}) {
  const tempOutputPath = path.join(
    os.tmpdir(),
    `${params.payload.jobToken}-${params.scriptName}-${Date.now()}.${params.outputExtension}`
  );
  const outputName = getOutputName(params.payload, params.outputExtension);
  const result = await runPythonWorker(
    params.scriptName,
    [tempOutputPath, ...params.args],
    params.onProgress
  );

  if (!result.outputPath) {
    throw new Error(`${params.scriptName} did not return an output path.`);
  }

  try {
    return await registerOutputFile({
      jobToken: params.payload.jobToken,
      fileName: outputName,
      mimeType: params.mimeType,
      sourcePath: result.outputPath,
      metadata: {
        ...(result.metadata || {}),
        warnings: result.warnings || [],
      },
    });
  } finally {
    await fs.rm(result.outputPath, { force: true });
  }
}

async function dispatchImageToPdf(
  payload: JobPayload,
  onProgress?: (progress: number) => void
): Promise<OutputRecord> {
  const uploads = getRequiredUploads(payload);
  ensureExtensions(uploads, imageToPdfExtensions, 'image-to-pdf');

  const pageSize = String(payload.options.pageSize || 'A4');
  if (!['A4', 'Letter', 'Fit'].includes(pageSize)) {
    throw new Error(`Unsupported page size: ${pageSize}`);
  }

  return dispatchWithPythonScript({
    payload,
    scriptName: 'image_to_pdf.py',
    outputExtension: 'pdf',
    mimeType: pdfMime,
    args: [pageSize, ...uploads.map((upload) => upload.storedPath)],
    onProgress,
  });
}

async function dispatchScanToPdf(
  payload: JobPayload,
  onProgress?: (progress: number) => void
): Promise<OutputRecord> {
  const uploads = getRequiredUploads(payload);
  if (uploads.length === 0) {
    throw new Error('Scan requires at least one file.');
  }
  ensureExtensions(uploads, scanInputExtensions, 'scan');

  const pageSize = String(payload.options.pageSize || 'A4');
  if (!['A4', 'Letter', 'Fit'].includes(pageSize)) {
    throw new Error(`Unsupported page size: ${pageSize}`);
  }

  return dispatchWithPythonScript({
    payload,
    scriptName: 'scan_to_pdf.py',
    outputExtension: 'pdf',
    mimeType: pdfMime,
    args: [pageSize, ...uploads.map((upload) => upload.storedPath)],
    onProgress,
  });
}

async function dispatchMergePdf(
  payload: JobPayload,
  onProgress?: (progress: number) => void
): Promise<OutputRecord> {
  const uploads = getRequiredUploads(payload);
  if (uploads.length < 2) {
    throw new Error('Merge requires at least two PDF files.');
  }
  ensureExtensions(uploads, pdfExtensions, 'merge');

  return dispatchWithPythonScript({
    payload,
    scriptName: 'merge_pdf.py',
    outputExtension: 'pdf',
    mimeType: pdfMime,
    args: uploads.map((upload) => upload.storedPath),
    onProgress,
  });
}

async function dispatchSplitPdf(
  payload: JobPayload,
  onProgress?: (progress: number) => void
): Promise<OutputRecord> {
  const uploads = getRequiredUploads(payload, 1);
  ensureExtensions(uploads, pdfExtensions, 'split');

  const splitMode = String(payload.options.splitMode || 'range');
  const splitRange = String(payload.options.splitRange || '1-1');
  const splitEvery = Number(payload.options.splitEvery || 2);

  return dispatchWithPythonScript({
    payload,
    scriptName: 'split_pdf.py',
    outputExtension: 'zip',
    mimeType: zipMime,
    args: [splitMode, splitRange, String(splitEvery), uploads[0].storedPath],
    onProgress,
  });
}

async function dispatchCompressPdf(
  payload: JobPayload,
  onProgress?: (progress: number) => void
): Promise<OutputRecord> {
  const uploads = getRequiredUploads(payload);
  if (uploads.length === 0) {
    throw new Error('Compress requires at least one PDF file.');
  }
  ensureExtensions(uploads, pdfExtensions, 'compress');

  const preset = String(payload.options.compressionPreset || 'balanced');
  if (!['high-quality', 'balanced', 'whatsapp'].includes(preset)) {
    throw new Error(`Unsupported compression preset: ${preset}`);
  }

  return dispatchWithPythonScript({
    payload,
    scriptName: 'compress_pdf.py',
    outputExtension: 'pdf',
    mimeType: pdfMime,
    args: [preset, ...uploads.map((upload) => upload.storedPath)],
    onProgress,
  });
}

async function dispatchRotatePdf(
  payload: JobPayload,
  onProgress?: (progress: number) => void
): Promise<OutputRecord> {
  const uploads = getRequiredUploads(payload);
  if (uploads.length === 0) {
    throw new Error('Rotate requires at least one PDF file.');
  }
  ensureExtensions(uploads, pdfExtensions, 'rotate');

  const rotation = Number(payload.options.rotation || 90);
  if (![90, 180, 270].includes(rotation)) {
    throw new Error(`Unsupported rotation value: ${rotation}`);
  }

  return dispatchWithPythonScript({
    payload,
    scriptName: 'rotate_pdf.py',
    outputExtension: 'pdf',
    mimeType: pdfMime,
    args: [String(rotation), ...uploads.map((upload) => upload.storedPath)],
    onProgress,
  });
}

async function dispatchExtractText(
  payload: JobPayload,
  onProgress?: (progress: number) => void
): Promise<OutputRecord> {
  const uploads = getRequiredUploads(payload, 1);
  ensureExtensions(uploads, pdfExtensions, 'extract');

  return dispatchWithPythonScript({
    payload,
    scriptName: 'extract_text.py',
    outputExtension: 'txt',
    mimeType: txtMime,
    args: [uploads[0].storedPath],
    onProgress,
  });
}

async function dispatchDeletePages(
  payload: JobPayload,
  onProgress?: (progress: number) => void
): Promise<OutputRecord> {
  const uploads = getRequiredUploads(payload, 1);
  ensureExtensions(uploads, pdfExtensions, 'delete-pages');

  let deleteSpec = '';
  const deletePagesOption = payload.options.deletePages;
  if (Array.isArray(deletePagesOption)) {
    deleteSpec = deletePagesOption.map((item) => String(item).trim()).filter(Boolean).join(',');
  } else if (typeof deletePagesOption === 'string') {
    deleteSpec = deletePagesOption.trim();
  }

  return dispatchWithPythonScript({
    payload,
    scriptName: 'delete_pages.py',
    outputExtension: 'pdf',
    mimeType: pdfMime,
    args: [deleteSpec, uploads[0].storedPath],
    onProgress,
  });
}

async function dispatchProtectPdf(
  payload: JobPayload,
  onProgress?: (progress: number) => void
): Promise<OutputRecord> {
  const uploads = getRequiredUploads(payload, 1);
  ensureExtensions(uploads, pdfExtensions, 'protect');

  const protectWithPassword = Boolean(payload.options.protectWithPassword);
  const inputPassword = String(payload.options.password || '').trim();
  if (protectWithPassword && !inputPassword) {
    throw new Error('Protect PDF requires a password when protection is enabled.');
  }

  const password = inputPassword || 'swiftpdf';

  return dispatchWithPythonScript({
    payload,
    scriptName: 'protect_pdf.py',
    outputExtension: 'pdf',
    mimeType: pdfMime,
    args: [password, uploads[0].storedPath],
    onProgress,
  });
}

export async function dispatchJob(
  payload: JobPayload,
  onProgress?: (progress: number) => void
): Promise<OutputRecord> {
  if (payload.tool === 'image-to-pdf') {
    return dispatchImageToPdf(payload, onProgress);
  }
  if (payload.tool === 'scan') {
    return dispatchScanToPdf(payload, onProgress);
  }
  if (payload.tool === 'merge') {
    return dispatchMergePdf(payload, onProgress);
  }
  if (payload.tool === 'split') {
    return dispatchSplitPdf(payload, onProgress);
  }
  if (payload.tool === 'compress') {
    return dispatchCompressPdf(payload, onProgress);
  }
  if (payload.tool === 'rotate') {
    return dispatchRotatePdf(payload, onProgress);
  }
  if (payload.tool === 'extract') {
    return dispatchExtractText(payload, onProgress);
  }
  if (payload.tool === 'delete-pages') {
    return dispatchDeletePages(payload, onProgress);
  }
  if (payload.tool === 'protect') {
    return dispatchProtectPdf(payload, onProgress);
  }

  throw new Error(`Tool "${payload.tool}" is not implemented yet.`);
}
