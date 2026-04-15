import { useEffect, useMemo, useRef, useState } from 'react';
import { FileText, X, Settings, ChevronDown, ChevronUp, FolderOpen, Image as ImageIcon, Eye } from 'lucide-react';
import { Reorder } from 'framer-motion';
import type { ToolOptions } from '../../data/toolOptions';

type DeletePagePreview = {
  pageNumber: number;
  thumbnailUrl: string;
  textPreview: string;
};

interface StepArrangeProps {
  toolId?: string;
  files: File[];
  onFilesChange: (files: File[]) => void;
  onAddFiles: (files: File[]) => void;
  options: ToolOptions;
  onOptionsChange: (options: ToolOptions) => void;
  onNext: () => void;
}

export default function StepArrange({
  toolId,
  files,
  onFilesChange,
  onAddFiles,
  options,
  onOptionsChange,
  onNext,
}: StepArrangeProps) {
  const [showOptions, setShowOptions] = useState(false);
  const [deletePagePreviews, setDeletePagePreviews] = useState<DeletePagePreview[]>([]);
  const addFilesInputRef = useRef<HTMLInputElement>(null);
  const addImagesInputRef = useRef<HTMLInputElement>(null);
  const pdfPreviewFile = useMemo(() => {
    if (toolId !== 'delete-pages') return null;
    return files.find((file) => file.name.toLowerCase().endsWith('.pdf')) ?? null;
  }, [files, toolId]);

  const selectedDeletePages = useMemo(() => {
    if (toolId !== 'delete-pages') return new Set<number>();
    const result = new Set<number>();
    const raw = options.deletePages.trim();
    if (!raw) return result;

    raw.split(',').forEach((segment) => {
      const part = segment.trim();
      if (!part) return;

      if (part.includes('-')) {
        const [startRaw, endRaw] = part.split('-', 2);
        const start = Number(startRaw);
        const end = Number(endRaw);
        if (!Number.isFinite(start) || !Number.isFinite(end)) return;
        for (let page = start; page <= end; page += 1) {
          result.add(page);
        }
        return;
      }

      const single = Number(part);
      if (Number.isFinite(single)) {
        result.add(single);
      }
    });

    return result;
  }, [options.deletePages, toolId]);

  const removeFile = (fileToRemove: File) => {
    onFilesChange(files.filter(f => f !== fileToRemove));
  };

  const updateOption = <K extends keyof ToolOptions>(key: K, value: ToolOptions[K]) => {
    onOptionsChange({ ...options, [key]: value });
  };

  const handleAdditionalFiles = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
      onAddFiles(Array.from(event.target.files));
      event.target.value = '';
    }
  };

  const toggleDeletePage = (pageNumber: number) => {
    if (toolId !== 'delete-pages') return;

    const next = new Set(selectedDeletePages);
    if (next.has(pageNumber)) {
      next.delete(pageNumber);
    } else {
      next.add(pageNumber);
    }

    updateOption(
      'deletePages',
      Array.from(next)
        .sort((a, b) => a - b)
        .join(',')
    );
  };

  useEffect(() => {
    if (toolId !== 'delete-pages' || !pdfPreviewFile) {
      setDeletePagePreviews([]);
      return;
    }

    let cancelled = false;

    const loadPdfPreviews = async () => {
      try {
        const pdfjsLib = await import('pdfjs-dist');
        pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
          'pdfjs-dist/build/pdf.worker.min.mjs',
          import.meta.url
        ).toString();
        const arrayBuffer = await pdfPreviewFile.arrayBuffer();
        const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
        const pdf = await loadingTask.promise;
        const previews: DeletePagePreview[] = [];

        for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
          const page = await pdf.getPage(pageNumber);
          const viewport = page.getViewport({ scale: 0.8 });
          const canvas = document.createElement('canvas');
          const context = canvas.getContext('2d');

          if (!context) continue;

          canvas.width = viewport.width;
          canvas.height = viewport.height;
          await page.render({ canvas, canvasContext: context, viewport }).promise;

          const textContent = await page.getTextContent();
          const textPreview = textContent.items
            .map((item) => ('str' in item ? item.str : ''))
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 120);

          previews.push({
            pageNumber,
            thumbnailUrl: canvas.toDataURL('image/jpeg', 0.82),
            textPreview,
          });
        }

        if (!cancelled) {
          setDeletePagePreviews(previews);
        }
      } catch {
        if (!cancelled) {
          setDeletePagePreviews([]);
        }
      }
    };

    void loadPdfPreviews();

    return () => {
      cancelled = true;
    };
  }, [pdfPreviewFile, toolId]);

  const optionSummary = useMemo(() => {
    if (toolId === 'compress') return `Preset: ${options.compressionPreset}`;
    if (toolId === 'image-to-pdf') return `Page size: ${options.pageSize}`;
    if (toolId === 'scan') return `Scan output page size: ${options.pageSize}`;
    if (toolId === 'delete-pages') return options.deletePages ? `Delete pages: ${options.deletePages}` : 'Delete pages: none';
    if (toolId === 'pdf-to-image') return `Resolution: ${options.imageResolution} DPI`;
    if (toolId === 'pdf-to-word') return 'Text PDF to editable DOCX';
    if (toolId === 'office-to-pdf') return 'DOCX, PPTX, XLSX to PDF';
    if (toolId === 'pdf-to-excel') return 'Table extraction to XLSX';
    if (toolId === 'html-to-pdf') return `Source: ${options.htmlSourceType === 'url' ? 'URL' : 'HTML code'}`;
    if (toolId === 'split') {
      if (options.splitMode === 'range') return `Split by range: ${options.splitRange}`;
      if (options.splitMode === 'every-n-pages') return `Split every ${options.splitEvery} page(s)`;
      return 'Split into individual pages';
    }
    if (toolId === 'rotate') return `Rotation: ${options.rotation} degrees`;
    if (toolId === 'extract') return `OCR language: ${options.ocrLanguage}`;
    if (toolId === 'protect') {
      return options.protectWithPassword ? 'Password protection enabled' : 'Password protection off';
    }
    return `Output: ${options.outputName}.pdf`;
  }, [options, toolId]);

  return (
    <div className="flex flex-1 flex-col pb-4">
      <div className="glass-card flex flex-1 flex-col items-center p-4 md:p-6">
        <div className="mb-6 w-full">
          <h3 className="mb-1 font-display text-xl">Arrange files</h3>
          <p className="text-sm text-textSecondary">Drag cards to reorder output. Remove files before processing.</p>
        </div>

        <div className="mb-6 w-full flex-1 overflow-y-auto pr-2">
          {files.length === 0 ? (
            <div className="flex h-full w-full items-center justify-center italic text-textSecondary">
              No files uploaded.
            </div>
          ) : (
            <>
              {toolId === 'delete-pages' && pdfPreviewFile && deletePagePreviews.length > 0 && (
                <div className="mb-4 w-full rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Page preview</p>
                      <p className="text-xs text-textSecondary">Tap pages to mark them for deletion.</p>
                    </div>
                    <button
                      onClick={() => updateOption('deletePages', '')}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Eye className="h-4 w-4" />
                      Clear selection
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {deletePagePreviews.map((preview) => {
                      const isSelected = selectedDeletePages.has(preview.pageNumber);
                      return (
                        <button
                          key={preview.pageNumber}
                          onClick={() => toggleDeletePage(preview.pageNumber)}
                          className={`group overflow-hidden rounded-xl border bg-white text-left shadow-soft transition-all ${
                            isSelected ? 'border-rose-300 ring-2 ring-rose-200' : 'border-slate-200 hover:border-blue-200'
                          }`}
                        >
                          <div className="relative aspect-[3/4] w-full bg-slate-100">
                            <img
                              src={preview.thumbnailUrl}
                              alt={`Page ${preview.pageNumber}`}
                              className="h-full w-full object-contain"
                            />
                            <div
                              className={`absolute left-2 top-2 rounded-full px-2 py-1 text-[11px] font-bold ${
                                isSelected ? 'bg-rose-600 text-white' : 'bg-white/90 text-slate-800'
                              }`}
                            >
                              {isSelected ? 'Delete' : `Page ${preview.pageNumber}`}
                            </div>
                          </div>
                          <div className="space-y-1 p-3">
                            <p className="text-xs font-semibold text-slate-900">Page {preview.pageNumber}</p>
                            <p className="line-clamp-2 text-[11px] text-textSecondary">
                              {preview.textPreview || 'No text detected on this page.'}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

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
                    className="flex cursor-grab items-center gap-4 rounded-xl border border-slate-200 bg-white p-3 shadow-soft active:cursor-grabbing"
                  >
                    <div className="pointer-events-none flex h-14 w-12 items-center justify-center overflow-hidden rounded bg-gradient-to-br from-blue-100 to-sky-50">
                      <FileText className="h-6 w-6 text-primary" />
                    </div>
                    <div className="pointer-events-none min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{file.name}</p>
                      <p className="text-xs text-textSecondary">{Math.round(file.size / 1024)} KB</p>
                    </div>
                    <button 
                      onPointerDown={(e) => e.stopPropagation()} 
                      onClick={() => removeFile(file)}
                      className="rounded-full bg-rose-50 p-2 text-rose-600 transition-colors hover:bg-rose-100"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </Reorder.Item>
                ))}
              </Reorder.Group>
            </>
          )}
        </div>

        <div className="mb-6 w-full rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm text-textSecondary">
                <Settings className="h-4 w-4" /> Global Settings
              </div>
              <p className="mt-1 truncate text-xs font-semibold text-slate-700">{optionSummary}</p>
            </div>
            <button
              onClick={() => setShowOptions((prev) => !prev)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-blue-700"
            >
              Edit options
              {showOptions ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
          </div>

          {showOptions && (
            <div className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-white p-3">
              <input
                ref={addFilesInputRef}
                type="file"
                className="hidden"
                multiple
                accept=".pdf,.png,.jpg,.jpeg,.heic,.webp,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.html,.htm"
                onChange={handleAdditionalFiles}
              />
              <input
                ref={addImagesInputRef}
                type="file"
                className="hidden"
                multiple
                accept="image/*"
                onChange={handleAdditionalFiles}
              />

              <div className="grid gap-2 md:grid-cols-2">
                <button
                  onClick={() => addImagesInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-semibold text-primary transition-colors hover:bg-blue-100"
                >
                  <ImageIcon className="h-4 w-4" />
                  Add Images
                </button>
                <button
                  onClick={() => addFilesInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                >
                  <FolderOpen className="h-4 w-4 text-secondary" />
                  Add Files
                </button>
              </div>

              <label className="text-xs font-semibold text-slate-600">
                Output file name
                <input
                  type="text"
                  value={options.outputName}
                  onChange={(event) => updateOption('outputName', event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-300"
                  placeholder="swiftpdf-output"
                />
              </label>

              {toolId === 'compress' && (
                <label className="text-xs font-semibold text-slate-600">
                  Compression preset
                  <select
                    value={options.compressionPreset}
                    onChange={(event) => updateOption('compressionPreset', event.target.value as ToolOptions['compressionPreset'])}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-300"
                  >
                    <option value="high-quality">High Quality</option>
                    <option value="balanced">Balanced</option>
                    <option value="whatsapp">WhatsApp Mode</option>
                  </select>
                </label>
              )}

              {toolId === 'image-to-pdf' && (
                <label className="text-xs font-semibold text-slate-600">
                  Page size
                  <select
                    value={options.pageSize}
                    onChange={(event) => updateOption('pageSize', event.target.value as ToolOptions['pageSize'])}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-300"
                  >
                    <option value="A4">A4</option>
                    <option value="Letter">Letter</option>
                    <option value="Fit">Fit to image</option>
                  </select>
                </label>
              )}

              {toolId === 'scan' && (
                <label className="text-xs font-semibold text-slate-600">
                  Page size
                  <select
                    value={options.pageSize}
                    onChange={(event) => updateOption('pageSize', event.target.value as ToolOptions['pageSize'])}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-300"
                  >
                    <option value="A4">A4</option>
                    <option value="Letter">Letter</option>
                    <option value="Fit">Fit to image</option>
                  </select>
                </label>
              )}

              {toolId === 'pdf-to-image' && (
                <label className="text-xs font-semibold text-slate-600">
                  Output resolution
                  <select
                    value={options.imageResolution}
                    onChange={(event) => updateOption('imageResolution', Number(event.target.value) as ToolOptions['imageResolution'])}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-300"
                  >
                    <option value={72}>72 DPI for screen</option>
                    <option value={150}>150 DPI for print</option>
                    <option value={300}>300 DPI high quality</option>
                  </select>
                </label>
              )}

              {toolId === 'pdf-to-word' && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-3 text-xs font-medium text-amber-900">
                  Best for text-based PDFs. Scanned PDFs may convert with lower accuracy and require OCR cleanup.
                </div>
              )}

              {toolId === 'office-to-pdf' && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-xs font-medium text-slate-700">
                  Upload `.docx`, `.pptx`, or `.xlsx` files for conversion. LibreOffice must be installed on the backend host.
                </div>
              )}

              {toolId === 'pdf-to-excel' && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-3 text-xs font-medium text-slate-700">
                  Extracts PDF tables into XLSX. For best results, use PDFs with clear table lines and text.
                </div>
              )}

              {toolId === 'html-to-pdf' && (
                <>
                  <label className="text-xs font-semibold text-slate-600">
                    Source type
                    <select
                      value={options.htmlSourceType}
                      onChange={(event) => updateOption('htmlSourceType', event.target.value as ToolOptions['htmlSourceType'])}
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-300"
                    >
                      <option value="url">URL</option>
                      <option value="html">HTML code</option>
                    </select>
                  </label>
                  <label className="text-xs font-semibold text-slate-600">
                    {options.htmlSourceType === 'url' ? 'Page URL' : 'HTML source'}
                    {options.htmlSourceType === 'url' ? (
                      <input
                        type="url"
                        value={options.htmlInput}
                        onChange={(event) => updateOption('htmlInput', event.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-300"
                        placeholder="https://example.com"
                      />
                    ) : (
                      <textarea
                        value={options.htmlInput}
                        onChange={(event) => updateOption('htmlInput', event.target.value)}
                        className="mt-1 min-h-28 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-300"
                        placeholder="<html>...</html>"
                      />
                    )}
                  </label>
                </>
              )}

              {toolId === 'split' && (
                <>
                  <label className="text-xs font-semibold text-slate-600">
                    Split mode
                    <select
                      value={options.splitMode}
                      onChange={(event) => updateOption('splitMode', event.target.value as ToolOptions['splitMode'])}
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-300"
                    >
                      <option value="range">Page range</option>
                      <option value="every-n-pages">Every N pages</option>
                      <option value="individual-pages">Individual pages</option>
                    </select>
                  </label>

                  {options.splitMode === 'range' && (
                    <label className="text-xs font-semibold text-slate-600">
                      Range (example: 1-3,4-6)
                      <input
                        type="text"
                        value={options.splitRange}
                        onChange={(event) => updateOption('splitRange', event.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-300"
                      />
                    </label>
                  )}

                  {options.splitMode === 'every-n-pages' && (
                    <label className="text-xs font-semibold text-slate-600">
                      Split every N pages
                      <input
                        type="number"
                        min={1}
                        value={options.splitEvery}
                        onChange={(event) => updateOption('splitEvery', Number(event.target.value) || 1)}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-300"
                      />
                    </label>
                  )}
                </>
              )}

              {toolId === 'delete-pages' && (
                <label className="text-xs font-semibold text-slate-600">
                  Pages to delete (example: 2,5-7)
                  <input
                    type="text"
                    value={options.deletePages}
                    onChange={(event) => updateOption('deletePages', event.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-300"
                    placeholder="2,5-7"
                  />
                </label>
              )}

              {toolId === 'rotate' && (
                <label className="text-xs font-semibold text-slate-600">
                  Rotation
                  <select
                    value={options.rotation}
                    onChange={(event) => updateOption('rotation', Number(event.target.value) as ToolOptions['rotation'])}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-300"
                  >
                    <option value={90}>90 degrees</option>
                    <option value={180}>180 degrees</option>
                    <option value={270}>270 degrees</option>
                  </select>
                </label>
              )}

              {toolId === 'extract' && (
                <label className="text-xs font-semibold text-slate-600">
                  OCR language
                  <select
                    value={options.ocrLanguage}
                    onChange={(event) => updateOption('ocrLanguage', event.target.value as ToolOptions['ocrLanguage'])}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-300"
                  >
                    <option value="auto">Auto detect</option>
                    <option value="en">English</option>
                    <option value="hi">Hindi</option>
                  </select>
                </label>
              )}

              {toolId === 'protect' && (
                <>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600">
                    <input
                      type="checkbox"
                      checked={options.protectWithPassword}
                      onChange={(event) => updateOption('protectWithPassword', event.target.checked)}
                    />
                    Enable password protection
                  </label>
                  {options.protectWithPassword && (
                    <label className="text-xs font-semibold text-slate-600">
                      Password
                      <input
                        type="password"
                        value={options.password}
                        onChange={(event) => updateOption('password', event.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-300"
                        placeholder="Enter password"
                      />
                    </label>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        <button 
          onClick={onNext}
          disabled={files.length === 0}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-4 font-bold tracking-wide text-white shadow-soft transition-all hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          Process Files
        </button>
      </div>
    </div>
  );
}
