import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Share2, LinkIcon, Mail } from 'lucide-react';
import { motion } from 'framer-motion';
import { io, type Socket } from 'socket.io-client';
import { apiPath, getNetworkErrorMessage } from '../../lib/api';

interface StepDownloadProps {
  toolId: string;
  jobToken: string | null;
  onProcessAnother: () => void;
}

export default function StepDownload({ toolId, jobToken, onProcessAnother }: StepDownloadProps) {
  const navigate = useNavigate();
  const [percent, setPercent] = useState(0);
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [shareLink, setShareLink] = useState<string | null>(null);
  const downloadUrl = jobToken ? apiPath(`/api/download/${jobToken}`) : '#';
  const resolvedShareUrl =
    shareLink ?? (downloadUrl === '#' ? downloadUrl : new URL(downloadUrl, window.location.origin).toString());

  useEffect(() => {
    if (!jobToken) return;

    let socket: Socket | null = null;
    let cancelled = false;

    const pollStatus = async () => {
      try {
        const res = await fetch(apiPath(`/api/jobs/${jobToken}/status`));
        const data = await res.json();
        
        if (typeof data.progress === 'number') {
          setPercent(data.progress);
        }

        if (data.state === 'failed') {
          setFailed(true);
          setDone(false);
          setErrorMessage(typeof data.error === 'string' ? data.error : 'Processing failed.');
          return;
        }

        // When job reports completion, wait a short moment before showing the final UI
        if (data.state === 'completed' || data.state === 'done' || data.progress >= 100) {
          setPercent(100);
          // Introduce a small buffer so the user sees the full progress bar animation
          setTimeout(() => {
            setDone(true);
            setFailed(false);
            setErrorMessage(null);
            if (data.returnvalue?.fileName) {
              document.title = `Ready: ${data.returnvalue.fileName}`;
            }
          }, 1500); // 1.5 seconds pause before showing download button
        }
      } catch (err) {
        console.error('Error polling status:', err);
      }
    };

    socket = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => {
      socket?.emit('subscribe', jobToken);
    });

    socket.on('job:update', (event) => {
      if (cancelled || event.jobToken !== jobToken) return;
      if (typeof event.progress === 'number') {
        setPercent(event.progress);
      }
      if (event.state === 'failed') {
        setFailed(true);
        setDone(false);
        setErrorMessage(typeof event.error === 'string' ? event.error : 'Processing failed.');
      }
      if (event.state === 'done') {
        // Delay UI reveal for smoother experience
        setTimeout(() => {
          setPercent(100);
          setDone(true);
          setFailed(false);
          setErrorMessage(null);
        }, 1500);
      }
    });

    void pollStatus();
    const interval = setInterval(() => {
      void pollStatus();
    }, 2000); // poll a bit slower for smoother UI updates

    return () => {
      cancelled = true;
      clearInterval(interval);
      socket?.disconnect();
    };
  }, [jobToken]);

  useEffect(() => {
    if (!done || !jobToken) return;

    const loadShareLink = async () => {
      try {
        const res = await fetch(apiPath('/api/share/link'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ jobToken }),
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data.url) {
          setShareLink(data.url);
        }
      } catch (error) {
        console.error('Failed to fetch share link', error);
      }
    };

    void loadShareLink();
  }, [done, jobToken]);

  const handleShare = async () => {
    if (!jobToken || !navigator.share) return;
      try {
        await navigator.share({
        title: 'SwiftPDF file',
        text: 'Shared from SwiftPDF',
        url: resolvedShareUrl,
      });
    } catch {
      // User closed share sheet.
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(resolvedShareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      setCopied(false);
    }
  };

  const networkHint = getNetworkErrorMessage();

  return (
    <div className="flex flex-1 flex-col pb-4">
      <div className="glass-card flex flex-1 flex-col items-center justify-center p-6 text-center">
        
        {!done && !failed ? (
          <div className="flex flex-col items-center">
            <div className="relative mb-6 h-32 w-32">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="40" stroke="rgba(15,23,42,0.1)" strokeWidth="6" fill="none" />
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
                    <stop offset="0%" stopColor="#2563EB" />
                    <stop offset="100%" stopColor="#0EA5E9" />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="font-display font-bold text-2xl tracking-tighter">{percent}%</span>
              </div>
            </div>
            <h3 className="font-display text-xl text-primary">Processing {toolId}...</h3>
            <p className="mt-2 text-sm text-textSecondary">Working securely in the cloud</p>
          </div>
        ) : failed ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex w-full max-w-lg flex-col items-center"
          >
            <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-rose-100">
              <svg className="h-10 w-10 text-rose-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
            <h3 className="mb-2 font-display text-3xl font-bold text-rose-600">Failed</h3>
            <p className="max-w-md text-center text-sm text-textSecondary">
              {errorMessage || networkHint}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-6 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Retry
            </button>
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
            className="flex w-full max-w-sm flex-col items-center"
          >
            <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-success/15">
               <svg className="w-10 h-10 text-success" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                 <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
               </svg>
            </div>
            
            <h3 className="font-display text-3xl font-bold mb-2">Success!</h3>
            <p className="text-textSecondary mb-8">File completely processed.</p>

            <a 
              href={downloadUrl}
              download
              className="mb-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-4 text-lg font-bold text-white shadow-soft transition-colors hover:bg-blue-700"
            >
              <Download className="w-6 h-6" />
              Download File
            </a>

            <div className="flex w-full justify-between gap-3">
              <button
                onClick={handleShare}
                className="flex flex-1 flex-col items-center gap-1 rounded-xl border border-slate-200 bg-white px-2 py-3 transition hover:bg-slate-50"
              >
                <Share2 className="w-5 h-5 text-textSecondary" />
                <span className="text-xs text-textSecondary">Share</span>
              </button>
              <button
                onClick={handleCopy}
                className="flex flex-1 flex-col items-center gap-1 rounded-xl border border-slate-200 bg-white px-2 py-3 transition hover:bg-slate-50"
              >
                <LinkIcon className="w-5 h-5 text-secondary" />
                <span className="text-xs text-secondary">{copied ? 'Copied' : shareLink ? 'Get Link' : 'Preparing'}</span>
              </button>
              <a
                href={`mailto:?subject=Shared from SwiftPDF&body=Download file: ${encodeURIComponent(resolvedShareUrl)}`}
                className="flex flex-1 flex-col items-center gap-1 rounded-xl border border-slate-200 bg-white px-2 py-3 transition hover:bg-slate-50"
              >
                <Mail className="w-5 h-5 text-amber" />
                <span className="text-xs text-amber">Email</span>
              </a>
            </div>

            <div className="mt-4 flex w-full gap-3">
              <button
                onClick={() => navigate('/')}
                className="flex flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Home
              </button>
              <button
                onClick={onProcessAnother}
                className="flex flex-1 items-center justify-center rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                Process another
              </button>
            </div>
            
            <p className="mt-8 text-[10px] text-textSecondary/70">
              For your privacy, files are automatically deleted after 1 hour.
            </p>
          </motion.div>
        )}

      </div>
    </div>
  );
}
