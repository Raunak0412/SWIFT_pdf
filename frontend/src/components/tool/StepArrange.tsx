import { FileText, X, Settings } from 'lucide-react';
import { Reorder } from 'framer-motion';

interface StepArrangeProps {
  files: File[];
  onFilesChange: (files: File[]) => void;
  onNext: () => void;
}

export default function StepArrange({ files, onFilesChange, onNext }: StepArrangeProps) {
  
  const removeFile = (fileToRemove: File) => {
    onFilesChange(files.filter(f => f !== fileToRemove));
  };

  return (
    <div className="flex flex-col flex-1 pb-4">
      <div className="glass-card flex-1 p-4 md:p-6 flex flex-col items-center">
        
        {/* Helper Text */}
        <div className="w-full mb-6">
          <h3 className="font-display text-xl mb-1">Arrange & Settings</h3>
          <p className="text-sm text-textSecondary">Drag to reorder thumbnails. Tap to configure.</p>
        </div>

        {/* Thumbnail Strip Grid View (mocked) */}
        <div className="w-full flex-1 overflow-y-auto mb-6 pr-2">
          {files.length === 0 ? (
            <div className="h-full w-full flex items-center justify-center text-textSecondary italic">
              No files uploaded.
            </div>
          ) : (
            <Reorder.Group 
              axis="y" 
              values={files} 
              onReorder={onFilesChange}
              className="flex flex-col gap-3"
            >
              {files.map((file) => (
                <Reorder.Item 
                  key={file.name + file.lastModified} 
                  value={file}
                  className="bg-[rgba(255,255,255,0.08)] backdrop-blur-md rounded-xl p-3 border border-[rgba(255,255,255,0.05)] shadow-md flex items-center gap-4 cursor-grab active:cursor-grabbing"
                >
                  <div className="w-12 h-14 bg-gradient-to-br from-primary/40 to-primary/10 rounded overflow-hidden flex items-center justify-center pointer-events-none">
                    <FileText className="w-6 h-6 text-primary/80" />
                  </div>
                  <div className="flex-1 min-w-0 pointer-events-none">
                    <p className="font-medium text-sm truncate">{file.name}</p>
                    <p className="text-xs text-textSecondary">{Math.round(file.size / 1024)} KB</p>
                  </div>
                  <button 
                    onPointerDown={(e) => e.stopPropagation()} 
                    onClick={() => removeFile(file)}
                    className="p-2 bg-[rgba(255,0,0,0.1)] text-[red] rounded-full hover:bg-[rgba(255,0,0,0.2)] transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </Reorder.Item>
              ))}
            </Reorder.Group>
          )}
        </div>

        {/* Quick Settings Bar */}
        <div className="w-full bg-[rgba(255,255,255,0.02)] p-4 rounded-xl border border-[rgba(255,255,255,0.05)] flex items-center justify-between mb-6">
           <div className="flex items-center gap-2 text-sm text-textSecondary">
             <Settings className="w-4 h-4" /> Global Settings
           </div>
           <button className="text-xs text-secondary underline">Edit options</button>
        </div>

        {/* Start Button */}
        <button 
          onClick={onNext}
          disabled={files.length === 0}
          className="w-full py-4 rounded-2xl font-bold tracking-wide text-white shadow-[0_0_20px_rgba(124,58,237,0.4)] transition-all flex items-center justify-center gap-2 
          bg-gradient-to-r from-primary to-action hover:opacity-90 disabled:opacity-50 disabled:shadow-none"
        >
          Process Files
        </button>

      </div>
    </div>
  );
}
