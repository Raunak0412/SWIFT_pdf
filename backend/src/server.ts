import compression from 'compression';
import cors from 'cors';
import express from 'express';
import { createServer } from 'http';
import path from 'path';
import { Server } from 'socket.io';
import { v4 as uuidv4 } from 'uuid';
import { QUEUE_BACKEND, STORAGE_BACKEND } from './config';
import uploadRouter from './routes/upload';
import { pdfQueue, setJobEventHandler } from './services/queue';
import {
  consumeDownload,
  createReadStreamFromStoredPath,
  createShareRecord,
  getOutput,
  getShareRecord,
  initializeStorage,
  resolveUploadIds,
  startCleanupScheduler,
  getUpload,
} from './services/storage';
import type { ToolId } from './types';

const app = express();
const httpServer = createServer(app);

export const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

app.use(compression());
app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.use('/api/upload', uploadRouter);

setJobEventHandler((event) => {
  io.to(event.jobToken).emit('job:update', event);
});

app.post('/api/jobs/:tool', async (req, res) => {
  const tool = req.params.tool as ToolId;
  const rawUploadIds = req.body.jobId;
  const files = Array.isArray(req.body.files) ? req.body.files : [];
  const options = typeof req.body.options === 'object' && req.body.options !== null ? req.body.options : {};

  if (!rawUploadIds) {
    return res.status(400).json({ error: 'jobId is required' });
  }

  const uploadIds = resolveUploadIds(rawUploadIds);
  if (uploadIds.length === 0) {
    return res.status(400).json({ error: 'At least one uploadId is required' });
  }

  for (const uploadId of uploadIds) {
    if (!getUpload(uploadId)) {
      return res.status(404).json({ error: `Upload not found: ${uploadId}` });
    }
  }

  const jobToken = uuidv4();
  const job = await pdfQueue.add(
    tool,
    {
      tool,
      uploadIds,
      jobToken,
      files,
      options,
    },
    { jobId: jobToken }
  );

  return res.json({ success: true, jobToken, queueId: job.id });
});

app.get('/api/jobs/:jobToken/status', async (req, res) => {
  const job = await pdfQueue.getJob(req.params.jobToken);
  if (!job) {
    return res.status(404).json({ error: 'Job not found' });
  }

  return res.json({
    state: await job.getState(),
    progress: job.progress,
    returnvalue: job.returnvalue,
    error: job.error,
  });
});

app.get('/api/download/:jobToken', async (req, res) => {
  const output = consumeDownload(req.params.jobToken);
  if (!output) {
    return res.status(404).json({ error: 'Download not found or token expired' });
  }

  res.setHeader('Content-Type', output.mimeType);
  res.setHeader('Content-Disposition', `attachment; filename="${output.fileName}"`);
  const stream = await createReadStreamFromStoredPath(output.storedPath);
  stream.pipe(res);
});

app.post('/api/share/link', (req, res) => {
  const jobToken = String(req.body.jobToken || '');
  if (!jobToken) {
    return res.status(400).json({ error: 'jobToken is required' });
  }

  const output = getOutput(jobToken);
  if (!output) {
    return res.status(404).json({ error: 'Completed job output not found' });
  }

  const share = createShareRecord(jobToken);
  if (!share) {
    return res.status(500).json({ error: 'Failed to create share link' });
  }

  const shareUrl = `${req.protocol}://${req.get('host')}/api/share/${share.shareToken}`;
  return res.json({
    success: true,
    url: shareUrl,
    qrCodeData: `QR:${shareUrl}`,
    expiresAt: share.expiresAt,
  });
});

app.get('/api/share/:shareToken', async (req, res) => {
  const share = getShareRecord(req.params.shareToken);
  if (!share) {
    return res.status(404).json({ error: 'Share link expired or invalid' });
  }

  res.setHeader('Content-Type', share.mimeType);
  res.setHeader('Content-Disposition', `attachment; filename="${share.fileName}"`);
  const stream = await createReadStreamFromStoredPath(share.outputPath);
  stream.pipe(res);
});

io.on('connection', (socket) => {
  socket.on('subscribe', (jobToken: string) => {
    socket.join(jobToken);
  });
});

const PORT = Number(process.env.PORT || 3000);

httpServer.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') {
    console.error(
      `[Server] Port ${PORT} is already in use. Another backend instance is likely running.\n` +
        `Close the old process or start this server with a different PORT (for example: PORT=3001).`
    );
    process.exit(1);
  }

  console.error('[Server] Failed to start:', error.message);
  process.exit(1);
});

async function start() {
  await initializeStorage();
  startCleanupScheduler();

  httpServer.listen(PORT, () => {
    console.log(`[Server] SwiftPDF API running on port ${PORT}`);
    console.log(`[Server] Local temp storage: ${path.resolve(__dirname, '../tmp')}`);
    console.log(`[Server] Queue backend: ${QUEUE_BACKEND}`);
    console.log(`[Server] Storage backend: ${STORAGE_BACKEND}`);
  });
}

void start();
