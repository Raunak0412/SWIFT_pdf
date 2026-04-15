import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Combine,
  FileArchive,
  FileImage,
  FileSpreadsheet,
  FileText,
  Focus,
  Globe,
  Lock,
  Scissors,
  Settings2,
  Type,
  UploadCloud,
} from 'lucide-react';
import { motion } from 'framer-motion';

const topTools = [
  { id: 'image-to-pdf', name: 'Image to PDF', icon: FileImage, tint: 'bg-blue-50 text-primary' },
  { id: 'merge', name: 'Merge PDF', icon: Combine, tint: 'bg-sky-50 text-sky-600' },
  { id: 'split', name: 'Split PDF', icon: Scissors, tint: 'bg-emerald-50 text-success' },
  { id: 'compress', name: 'Compress PDF', icon: FileArchive, tint: 'bg-amber-50 text-action' },
];

const moreTools = [
  { id: 'pdf-to-image', name: 'PDF to Image', icon: FileImage, inputMode: 'Files only', accepted: 'PDF only' },
  { id: 'pdf-to-word', name: 'PDF to Word', icon: FileText, inputMode: 'Files only', accepted: 'PDF only' },
  { id: 'office-to-pdf', name: 'Office to PDF', icon: FileText, inputMode: 'Files only', accepted: 'DOC, DOCX, PPT, PPTX, XLS, XLSX' },
  { id: 'pdf-to-excel', name: 'PDF to Excel', icon: FileSpreadsheet, inputMode: 'Files only', accepted: 'PDF only' },
  { id: 'html-to-pdf', name: 'HTML to PDF', icon: Globe, inputMode: 'URL/HTML', accepted: 'URL, HTML, HTM' },
  { id: 'rotate', name: 'Rotate Pages', icon: Settings2, inputMode: 'Files only', accepted: 'PDF only' },
  { id: 'scan', name: 'Scan PDF', icon: Focus, inputMode: 'Files + Camera', accepted: 'PDF, JPG, PNG, HEIC, WebP' },
  { id: 'extract', name: 'Extract Text', icon: Type, inputMode: 'Files + Camera', accepted: 'PDF, JPG, PNG, HEIC, WebP' },
  { id: 'delete-pages', name: 'Delete Pages', icon: Scissors, inputMode: 'Files only', accepted: 'PDF only' },
  { id: 'protect', name: 'Protect PDF', icon: Lock, inputMode: 'Files only', accepted: 'PDF only' },
];

const useCases = [
  { title: 'Submit notes fast', description: 'Camera scan to PDF, then share on WhatsApp in under a minute.', toolId: 'scan' },
  { title: 'Send contracts quickly', description: 'Merge + compress + email from your phone with one clean flow.', toolId: 'merge' },
  { title: 'Clean office reports', description: 'Delete blank pages and reorder before forwarding to colleagues.', toolId: 'delete-pages' },
];

const trustPoints = ['No login for basic use', 'Files auto-delete in 1 hour', 'Upload up to 50MB'];

export default function Home() {
  return (
    <div className="relative min-h-screen overflow-x-hidden px-1 pt-6 pb-24 md:px-4 md:pt-10">
      <section className="hero-shell relative overflow-hidden rounded-[2rem] border border-slate-200 bg-white p-6 shadow-soft md:p-12">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          className="relative z-10 max-w-3xl space-y-6"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
            SwiftPDF Document Studio
          </span>
          <h1 className="font-display text-4xl font-bold leading-tight tracking-tight text-textPrimary md:text-6xl">
            Fast mobile PDF tools for
            <span className="bg-gradient-to-r from-primary to-action bg-clip-text text-transparent"> students and teams.</span>
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-textSecondary md:text-base">
            Upload, process, and share in three steps. Built for low-end phones, fast on 4G, and free for daily tasks.
          </p>

          <Link
            to="/tools/merge"
            className="group inline-flex items-center gap-3 rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
          >
            <UploadCloud className="h-5 w-5" />
            Start with Upload
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Link>

          <div className="grid gap-2 pt-2 md:grid-cols-3">
            {trustPoints.map((point) => (
              <div
                key={point}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white/70 px-3 py-2 text-xs font-medium text-slate-600"
              >
                <Check className="h-4 w-4 text-success" />
                {point}
              </div>
            ))}
          </div>
        </motion.div>
      </section>

      <section className="mt-8 space-y-4">
        <div className="flex items-end justify-between px-1">
          <div>
            <h2 className="font-display text-2xl font-semibold text-textPrimary">Top tools</h2>
            <p className="text-sm text-textSecondary">Most-used actions for phone workflows.</p>
          </div>
        </div>
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-50px' }}
          transition={{ duration: 0.35 }}
          className="grid grid-cols-2 gap-3 md:grid-cols-4"
        >
          {topTools.map((tool) => (
            <Link
              key={tool.id}
              to={`/tools/${tool.id}`}
              className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-soft transition-all hover:-translate-y-0.5 hover:shadow-medium"
            >
              <div className={`mb-4 inline-flex rounded-2xl p-3 ${tool.tint}`}>
                <tool.icon className="h-5 w-5" />
              </div>
              <h3 className="font-display text-base font-semibold text-textPrimary">{tool.name}</h3>
              <p className="mt-1 text-xs text-textSecondary">3-step flow with instant download.</p>
            </Link>
          ))}
        </motion.div>
      </section>

      <section className="mt-8 grid gap-3 md:grid-cols-3">
        {useCases.map((useCase, index) => (
          <motion.div
            key={useCase.title}
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-50px' }}
            transition={{ duration: 0.35, delay: index * 0.08 }}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-soft"
          >
            <h3 className="font-display text-lg font-semibold text-textPrimary">{useCase.title}</h3>
            <p className="mt-2 text-sm text-textSecondary">{useCase.description}</p>
            <Link
              to={`/tools/${useCase.toolId}`}
              className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:text-blue-700"
            >
              Open workflow
              <ArrowRight className="h-4 w-4" />
            </Link>
          </motion.div>
        ))}
      </section>

      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-4 shadow-soft">
        <h2 className="font-display text-xl font-semibold text-textPrimary">More tools</h2>
        <p className="mt-1 text-sm text-textSecondary">Everything else in one tap.</p>
        <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-5">
          {moreTools.map((tool) => (
            <Link
              key={tool.id}
              to={`/tools/${tool.id}`}
              className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2">
                  <tool.icon className="h-4 w-4 text-primary" />
                  {tool.name}
                </span>
                <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                  {tool.inputMode}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-textSecondary">{tool.accepted}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
