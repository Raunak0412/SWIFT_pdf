import { Router } from 'express';
import multer from 'multer';
import { CHUNK_SIZE_BYTES, MAX_FILE_SIZE_BYTES } from '../config';
import { saveDirectUpload, saveUploadChunk } from '../services/storage';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
});

router.post('/', upload.single('file'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  const chunkIndex = req.body.chunkIndex;
  const totalChunks = req.body.totalChunks;
  const uploadId = req.body.uploadId;
  const originalName = req.body.originalName || req.file.originalname;

  if (chunkIndex !== undefined && totalChunks !== undefined) {
    const result = await saveUploadChunk({
      file: req.file,
      uploadId,
      chunkIndex: Number(chunkIndex),
      totalChunks: Number(totalChunks),
      originalName,
      mimeType: req.file.mimetype,
    });

    return res.json({
      success: true,
      uploadId: result.uploadId,
      chunkSize: CHUNK_SIZE_BYTES,
      completed: result.completed,
      filename: originalName,
    });
  }

  const record = await saveDirectUpload(req.file);
  return res.json({
    success: true,
    uploadId: record.uploadId,
    filename: record.originalName,
    size: record.size,
  });
});

export default router;
