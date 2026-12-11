import axios from 'axios';
import type {
  Breadcrumb,
  DriveItem,
  FolderNode,
  Section,
  SharePermission,
  SortDirection,
  SortField,
  StorageStats,
  User,
} from '../types';

const TOKEN_KEY = 'aerodrive_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null, persist = true): void {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  if (token) {
    if (persist) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      sessionStorage.setItem(TOKEN_KEY, token);
    }
  }
}

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export const api = axios.create({
  baseURL: `${API_BASE}/api`,
});

api.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function getItemContentUrl(itemId: string, download = false): string {
  const token = getStoredToken() || '';
  const params = new URLSearchParams({ token });
  if (download) params.set('download', '1');
  return `${API_BASE}/api/items/${itemId}/content?${params.toString()}`;
}

export function getPublicShareContentUrl(shareToken: string, download = false): string {
  const params = new URLSearchParams();
  if (download) params.set('download', '1');
  const qs = params.toString();
  return `${API_BASE}/api/shares/public/${shareToken}/content${qs ? `?${qs}` : ''}`;
}

export const authApi = {
  async demoLogin(): Promise<{ token: string; user: User }> {
    const { data } = await api.post('/auth/demo');
    return data;
  },
  async login(email: string, password: string): Promise<{ token: string; user: User }> {
    const { data } = await api.post('/auth/login', { email, password });
    return data;
  },
  async register(name: string, email: string, password: string): Promise<{ token: string; user: User }> {
    const { data } = await api.post('/auth/register', { name, email, password });
    return data;
  },
  async me(): Promise<{ user: User }> {
    const { data } = await api.get('/auth/me');
    return data;
  },
};

export const itemsApi = {
  async list(params: {
    section: Section;
    parentId?: string | null;
    search?: string;
    sortBy: SortField;
    sortDir: SortDirection;
  }): Promise<{ items: DriveItem[]; breadcrumbs: Breadcrumb[]; storage: StorageStats }> {
    const { data } = await api.get('/items', {
      params: {
        section: params.section,
        parentId: params.parentId || undefined,
        search: params.search || undefined,
        sortBy: params.sortBy,
        sortDir: params.sortDir,
      },
    });
    return data;
  },

  async listFolders(): Promise<FolderNode[]> {
    const { data } = await api.get('/items/folders');
    return data.folders;
  },

  async getDetails(id: string): Promise<{ item: DriveItem; breadcrumbs: Breadcrumb[] }> {
    const { data } = await api.get(`/items/${id}`);
    return data;
  },

  async createFolder(name: string, parentId: string | null): Promise<DriveItem> {
    const { data } = await api.post('/items/folders', { name, parentId });
    return data.item;
  },

  async uploadFile(
    file: File,
    parentId: string | null,
    onProgress: (percent: number) => void
  ): Promise<DriveItem[]> {
    const formData = new FormData();
    if (parentId) {
      formData.append('parentId', parentId);
    }
    formData.append('files', file);

    const { data } = await api.post('/items/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (evt) => {
        if (evt.total) {
          const pct = Math.min(100, Math.round((evt.loaded / evt.total) * 100));
          onProgress(pct);
        }
      },
    });
    return data.items;
  },

  async update(
    id: string,
    payload: { name?: string; isStarred?: boolean; parentId?: string | null }
  ): Promise<DriveItem> {
    const { data } = await api.patch(`/items/${id}`, payload);
    return data.item;
  },

  async moveToTrash(id: string): Promise<void> {
    await api.post(`/items/${id}/trash`);
  },

  async restore(id: string): Promise<void> {
    await api.post(`/items/${id}/restore`);
  },

  async permanentDelete(id: string): Promise<void> {
    await api.delete(`/items/${id}`);
  },

  async emptyTrash(): Promise<void> {
    await api.delete('/items/trash/empty');
  },

  async getTextContent(id: string): Promise<string> {
    const { data } = await api.get(`/items/${id}/text`);
    return data.content;
  },
};

export const sharesApi = {
  async upsert(
    itemId: string,
    payload: { permission: SharePermission; enabled?: boolean }
  ): Promise<{
    id: string;
    itemId: string;
    token: string;
    permission: SharePermission;
    enabled: boolean;
  }> {
    const { data } = await api.post(`/shares/items/${itemId}`, payload);
    return data.share;
  },

  async revoke(itemId: string): Promise<void> {
    await api.delete(`/shares/items/${itemId}`);
  },

  async getPublic(token: string): Promise<{
    permission: SharePermission;
    ownerName: string;
    item: Pick<DriveItem, 'id' | 'name' | 'type' | 'mimeType' | 'extension' | 'size' | 'updatedAt'>;
  }> {
    const { data } = await api.get(`/shares/public/${token}`);
    return data.share;
  },
};
