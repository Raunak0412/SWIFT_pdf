import { Router } from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';

const router = Router();

// For chunked uploads or direct uploads, we'll store in memory for now
// In production, we'll stream this to R2 or a temporary disk store
const storage = multer.memoryStorage();
const upload = multer({ 
  storage,
  limits: { fileSize: 50 * 1024 * 1024 } // 50MB max file size
});

router.post('/', upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  // Generate a unique ID simulating R2 upload/temp file reference
  const jobId = uuidv4();
  
  // Here we would typically save the file into Cloudflare R2 bucket
  // `Storage.put(jobId, req.file.buffer)`
  
  console.log(`[Upload] File received: ${req.file.originalname} (${req.file.size} bytes) -> JobID: ${jobId}`);

  return res.json({
    success: true,
    jobId,
    filename: req.file.originalname,
  });
});

export default router;
