export interface User {
  id: string;
  name: string;
  email: string;
  isDemo: boolean;
  quotaBytes: number;
  usedBytes: number;
  createdAt: string;
}

export type ItemType = 'folder' | 'file';
export type SharePermission = 'viewer' | 'editor';

export interface DriveItem {
  id: string;
  userId: string;
  parentId: string | null;
  name: string;
  type: ItemType;
  mimeType: string | null;
  extension: string | null;
  size: number;
  isStarred: boolean;
  isTrashed: boolean;
  trashedAt: string | null;
  createdAt: string;
  updatedAt: string;
  lastAccessedAt: string | null;
  shareToken: string | null;
  sharePermission: SharePermission | null;
  shareEnabled: boolean;
}

export interface Breadcrumb {
  id: string;
  name: string;
}

export interface FolderNode {
  id: string;
  parentId: string | null;
  name: string;
}

export interface StorageStats {
  usedBytes: number;
  quotaBytes: number;
}

export type Section = 'drive' | 'starred' | 'recent' | 'trash';
export type ViewMode = 'grid' | 'list';
export type SortField = 'name' | 'updatedAt' | 'size' | 'type';
export type SortDirection = 'asc' | 'desc';

export interface UploadTask {
  id: string;
  fileName: string;
  size: number;
  progress: number;
  status: 'uploading' | 'done' | 'error';
  error?: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}
