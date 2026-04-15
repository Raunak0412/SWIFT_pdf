export type ToolId =
  | 'image-to-pdf'
  | 'pdf-to-image'
  | 'pdf-to-word'
  | 'office-to-pdf'
  | 'pdf-to-excel'
  | 'html-to-pdf'
  | 'merge'
  | 'split'
  | 'compress'
  | 'rotate'
  | 'scan'
  | 'extract'
  | 'delete-pages'
  | 'protect';

export type JobState = 'queued' | 'processing' | 'done' | 'failed';

export interface UploadRecord {
  uploadId: string;
  originalName: string;
  storedPath: string;
  mimeType: string;
  size: number;
  createdAt: number;
}

export interface OutputRecord {
  jobToken: string;
  fileName: string;
  storedPath: string;
  mimeType: string;
  size: number;
  createdAt: number;
  downloadExpiresAt: number;
  downloadConsumed: boolean;
  metadata?: Record<string, unknown>;
}

export interface JobPayload {
  tool: ToolId;
  uploadIds: string[];
  jobToken: string;
  files: string[];
  options: Record<string, unknown>;
}

export interface JobRecord {
  id: string;
  data: JobPayload;
  progress: number;
  state: JobState;
  returnvalue: OutputRecord | null;
  error?: string;
  getState: () => Promise<JobState>;
  updateProgress: (progress: number) => void;
}

export interface ShareRecord {
  shareToken: string;
  jobToken: string;
  outputPath: string;
  fileName: string;
  mimeType: string;
  expiresAt: number;
}
