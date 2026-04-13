import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { v4 as uuidv4 } from 'uuid';
import uploadRouter from './routes/upload';
import { pdfQueue } from './services/queue';

const app = express();
const httpServer = createServer(app);

// Setup Socket.IO for real-time progress tracking
export const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

app.use(cors());
app.use(express.json());

// Main upload route for file chunks
app.use('/api/upload', uploadRouter);

// Queue an operation job
app.post('/api/jobs/:tool', async (req, res) => {
  const { tool } = req.params;
  const { jobId, files, options } = req.body;
  
  if (!jobId) {
    return res.status(400).json({ error: 'jobId is required' });
  }

  const jobToken = uuidv4();
  
  console.log(`[API] Queueing task [${tool}] for job [${jobId}] -> Token: ${jobToken}`);

  // Add the job to BullMQ
  const job = await pdfQueue.add(tool, {
    tool,
    jobId,
    jobToken,
    files,
    options
  }, {
    jobId: jobToken // Unique job token
  });

  res.json({ success: true, jobToken, queueId: job.id });
});

// Check job status (Polling fallback)
app.get('/api/jobs/:jobToken/status', async (req, res) => {
  const { jobToken } = req.params;
  const job = await pdfQueue.getJob(jobToken);

  if (!job) {
    return res.status(404).json({ error: 'Job not found' });
  }

  const state = await job.getState();
  const progress = job.progress;

  return res.json({ state, progress, returnvalue: job.returnvalue });
});

// Download the processed file mock
app.get('/api/download/:jobToken', (req, res) => {
  const fileContent = Buffer.from('%PDF-1.4\n%Mock SwiftPDF Processed File\n1 0 obj <</Type/Catalog/Pages 2 0 R>> endobj\n');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="swiftpdf_output.pdf"`);
  res.send(fileContent);
});

io.on('connection', (socket) => {
  console.log('[Socket] Client connected:', socket.id);
  
  // Clients will join a room based on their jobToken to receive dedicated updates
  socket.on('subscribe', (jobToken) => {
    socket.join(jobToken);
    console.log(`[Socket] Client ${socket.id} subscribed to ${jobToken}`);
  });

  socket.on('disconnect', () => {
    console.log('[Socket] Client disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 3000;
httpServer.listen(PORT, () => {
  console.log(`[Server] SwiftPDF API running on port ${PORT}`);
});
