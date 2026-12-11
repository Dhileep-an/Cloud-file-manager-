import type { DriveItem } from '../types';

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const val = bytes / Math.pow(1024, i);
  return `${val.toFixed(i === 0 ? 0 : val >= 100 ? 0 : 1)} ${units[i]}`;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';

  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;

  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  });
}

export function formatFullDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export type FileCategory =
  | 'folder'
  | 'image'
  | 'pdf'
  | 'video'
  | 'audio'
  | 'code'
  | 'text'
  | 'spreadsheet'
  | 'archive'
  | 'other';

const CODE_EXTS = new Set([
  'ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs', 'py', 'rb', 'go', 'rs', 'java', 'cpp', 'c', 'h',
  'css', 'scss', 'html', 'xml', 'json', 'yaml', 'yml', 'sql', 'sh', 'bash', 'ps1', 'php', 'toml',
]);
const TEXT_EXTS = new Set(['txt', 'md', 'markdown', 'log', 'env', 'gitignore', 'ini']);
const IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'avif', 'ico']);
const VIDEO_EXTS = new Set(['mp4', 'webm', 'mov', 'ogg', 'mkv']);
const AUDIO_EXTS = new Set(['mp3', 'wav', 'ogg', 'flac', 'aac', 'm4a']);
const SHEET_EXTS = new Set(['csv', 'xlsx', 'xls', 'tsv']);
const ARCHIVE_EXTS = new Set(['zip', 'tar', 'gz', 'rar', '7z']);

export function getFileCategory(item: Pick<DriveItem, 'type' | 'mimeType' | 'extension'>): FileCategory {
  if (item.type === 'folder') return 'folder';
  const ext = (item.extension || '').toLowerCase();
  const mime = (item.mimeType || '').toLowerCase();

  if (IMAGE_EXTS.has(ext) || mime.startsWith('image/')) return 'image';
  if (ext === 'pdf' || mime === 'application/pdf') return 'pdf';
  if (VIDEO_EXTS.has(ext) || mime.startsWith('video/')) return 'video';
  if (AUDIO_EXTS.has(ext) || mime.startsWith('audio/')) return 'audio';
  if (CODE_EXTS.has(ext)) return 'code';
  if (SHEET_EXTS.has(ext) || mime === 'text/csv') return 'spreadsheet';
  if (TEXT_EXTS.has(ext) || mime.startsWith('text/')) return 'text';
  if (ARCHIVE_EXTS.has(ext)) return 'archive';
  return 'other';
}

export function getHumanTypeLabel(item: Pick<DriveItem, 'type' | 'mimeType' | 'extension'>): string {
  if (item.type === 'folder') return 'Folder';
  const ext = item.extension?.toUpperCase();
  const cat = getFileCategory(item);
  if (cat === 'image') return ext ? `${ext} Image` : 'Image';
  if (cat === 'pdf') return 'PDF Document';
  if (cat === 'video') return ext ? `${ext} Video` : 'Video';
  if (cat === 'audio') return ext ? `${ext} Audio` : 'Audio';
  if (cat === 'code') return ext ? `${ext} Source` : 'Code File';
  if (cat === 'spreadsheet') return ext ? `${ext} Sheet` : 'Spreadsheet';
  if (cat === 'text') return ext === 'MD' ? 'Markdown' : 'Text File';
  if (cat === 'archive') return ext ? `${ext} Archive` : 'Archive';
  return ext ? `${ext} File` : 'File';
}

export function getHighlightLanguage(ext: string | null | undefined): string | undefined {
  if (!ext) return undefined;
  const map: Record<string, string> = {
    ts: 'typescript',
    tsx: 'typescript',
    js: 'javascript',
    jsx: 'javascript',
    mjs: 'javascript',
    py: 'python',
    json: 'json',
    md: 'markdown',
    markdown: 'markdown',
    css: 'css',
    scss: 'scss',
    html: 'xml',
    xml: 'xml',
    sql: 'sql',
    sh: 'bash',
    bash: 'bash',
    yml: 'yaml',
    yaml: 'yaml',
    go: 'go',
    rs: 'rust',
    java: 'java',
  };
  return map[ext.toLowerCase()];
}

export function buildFolderPathString(
  folderId: string | null,
  folders: Array<{ id: string; parentId: string | null; name: string }>
): string {
  if (!folderId) return 'My Drive';
  const map = new Map(folders.map((f) => [f.id, f]));
  const parts: string[] = [];
  let cur: string | null = folderId;
  let guard = 0;
  while (cur && guard < 20) {
    const node = map.get(cur);
    if (!node) break;
    parts.unshift(node.name);
    cur = node.parentId;
    guard++;
  }
  return ['My Drive', ...parts].join(' / ');
}
