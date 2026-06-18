export type CompressionPreset = 'high-quality' | 'balanced' | 'whatsapp';
export type PageSize = 'A4' | 'Letter' | 'Fit';
export type SplitMode = 'range' | 'every-n-pages' | 'individual-pages';
export type RotationAngle = 90 | 180 | 270;

export interface ToolOptions {
  outputName: string;
  compressionPreset: CompressionPreset;
  pageSize: PageSize;
  deletePages: string;
  splitMode: SplitMode;
  splitRange: string;
  splitEvery: number;
  rotation: RotationAngle;
  protectWithPassword: boolean;
  password: string;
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
    protectWithPassword: false,
    password: '',
  };

  if (toolId === 'compress') {
    return { ...base, compressionPreset: 'whatsapp' };
  }

  if (toolId === 'image-to-pdf') {
    return { ...base, pageSize: 'A4' };
  }

  if (toolId === 'extract') {
    return { ...base, outputName: 'swiftpdf-text' };
  }

  if (toolId === 'delete-pages') {
    return { ...base, outputName: 'swiftpdf-cleaned', deletePages: '2' };
  }

  if (toolId === 'protect') {
    return { ...base, outputName: 'swiftpdf-protected', protectWithPassword: true };
  }

  return base;
}
