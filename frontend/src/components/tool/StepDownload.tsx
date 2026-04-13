import { useState, useEffect } from 'react';
import { Download, Share2, LinkIcon, Mail } from 'lucide-react';
import { motion } from 'framer-motion';

interface StepDownloadProps {
  toolId: string;
  jobToken: string | null;
}

export default function StepDownload({ toolId, jobToken }: StepDownloadProps) {
  const [percent, setPercent] = useState(0);
  const [done, setDone] = useState(false);
  const [downloadPath, setDownloadPath] = useState<string | null>(null);

  useEffect(() => {
    if (!jobToken) return;

    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/jobs/${jobToken}/status`);
        const data = await res.json();
        
        if (data.progress) {
          setPercent(data.progress);
        }

        if (data.state === 'completed' || data.progress >= 100) {
          setPercent(100);
          setDone(true);
          setDownloadPath(data.returnvalue?.output || '#');
          clearInterval(interval);
        }
      } catch (err) {
        console.error('Error polling status:', err);
      }
    }, 500);

    return () => clearInterval(interval);
  }, [jobToken]);

  return (
    <div className="flex flex-col flex-1 pb-4">
      <div className="glass-card flex-1 p-6 flex flex-col items-center justify-center text-center">
        
        {!done ? (
          <div className="flex flex-col items-center">
            {/* Animated Progress Ring */}
            <div className="relative w-32 h-32 mb-6">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="40" stroke="rgba(255,255,255,0.1)" strokeWidth="6" fill="none" />
                <motion.circle 
                  cx="50" cy="50" r="40" 
                  stroke="url(#gradient)" 
                  strokeWidth="6" fill="none" 
                  strokeLinecap="round"
                  initial={{ strokeDasharray: "0 251" }}
                  animate={{ strokeDasharray: `${(percent / 100) * 251} 251` }}
                  transition={{ duration: 0.3 }}
                />
                <defs>
                  <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#7C3AED" />
                    <stop offset="100%" stopColor="#06B6D4" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="font-display font-bold text-2xl tracking-tighter">{percent}%</span>
              </div>
            </div>
            <h3 className="font-display text-xl animate-pulse text-primary">Processing {toolId}...</h3>
            <p className="text-textSecondary text-sm mt-2">Working securely in the cloud</p>
          </div>
        ) : (
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }} 
            animate={{ opacity: 1, scale: 1 }} 
            className="w-full max-w-sm flex flex-col items-center"
          >
            <div className="w-20 h-20 bg-success/20 rounded-full flex items-center justify-center mb-6">
               <svg className="w-10 h-10 text-success" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                 <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
               </svg>
            </div>
            
            <h3 className="font-display text-3xl font-bold mb-2">Success!</h3>
            <p className="text-textSecondary mb-8">File completely processed.</p>

            {/* Big Download Button */}
            <a 
              href={`/api/download/${jobToken}?path=${downloadPath}`}
              download
              className="w-full py-4 rounded-2xl font-bold text-lg text-background bg-textPrimary 
              shadow-[0_0_20px_rgba(255,255,255,0.2)] hover:bg-white transition-all flex items-center justify-center gap-2 mb-6"
            >
              <Download className="w-6 h-6" />
              Download File
            </a>

            {/* Share Row */}
            <div className="flex w-full justify-between gap-3">
              <button className="flex-1 py-3 px-2 bg-[rgba(255,255,255,0.05)] rounded-xl hover:bg-[rgba(255,255,255,0.1)] transition flex flex-col items-center gap-1">
                <Share2 className="w-5 h-5 text-textSecondary" />
                <span className="text-xs text-textSecondary">Share</span>
              </button>
              <button className="flex-1 py-3 px-2 bg-[rgba(255,255,255,0.05)] rounded-xl hover:bg-[rgba(255,255,255,0.1)] transition flex flex-col items-center gap-1">
                <LinkIcon className="w-5 h-5 text-secondary" />
                <span className="text-xs text-secondary">Get Link</span>
              </button>
              <button className="flex-1 py-3 px-2 bg-[rgba(255,255,255,0.05)] rounded-xl hover:bg-[rgba(255,255,255,0.1)] transition flex flex-col items-center gap-1">
                <Mail className="w-5 h-5 text-amber" />
                <span className="text-xs text-amber">Email</span>
              </button>
            </div>
            
            <p className="text-[10px] text-textSecondary/60 mt-8">
              For your privacy, files are automatically deleted after 1 hour.
            </p>
          </motion.div>
        )}

      </div>
    </div>
  );
}
