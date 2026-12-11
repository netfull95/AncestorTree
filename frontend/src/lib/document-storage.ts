export const DOCUMENT_BUCKET = 'documents';
export const DOCUMENT_PREFIX = 'storage://documents/';

export function privateDocumentPath(value: string): string | null {
  if (!value.startsWith(DOCUMENT_PREFIX)) return null;
  const path = value.slice(DOCUMENT_PREFIX.length);
  if (!path || /[\\\u0000-\u001f]/.test(path) || path.split('/').some(part => !part || part === '.' || part === '..')) return null;
  return path;
}

export function documentFileUrl(id: string, desktopUrl: string): string {
  return process.env.NEXT_PUBLIC_DESKTOP_MODE === 'true' ? desktopUrl : `/api/documents/${encodeURIComponent(id)}/file`;
}
