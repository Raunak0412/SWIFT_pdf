import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronLeft } from 'lucide-react';
import StepUpload from '../components/tool/StepUpload';
import StepArrange from '../components/tool/StepArrange';
import StepDownload from '../components/tool/StepDownload';

export default function ToolView() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [files, setFiles] = useState<File[]>([]);

  // Titles based on tool ID
  const titleMap: Record<string, string> = {
    merge: 'Merge PDF',
    split: 'Split PDF',
    compress: 'Compress PDF',
    img2pdf: 'Image to PDF',
    delete: 'Delete Pages',
    rotate: 'Rotate Pages',
  };

  const toolName = titleMap[id || ''] || 'PDF Tool';

  const [jobToken, setJobToken] = useState<string | null>(null);

  const handleUpload = (newFiles: File[]) => {
    setFiles(prev => [...prev, ...newFiles]);
    setStep(2);
  };

  const handleProcess = async () => {
    try {
      // 1. Upload files
      const uploadPromises = files.map(async (file) => {
        const formData = new FormData();
        formData.append('file', file);
        const res = await fetch('/api/upload', {
          method: 'POST',
          body: formData
        });
        return res.json();
      });
      
      const uploadResults = await Promise.all(uploadPromises);
      const jobIds = uploadResults.map(r => r.jobId).filter(Boolean);

      // 2. Queue the job
      const res = await fetch(`/api/jobs/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobId: jobIds.join(','),
          files: files.map(f => f.name),
          options: {} 
        })
      });
      const data = await res.json();
      if (data.jobToken) {
        setJobToken(data.jobToken);
        setStep(3);
      }
    } catch (err) {
      console.error('Processing failed', err);
      alert('Failed to process files. Is the backend running?');
    }
  };

  return (
    <div className="flex flex-col min-h-[calc(100vh-80px)] md:min-h-screen pt-4 pb-20">
      {/* Top Bar Navigation */}
      <div className="flex items-center gap-4 mb-6 px-4">
        <button 
          onClick={() => step > 1 ? setStep(step - 1 as 1|2|3) : navigate(-1)}
          className="p-2 rounded-full glass-card hover:bg-[rgba(255,255,255,0.1)] transition-colors"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>
        <h2 className="text-2xl font-display font-semibold tracking-wide">
          {toolName}
        </h2>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 w-full max-w-4xl mx-auto px-4 relative flex flex-col">
        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="w-full flex-1 flex flex-col"
            >
              <StepUpload onUpload={handleUpload} />
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="w-full flex-1 flex flex-col"
            >
              <StepArrange 
                files={files} 
                onFilesChange={setFiles} 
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
              className="w-full flex-1 flex flex-col justify-center"
            >
              <StepDownload toolId={id || ''} jobToken={jobToken} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
