import { useRef, useState } from 'react';
import { UploadCloud, FileVideo, Image as ImageIcon } from 'lucide-react';
import { motion } from 'framer-motion';

interface StepUploadProps {
  onUpload: (files: File[]) => void;
}

export default function StepUpload({ onUpload }: StepUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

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
      onUpload(Array.from(e.dataTransfer.files));
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files.length > 0) {
      onUpload(Array.from(e.target.files));
    }
  };

  return (
    <div className="flex flex-col flex-1 pb-4">
      <div 
        className={`flex-1 glass-card border-dashed border-2 flex flex-col items-center justify-center p-8 transition-all ${
          isDragging ? 'border-primary bg-primary/10 scale-[1.02]' : 'border-[rgba(255,255,255,0.2)] hover:border-primary/50'
        }`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
      >
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          multiple
          onChange={handleChange}
        />
        
        <motion.div 
          className="w-20 h-20 rounded-full bg-primary/20 flex flex-col items-center justify-center mb-6"
          animate={isDragging ? { scale: 1.1, y: -10 } : { scale: 1, y: 0 }}
        >
          <UploadCloud className="w-10 h-10 text-primary" />
        </motion.div>
        
        <h3 className="text-2xl font-display font-semibold mb-3 text-center">
          Select PDF or Images
        </h3>
        <p className="text-textSecondary text-center mb-8 max-w-sm">
          Drag and drop your files here, or tap to quickly pick from your gallery or storage.
        </p>

        <div className="flex gap-4 w-full max-w-xs">
          <button className="flex-1 py-3 px-4 bg-primary/20 text-primary hover:bg-primary/30 rounded-xl flex justify-center items-center gap-2 transition-colors font-medium">
             <ImageIcon className="w-5 h-5" /> Images
          </button>
          <button className="flex-1 py-3 px-4 bg-secondary/20 text-secondary hover:bg-secondary/30 rounded-xl flex justify-center items-center gap-2 transition-colors font-medium">
             <FileVideo className="w-5 h-5" /> Files
          </button>
        </div>
      </div>
    </div>
  );
}
