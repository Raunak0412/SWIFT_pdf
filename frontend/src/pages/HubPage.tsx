import { Link } from 'react-router-dom';
import { ArrowRight, Clock3, FolderClock, ShieldCheck, Sparkles } from 'lucide-react';

type HubTab = 'scan' | 'convert' | 'files' | 'more';

interface HubPageProps {
  tab: HubTab;
}

const hubConfig: Record<
  HubTab,
  {
    badge: string;
    title: string;
    description: string;
    links: Array<{ label: string; to: string; hint: string }>;
  }
> = {
  scan: {
    badge: 'Camera first',
    title: 'Scan and OCR',
    description: 'Capture pages, enhance documents, and extract text in seconds.',
    links: [
      { label: 'Open Scanner', to: '/tools/scan', hint: 'Use camera or gallery import' },
      { label: 'Extract Text', to: '/tools/extract', hint: 'OCR in multiple languages' },
      { label: 'Convert Images', to: '/tools/image-to-pdf', hint: 'Batch image to PDF' },
    ],
  },
  convert: {
    badge: 'Most used',
    title: 'Convert Documents',
    description: 'Transform files between PDF, image, and Office formats.',
    links: [
      { label: 'Image to PDF', to: '/tools/image-to-pdf', hint: 'JPG, PNG, HEIC, WebP' },
      { label: 'PDF to Image', to: '/tools/pdf-to-image', hint: 'Export JPG or PNG pages' },
      { label: 'PDF to Word', to: '/tools/pdf-to-word', hint: 'Editable DOCX for text PDFs' },
      { label: 'Office to PDF', to: '/tools/office-to-pdf', hint: 'DOCX, PPTX, XLSX conversion' },
      { label: 'PDF to Excel', to: '/tools/pdf-to-excel', hint: 'Extract table data to XLSX' },
      { label: 'HTML / URL to PDF', to: '/tools/html-to-pdf', hint: 'Save web pages or HTML as PDF' },
    ],
  },
  files: {
    badge: 'Coming next',
    title: 'My Files',
    description: 'Recent jobs and quick re-download will appear here.',
    links: [
      { label: 'Start New Job', to: '/tools/merge', hint: 'Upload and process now' },
      { label: 'Compress a File', to: '/tools/compress', hint: 'Reduce large PDFs quickly' },
      { label: 'Delete Pages', to: '/tools/delete-pages', hint: 'Clean and reorder output' },
    ],
  },
  more: {
    badge: 'Product',
    title: 'More Actions',
    description: 'Privacy, security, and advanced workflows in one place.',
    links: [
      { label: 'Protect PDF', to: '/tools/protect', hint: 'Apply secure password protection' },
      { label: 'Rotate Pages', to: '/tools/rotate', hint: 'Fix orientation instantly' },
      { label: 'Split PDF', to: '/tools/split', hint: 'Break by page ranges' },
    ],
  },
};

export default function HubPage({ tab }: HubPageProps) {
  const config = hubConfig[tab];

  return (
    <section className="mx-auto max-w-4xl space-y-5 px-1 pt-5 pb-24">
      <header className="hero-shell rounded-[1.75rem] border border-slate-200 p-6 md:p-8">
        <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
          <Sparkles className="h-3.5 w-3.5" />
          {config.badge}
        </span>
        <h1 className="mt-4 font-display text-3xl font-bold text-textPrimary md:text-4xl">{config.title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-textSecondary md:text-base">{config.description}</p>
      </header>

      <div className="grid gap-3">
        {config.links.map((link) => (
          <Link
            key={link.label}
            to={link.to}
            className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-soft transition-all hover:-translate-y-0.5 hover:shadow-medium"
          >
            <div>
              <h2 className="font-display text-lg font-semibold text-textPrimary">{link.label}</h2>
              <p className="text-sm text-textSecondary">{link.hint}</p>
            </div>
            <ArrowRight className="h-5 w-5 text-primary transition-transform group-hover:translate-x-1" />
          </Link>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-textSecondary shadow-soft">
        <p className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-success" />
          Files are automatically removed after 1 hour.
        </p>
        <p className="mt-2 flex items-center gap-2">
          <Clock3 className="h-4 w-4 text-action" />
          Processing status updates appear in real time during large jobs.
        </p>
        <p className="mt-2 flex items-center gap-2">
          <FolderClock className="h-4 w-4 text-secondary" />
          Recent history view can be extended with local storage next.
        </p>
      </div>
    </section>
  );
}
