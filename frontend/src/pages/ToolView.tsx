import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft, Check, CircleAlert, CircleCheck, X } from 'lucide-react';
import StepUpload from '../components/tool/StepUpload';
import StepArrange from '../components/tool/StepArrange';
import StepDownload from '../components/tool/StepDownload';
import { getToolName } from '../data/tools';
import { createDefaultOptions, type ToolOptions } from '../data/toolOptions';
import { apiPath, getNetworkErrorMessage } from '../lib/api';

const CHUNK_SIZE_BYTES = 1024 * 1024;
const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.heic']);
const PDF_EXTENSIONS = new Set(['.pdf']);
const OFFICE_EXTENSIONS = new Set(['.docx', '.pptx', '.xlsx']);

type ToastTone = 'error' | 'success' | 'info';

type ToastState = {
  tone: ToastTone;
  title: string;
  description: string;
};

function getFileExtension(fileName: string) {
  const dot = fileName.lastIndexOf('.');
  if (dot === -1) return '';
  return fileName.slice(dot).toLowerCase();
}

function getAllowedExtensions(toolId?: string) {
  if (!toolId) return null;

  if (
    [
      'merge',
      'split',
      'compress',
      'rotate',
      'pdf-to-image',
      'pdf-to-word',
      'pdf-to-excel',
      'delete-pages',
      'protect',
    ].includes(toolId)
  ) {
    return PDF_EXTENSIONS;
  }

  if (toolId === 'image-to-pdf') {
    return IMAGE_EXTENSIONS;
  }

  if (toolId === 'office-to-pdf') {
    return OFFICE_EXTENSIONS;
  }

  if (toolId === 'extract' || toolId === 'scan') {
    return new Set([...IMAGE_EXTENSIONS, ...PDF_EXTENSIONS]);
  }

  if (toolId === 'html-to-pdf') {
    return null;
  }

  return null;
}

function findInvalidFiles(files: File[], toolId?: string) {
  const allowed = getAllowedExtensions(toolId);
  if (!allowed) return [];

  return files.filter((file) => !allowed.has(getFileExtension(file.name)));
}

function formatExtensions(extensions: Set<string>) {
  return Array.from(extensions)
    .map((ext) => ext.toUpperCase())
    .join(', ');
}

function describeExpectedInput(toolId?: string) {
  const allowed = getAllowedExtensions(toolId);
  if (!allowed) {
    return 'This tool accepts dynamic input options.';
  }

  const map: Record<string, string> = {
    'image-to-pdf': `Images only (${formatExtensions(IMAGE_EXTENSIONS)})`,
    'office-to-pdf': `Office files only (${formatExtensions(OFFICE_EXTENSIONS)})`,
  };

  if (toolId && map[toolId]) {
    return map[toolId];
  }

  if (allowed === PDF_EXTENSIONS) {
    return `PDF only (${formatExtensions(PDF_EXTENSIONS)})`;
  }

  return `Allowed: ${formatExtensions(allowed)}`;
}

function buildInvalidFileDetails(files: File[]) {
  return files
    .slice(0, 3)
    .map((file) => `${file.name} (${getFileExtension(file.name) || 'no extension'})`)
    .join(', ');
}

type ToolRouteState = {
  prefillFiles?: File[];
} | null;

type UploadMode = 'append' | 'replace';

function normalizeJobOptions(toolId: string | undefined, options: ToolOptions): Record<string, unknown> {
  const normalized: Record<string, unknown> = { ...options };

  if (toolId === 'pdf-to-image') {
    normalized.resolution = options.imageResolution;
    normalized.imageFormat = 'jpg';
  }

  if (toolId === 'html-to-pdf') {
    const input = options.htmlInput.trim();
    if (options.htmlSourceType === 'url') {
      normalized.url = input;
    } else {
      normalized.html = input;
    }
  }

  if (toolId === 'delete-pages') {
    normalized.deletePages = options.deletePages.trim();
  }

  if (toolId === 'extract') {
    normalized.ocrLanguage = options.ocrLanguage;
  }

  if (toolId === 'protect') {
    normalized.protectWithPassword = options.protectWithPassword;
    normalized.password = options.password;
  }

  return normalized;
}

export default function ToolView() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [files, setFiles] = useState<File[]>([]);
  const [options, setOptions] = useState<ToolOptions>(() => createDefaultOptions(id));
  const toolName = getToolName(id);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [jobToken, setJobToken] = useState<string | null>(null);
  const steps = [
    { id: 1 as const, name: 'Upload' },
    { id: 2 as const, name: 'Arrange' },
    { id: 3 as const, name: 'Download' },
  ];

  const showToast = (nextToast: ToastState) => {
    setToast(nextToast);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 5000);
  };

  const hideToast = () => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  };

  const showInvalidFileToast = (invalidFiles: File[]) => {
    showToast({
      tone: 'error',
      title: `${toolName} file type error`,
      description: `${describeExpectedInput(id)}. Invalid: ${buildInvalidFileDetails(invalidFiles)}${
        invalidFiles.length > 3 ? ` and ${invalidFiles.length - 3} more` : ''
      }.`,
    });
  };

  const resetToolFlow = () => {
    setFiles([]);
    setJobToken(null);
    setStep(1);
    setOptions(createDefaultOptions(id));
    showToast({
      tone: 'info',
      title: 'Ready for another file',
      description: `${toolName} has been reset. Upload a new file set to continue.`,
    });
  };

  const redirectImagesFromMerge = (candidateFiles: File[]) => {
    if (id !== 'merge') return false;

    const imageFiles = candidateFiles.filter((file) => IMAGE_EXTENSIONS.has(getFileExtension(file.name)));
    if (imageFiles.length !== candidateFiles.length || imageFiles.length === 0) return false;

    const shouldSwitch = window.confirm(
      'Merge PDF supports only PDF files. You selected images. Switch to Image to PDF with these files?'
    );

    if (!shouldSwitch) return true;

    showToast({
      tone: 'info',
      title: 'Switched tool',
      description: 'Moved to Image to PDF because Merge PDF only accepts PDF files.',
    });

    navigate('/tools/image-to-pdf', {
      state: { prefillFiles: imageFiles },
    });
    return true;
  };

  const handleUpload = (newFiles: File[], mode: UploadMode = 'append') => {
    const invalid = findInvalidFiles(newFiles, id);
    if (invalid.length > 0) {
      if (redirectImagesFromMerge(newFiles)) {
        return;
      }
      showInvalidFileToast(invalid);
      return;
    }

    if (mode === 'replace') {
      setFiles(newFiles);
    } else {
      setFiles((prev) => [...prev, ...newFiles]);
    }
    setStep(2);
  };

  const handleAddFiles = (newFiles: File[]) => {
    const invalid = findInvalidFiles(newFiles, id);
    if (invalid.length > 0) {
      if (redirectImagesFromMerge(newFiles)) {
        return;
      }
      showInvalidFileToast(invalid);
      return;
    }

    setFiles((prev) => [...prev, ...newFiles]);
  };

  useEffect(() => {
    setOptions(createDefaultOptions(id));
  }, [id]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const state = (location.state ?? null) as ToolRouteState;
    if (id !== 'image-to-pdf' || !state?.prefillFiles || state.prefillFiles.length === 0) {
      return;
    }

    setFiles(state.prefillFiles);
    setStep(2);
    navigate(location.pathname, { replace: true, state: null });
  }, [id, location.pathname, location.state, navigate]);

  const uploadFileInChunks = async (file: File) => {
    const totalChunks = Math.max(1, Math.ceil(file.size / CHUNK_SIZE_BYTES));
    let uploadId: string | undefined;

    for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex += 1) {
      const start = chunkIndex * CHUNK_SIZE_BYTES;
      const end = Math.min(start + CHUNK_SIZE_BYTES, file.size);
      const chunk = file.slice(start, end);
      const formData = new FormData();
      formData.append('file', chunk, file.name);
      formData.append('chunkIndex', String(chunkIndex));
      formData.append('totalChunks', String(totalChunks));
      formData.append('originalName', file.name);
      if (uploadId) {
        formData.append('uploadId', uploadId);
      }

      const res = await fetch(apiPath('/api/upload'), {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        throw new Error(`Upload failed for ${file.name}`);
      }

      const data = await res.json();
      uploadId = data.uploadId;
    }

    if (!uploadId) {
      throw new Error(`Upload did not return an uploadId for ${file.name}`);
    }

    return uploadId;
  };

  const handleProcess = async () => {
    try {
      if (files.length === 0) {
        showToast({
          tone: 'error',
          title: 'No files selected',
          description: 'Upload at least one valid file before processing.',
        });
        return;
      }

      const invalid = findInvalidFiles(files, id);
      if (invalid.length > 0) {
        if (redirectImagesFromMerge(files)) {
          return;
        }
        showInvalidFileToast(invalid);
        return;
      }

      const uploadIds = await Promise.all(files.map((file) => uploadFileInChunks(file)));
      const jobOptions = normalizeJobOptions(id, options);

      const res = await fetch(apiPath(`/api/jobs/${id}`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobId: uploadIds.join(','),
          files: files.map((file) => file.name),
          options: jobOptions,
        }),
      });

      if (!res.ok) {
        let message = `Job creation failed for tool ${id}`;
        try {
          const errorBody = await res.json();
          if (typeof errorBody?.error === 'string') {
            message = errorBody.error;
          }
        } catch {
          // Keep default message when no JSON body is available.
        }
        throw new Error(message);
      }

      const data = await res.json();
      if (data.jobToken) {
        setJobToken(data.jobToken);
        setStep(3);
        showToast({
          tone: 'success',
          title: 'Processing started',
          description: `${toolName} job queued successfully. Tracking progress now.`,
        });
      }
    } catch (err) {
      console.error('Processing failed', err);
      const message =
        err instanceof TypeError && err.message === 'Failed to fetch'
          ? getNetworkErrorMessage()
          : err instanceof Error
            ? err.message
            : getNetworkErrorMessage();
      showToast({
        tone: 'error',
        title: 'Processing failed',
        description: message,
      });
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-80px)] flex-col pb-20 pt-4 md:min-h-screen">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={`${toast.title}-${toast.description}`}
            initial={{ opacity: 0, y: -16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.98 }}
            className="fixed right-4 top-20 z-[70] w-[min(92vw,420px)]"
          >
            <div
              className={`rounded-2xl border p-4 shadow-soft backdrop-blur-md ${
                toast.tone === 'error'
                  ? 'border-rose-200 bg-rose-50/95'
                  : toast.tone === 'success'
                    ? 'border-emerald-200 bg-emerald-50/95'
                    : 'border-blue-200 bg-blue-50/95'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="pt-0.5">
                  {toast.tone === 'error' && <CircleAlert className="h-5 w-5 text-rose-600" />}
                  {toast.tone === 'success' && <CircleCheck className="h-5 w-5 text-emerald-600" />}
                  {toast.tone === 'info' && <CircleAlert className="h-5 w-5 text-blue-600" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-base font-semibold text-slate-900">{toast.title}</p>
                  <p className="mt-1 text-sm text-slate-700">{toast.description}</p>
                </div>
                <button
                  type="button"
                  onClick={hideToast}
                  className="rounded-md p-1 text-slate-500 transition-colors hover:bg-white/70 hover:text-slate-700"
                  aria-label="Dismiss notification"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mb-4 flex items-center gap-3 px-1 md:px-4">
        <button 
          onClick={() => step > 1 ? setStep(step - 1 as 1|2|3) : navigate(-1)}
          className="glass-card rounded-full p-2 transition-colors hover:bg-blue-50"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>
        <div className="space-y-0.5">
          <p className="text-xs font-semibold uppercase tracking-widest text-textSecondary">SwiftPDF Tool</p>
          <h2 className="font-display text-2xl font-semibold tracking-wide">
            {toolName}
          </h2>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-3 gap-2 px-1 md:px-4">
        {steps.map((item) => {
          const isComplete = step > item.id;
          const isCurrent = step === item.id;
          return (
            <div
              key={item.id}
              className={`rounded-xl border px-3 py-2 text-center text-xs font-semibold transition-colors ${
                isCurrent
                  ? 'border-blue-200 bg-blue-50 text-primary'
                  : isComplete
                    ? 'border-emerald-200 bg-emerald-50 text-success'
                    : 'border-slate-200 bg-white text-textSecondary'
              }`}
            >
              <span className="inline-flex items-center justify-center gap-1">
                {isComplete && <Check className="h-3.5 w-3.5" />}
                Step {item.id}: {item.name}
              </span>
            </div>
          );
        })}
      </div>

      <div className="mb-4 px-1 text-sm text-textSecondary md:px-4">
        {step === 1 && 'Select files from camera, gallery, or storage.'}
        {step === 2 && 'Reorder files and confirm processing options.'}
        {step === 3 && 'Track progress, then download or share instantly.'}
      </div>

      <div className="relative mx-auto flex w-full max-w-4xl flex-1 flex-col px-1 md:px-4">
        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="flex w-full flex-1 flex-col"
            >
              <StepUpload toolId={id} onUpload={handleUpload} />
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="flex w-full flex-1 flex-col"
            >
              <StepArrange 
                toolId={id}
                files={files} 
                onFilesChange={setFiles} 
                onAddFiles={handleAddFiles}
                options={options}
                onOptionsChange={setOptions}
                onNext={handleProcess} 
              />
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="flex w-full flex-1 flex-col justify-center"
            >
              <StepDownload toolId={id || ''} jobToken={jobToken} onProcessAnother={resetToolFlow} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
