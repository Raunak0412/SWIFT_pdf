export const toolCatalog = [
  { id: 'image-to-pdf', name: 'Image to PDF', category: 'convert' },
  { id: 'pdf-to-image', name: 'PDF to Image', category: 'convert' },
  { id: 'pdf-to-word', name: 'PDF to Word', category: 'convert' },
  { id: 'office-to-pdf', name: 'Office to PDF', category: 'convert' },
  { id: 'pdf-to-excel', name: 'PDF to Excel', category: 'convert' },
  { id: 'html-to-pdf', name: 'HTML / URL to PDF', category: 'convert' },
  { id: 'merge', name: 'Merge PDF', category: 'manage' },
  { id: 'split', name: 'Split PDF', category: 'manage' },
  { id: 'compress', name: 'Compress PDF', category: 'manage' },
  { id: 'rotate', name: 'Rotate Pages', category: 'manage' },
  { id: 'scan', name: 'Scan PDF', category: 'scan' },
  { id: 'extract', name: 'Extract Text', category: 'scan' },
  { id: 'delete-pages', name: 'Delete Pages', category: 'manage' },
  { id: 'protect', name: 'Protect PDF', category: 'manage' },
] as const;

export type ToolId = (typeof toolCatalog)[number]['id'];

const toolNameMap = new Map<string, string>(toolCatalog.map((tool) => [tool.id, tool.name]));

export function getToolName(toolId?: string) {
  if (!toolId) return 'PDF Tool';
  return toolNameMap.get(toolId) ?? 'PDF Tool';
}
