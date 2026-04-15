export type CompressionPreset = 'high-quality' | 'balanced' | 'whatsapp';
export type PageSize = 'A4' | 'Letter' | 'Fit';
export type SplitMode = 'range' | 'every-n-pages' | 'individual-pages';
export type RotationAngle = 90 | 180 | 270;
export type ImageResolution = 72 | 150 | 300;
export type HtmlSourceType = 'url' | 'html';

export interface ToolOptions {
  outputName: string;
  compressionPreset: CompressionPreset;
  pageSize: PageSize;
  deletePages: string;
  splitMode: SplitMode;
  splitRange: string;
  splitEvery: number;
  rotation: RotationAngle;
  ocrLanguage: 'en' | 'hi' | 'auto';
  protectWithPassword: boolean;
  password: string;
  imageResolution: ImageResolution;
  htmlSourceType: HtmlSourceType;
  htmlInput: string;
}

export function createDefaultOptions(toolId?: string): ToolOptions {
  const base: ToolOptions = {
    outputName: 'swiftpdf-output',
    compressionPreset: 'balanced',
    pageSize: 'A4',
    deletePages: '',
    splitMode: 'range',
    splitRange: '1-2',
    splitEvery: 2,
    rotation: 90,
    ocrLanguage: 'auto',
    protectWithPassword: false,
    password: '',
    imageResolution: 150,
    htmlSourceType: 'url',
    htmlInput: '',
  };

  if (toolId === 'compress') {
    return { ...base, compressionPreset: 'whatsapp' };
  }

  if (toolId === 'image-to-pdf') {
    return { ...base, pageSize: 'A4' };
  }

  if (toolId === 'extract') {
    return { ...base, ocrLanguage: 'auto' };
  }

  if (toolId === 'pdf-to-image') {
    return { ...base, imageResolution: 150, outputName: 'swiftpdf-images' };
  }

  if (toolId === 'pdf-to-word') {
    return { ...base, outputName: 'swiftpdf-document' };
  }

  if (toolId === 'office-to-pdf') {
    return { ...base, outputName: 'swiftpdf-office' };
  }

  if (toolId === 'pdf-to-excel') {
    return { ...base, outputName: 'swiftpdf-table' };
  }

  if (toolId === 'html-to-pdf') {
    return { ...base, outputName: 'swiftpdf-webpage', htmlSourceType: 'url' };
  }

  if (toolId === 'delete-pages') {
    return { ...base, outputName: 'swiftpdf-cleaned', deletePages: '2' };
  }

  if (toolId === 'protect') {
    return { ...base, outputName: 'swiftpdf-protected', protectWithPassword: true };
  }

  return base;
}
