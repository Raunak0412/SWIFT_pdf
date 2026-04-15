import { useRef, useState } from 'react';
import { UploadCloud, FolderOpen, Image as ImageIcon, Camera } from 'lucide-react';
import { motion } from 'framer-motion';

type UploadMode = 'append' | 'replace';

interface StepUploadProps {
  toolId?: string;
  onUpload: (files: File[], mode?: UploadMode) => void;
}

type PickerFileHandle = {
  getFile: () => Promise<File>;
};

type PickerWindow = Window & {
  showOpenFilePicker?: (options?: {
    multiple?: boolean;
    types?: Array<{
      description?: string;
      accept: Record<string, string[]>;
    }>;
  }) => Promise<PickerFileHandle[]>;
};

const pdfOnlyTools = new Set([
  'merge',
  'split',
  'compress',
  'rotate',
  'delete-pages',
  'protect',
  'pdf-to-image',
  'pdf-to-word',
  'pdf-to-excel',
]);

const cameraEnabledTools = new Set(['image-to-pdf', 'scan', 'extract']);
const imageEnabledTools = new Set(['image-to-pdf', 'scan', 'extract']);

function getAllowedExtensionsForTool(toolId?: string) {
  if (!toolId) {
    return new Set(['.pdf', '.png', '.jpg', '.jpeg', '.heic', '.webp', '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx', '.html', '.htm']);
  }
  if (pdfOnlyTools.has(toolId)) return new Set(['.pdf']);
  if (toolId === 'office-to-pdf') return new Set(['.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx']);
  if (toolId === 'image-to-pdf') return new Set(['.png', '.jpg', '.jpeg', '.heic', '.webp']);
  if (toolId === 'scan' || toolId === 'extract') return new Set(['.pdf', '.png', '.jpg', '.jpeg', '.heic', '.webp']);
  if (toolId === 'html-to-pdf') return new Set(['.html', '.htm']);
  return new Set(['.pdf', '.png', '.jpg', '.jpeg', '.heic', '.webp', '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx', '.html', '.htm']);
}

function getFileAcceptForTool(toolId?: string) {
  if (!toolId) {
    return '.pdf,.png,.jpg,.jpeg,.heic,.webp,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.html,.htm';
  }
  if (pdfOnlyTools.has(toolId)) return '.pdf';
  if (toolId === 'office-to-pdf') return '.doc,.docx,.ppt,.pptx,.xls,.xlsx';
  if (toolId === 'image-to-pdf') return '.png,.jpg,.jpeg,.heic,.webp';
  if (toolId === 'scan' || toolId === 'extract') return '.pdf,.png,.jpg,.jpeg,.heic,.webp';
  if (toolId === 'html-to-pdf') return '.html,.htm';
  return '.pdf,.png,.jpg,.jpeg,.heic,.webp,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.html,.htm';
}

function getPickerTypes(toolId?: string, imagesOnly = false) {
  if (imagesOnly) {
    return [
      {
        description: 'Images',
        accept: {
          'image/*': ['.jpg', '.jpeg', '.png', '.webp', '.heic'],
        },
      },
    ];
  }

  if (!toolId) {
    return [
      {
        description: 'Documents',
        accept: {
          'application/pdf': ['.pdf'],
          'image/*': ['.jpg', '.jpeg', '.png', '.webp', '.heic'],
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
          'application/msword': ['.doc'],
          'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx'],
          'application/vnd.ms-powerpoint': ['.ppt'],
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
          'application/vnd.ms-excel': ['.xls'],
          'text/html': ['.html', '.htm'],
        },
      },
    ];
  }

  if (pdfOnlyTools.has(toolId)) {
    return [
      {
        description: 'PDF files',
        accept: {
          'application/pdf': ['.pdf'],
        },
      },
    ];
  }

  if (toolId === 'office-to-pdf') {
    return [
      {
        description: 'Office files',
        accept: {
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
          'application/msword': ['.doc'],
          'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx'],
          'application/vnd.ms-powerpoint': ['.ppt'],
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
          'application/vnd.ms-excel': ['.xls'],
        },
      },
    ];
  }

  if (toolId === 'image-to-pdf') {
    return [
      {
        description: 'Images',
        accept: {
          'image/*': ['.jpg', '.jpeg', '.png', '.webp', '.heic'],
        },
      },
    ];
  }

  if (toolId === 'scan' || toolId === 'extract') {
    return [
      {
        description: 'Scan sources',
        accept: {
          'application/pdf': ['.pdf'],
          'image/*': ['.jpg', '.jpeg', '.png', '.webp', '.heic'],
        },
      },
    ];
  }

  if (toolId === 'html-to-pdf') {
    return [
      {
        description: 'HTML files',
        accept: {
          'text/html': ['.html', '.htm'],
        },
      },
    ];
  }

  return [
    {
      description: 'Documents',
      accept: {
        'application/pdf': ['.pdf'],
        'image/*': ['.jpg', '.jpeg', '.png', '.webp', '.heic'],
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
        'application/msword': ['.doc'],
        'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx'],
        'application/vnd.ms-powerpoint': ['.ppt'],
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
        'application/vnd.ms-excel': ['.xls'],
        'text/html': ['.html', '.htm'],
      },
    },
  ];
}

export default function StepUpload({ toolId, onUpload }: StepUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [filePermissionGranted, setFilePermissionGranted] = useState(false);
  const [cameraPermissionGranted, setCameraPermissionGranted] = useState(false);
  const [cameraMode, setCameraMode] = useState<UploadMode>('append');
  const [permissionMessage, setPermissionMessage] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const allowImages = toolId ? imageEnabledTools.has(toolId) : true;
  const allowCamera = toolId ? cameraEnabledTools.has(toolId) : true;
  const uploadButtonsCount = 1 + (allowImages ? 1 : 0) + (allowCamera ? 1 : 0);
  const fileAccept = getFileAcceptForTool(toolId);
  const allowedExtensions = getAllowedExtensionsForTool(toolId);
  const acceptedSummary = Array.from(allowedExtensions).map((ext) => ext.toUpperCase()).join(', ');

  const splitByAllowedToolFiles = (incomingFiles: File[]) => {
    const accepted: File[] = [];
    const rejected: File[] = [];

    for (const file of incomingFiles) {
      const dotIndex = file.name.lastIndexOf('.');
      const extension = dotIndex >= 0 ? file.name.slice(dotIndex).toLowerCase() : '';
      if (allowedExtensions.has(extension)) {
        accepted.push(file);
      } else {
        rejected.push(file);
      }
    }

    return { accepted, rejected };
  };

  const submitFilesForTool = (incomingFiles: File[], mode: UploadMode) => {
    const { accepted, rejected } = splitByAllowedToolFiles(incomingFiles);

    if (accepted.length > 0) {
      onUpload(accepted, mode);
      setFilePermissionGranted(true);
    }

    if (rejected.length > 0) {
      const rejectedPreview = rejected
        .slice(0, 2)
        .map((file) => file.name)
        .join(', ');
      setPermissionMessage(
        `Ignored ${rejected.length} unsupported file(s): ${rejectedPreview}${rejected.length > 2 ? ', ...' : ''}. Accepted: ${acceptedSummary}`
      );
    } else if (accepted.length > 0) {
      setPermissionMessage('Files selected.');
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setIsDragging(true);
    } else if (e.type === 'dragleave') {
      setIsDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      submitFilesForTool(Array.from(e.dataTransfer.files), 'append');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files.length > 0) {
      submitFilesForTool(Array.from(e.target.files), 'append');
      e.target.value = '';
    }
  };

  const handleCameraChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files.length > 0) {
      submitFilesForTool(Array.from(e.target.files), cameraMode);
      e.target.value = '';
      setCameraPermissionGranted(true);
      setPermissionMessage(
        cameraMode === 'replace'
          ? 'Captured image saved (replace mode).'
          : 'Captured image added (add more mode).'
      );
    }
  };

  const openFilePickerWithPermission = async (imagesOnly = false) => {
    const pickerWindow = window as PickerWindow;
    if (!pickerWindow.showOpenFilePicker) {
      return false;
    }

    try {
      const handles = await pickerWindow.showOpenFilePicker({
        multiple: true,
        types: getPickerTypes(toolId, imagesOnly),
      });

      const files = await Promise.all(handles.map((handle) => handle.getFile()));
      if (files.length > 0) {
        submitFilesForTool(files, 'append');
      }

      return true;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return true;
      }

      setPermissionMessage('File access was blocked. Please allow file access and try again.');
      return true;
    }
  };

  const openFiles = async () => {
    setPermissionMessage(null);
    const usedPicker = await openFilePickerWithPermission(false);
    if (!usedPicker) {
      inputRef.current?.click();
    }
  };

  const openImages = async () => {
    setPermissionMessage(null);
    const usedPicker = await openFilePickerWithPermission(true);
    if (!usedPicker) {
      imageInputRef.current?.click();
    }
  };

  const openCamera = () => {
    setPermissionMessage(null);
    cameraInputRef.current?.click();
  };

  return (
    <div className="flex flex-1 flex-col pb-4">
      <div 
        className={`glass-card flex flex-1 flex-col items-center justify-center border-2 border-dashed p-8 transition-all ${
          isDragging ? 'scale-[1.01] border-primary bg-blue-50' : 'border-slate-300 hover:border-blue-300 hover:bg-slate-50'
        }`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        onClick={() => {
          void openFiles();
        }}
      >
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          multiple
          accept={fileAccept}
          onChange={handleFileChange}
        />
        <input
          ref={imageInputRef}
          type="file"
          className="hidden"
          multiple
          accept="image/*"
          onChange={handleFileChange}
        />
        <input
          ref={cameraInputRef}
          type="file"
          className="hidden"
          multiple={cameraMode === 'append'}
          accept="image/*"
          capture="environment"
          onChange={handleCameraChange}
        />
        
        <motion.div 
          className="mb-6 flex h-20 w-20 flex-col items-center justify-center rounded-full bg-blue-100"
          animate={isDragging ? { scale: 1.1, y: -10 } : { scale: 1, y: 0 }}
        >
          <UploadCloud className="w-10 h-10 text-primary" />
        </motion.div>
        
        <h3 className="mb-3 text-center font-display text-2xl font-semibold">
          Upload from phone or desktop
        </h3>
        <p className="mb-8 max-w-md text-center text-textSecondary">
          Drag files here or tap an action below. SwiftPDF supports tool-specific formats up to 50MB.
        </p>
        <p className="mb-4 max-w-md text-center text-xs font-semibold text-slate-600">
          Accepted for this tool: {acceptedSummary}
        </p>

        <div
          className={`grid w-full max-w-md gap-3 ${
            uploadButtonsCount === 1 ? 'grid-cols-1' : uploadButtonsCount === 2 ? 'grid-cols-2' : 'grid-cols-3'
          }`}
        >
          {allowImages && (
            <button
              onClick={(event) => {
                event.stopPropagation();
                void openImages();
              }}
              className="flex items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-3 font-semibold text-primary transition-colors hover:bg-blue-100"
            >
              <ImageIcon className="h-5 w-5" /> Images
            </button>
          )}
          <button
            onClick={(event) => {
              event.stopPropagation();
              void openFiles();
            }}
            className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-3 font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
             <FolderOpen className="h-5 w-5 text-secondary" /> Files
          </button>
          {allowCamera && (
            <button
              onClick={(event) => {
                event.stopPropagation();
                openCamera();
              }}
              className="flex items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-3 font-semibold text-action transition-colors hover:bg-amber-100"
            >
              <Camera className="h-5 w-5" /> Camera
            </button>
          )}
        </div>

        {allowCamera && (
          <div className="mt-3 inline-flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-semibold">
            <button
              onClick={(event) => {
                event.stopPropagation();
                setCameraMode('append');
              }}
              className={`rounded-lg px-3 py-1.5 transition ${
                cameraMode === 'append' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Add more
            </button>
            <button
              onClick={(event) => {
                event.stopPropagation();
                setCameraMode('replace');
              }}
              className={`rounded-lg px-3 py-1.5 transition ${
                cameraMode === 'replace' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Keep only this
            </button>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[11px] font-semibold">
          <span
            className={`rounded-full px-2 py-1 ${
              filePermissionGranted ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'
            }`}
          >
            Files: {filePermissionGranted ? 'Granted' : 'On request'}
          </span>
          <span
            className={`rounded-full px-2 py-1 ${
              cameraPermissionGranted ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'
            }`}
          >
            Camera: {cameraPermissionGranted ? 'Granted' : 'On request'}
          </span>
        </div>

        {permissionMessage && (
          <p className="mt-3 text-center text-xs font-medium text-textSecondary">{permissionMessage}</p>
        )}

        <div className="mt-6 rounded-xl border border-slate-200 bg-white/70 px-4 py-3 text-xs text-textSecondary">
          Tip: For fastest results on mobile data, keep files below 10MB before compression.
        </div>
      </div>
    </div>
  );
}
