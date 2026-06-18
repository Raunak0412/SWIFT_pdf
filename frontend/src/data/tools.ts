export const toolCatalog = [
  { id: 'image-to-pdf', name: 'Image to PDF', category: 'convert' },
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

export function isKnownToolId(toolId?: string): toolId is ToolId {
  if (!toolId) return false;
  return toolNameMap.has(toolId);
}
