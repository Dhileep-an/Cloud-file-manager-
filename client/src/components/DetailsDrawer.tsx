import { useEffect, useState } from 'react';
import {
  X,
  Eye,
  Download,
  Share2,
  Star,
  Copy,
  Check,
  Globe,
  Folder,
} from 'lucide-react';
import type { Breadcrumb, DriveItem, SharePermission } from '../types';
import { formatBytes, formatFullDate, getFileCategory, getHumanTypeLabel } from '../utils/format';
import { FileIcon } from './FileIcon';
import { itemsApi, sharesApi } from '../api/client';

interface DetailsDrawerProps {
  item: DriveItem | null;
  onClose: () => void;
  onOpenPreview: (item: DriveItem) => void;
  onDownload: (item: DriveItem) => void;
  onToggleStar: (item: DriveItem) => void;
  onOpenShareModal: (item: DriveItem) => void;
  onShareUpdated: () => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export function DetailsDrawer({
  item,
  onClose,
  onOpenPreview,
  onDownload,
  onToggleStar,
  onOpenShareModal,
  onShareUpdated,
  onNotify,
}: DetailsDrawerProps) {
  const [breadcrumbs, setBreadcrumbs] = useState<Breadcrumb[]>([]);
  const [copied, setCopied] = useState(false);
  const [savingShare, setSavingShare] = useState(false);

  useEffect(() => {
    if (!item) return;
    let cancelled = false;
    itemsApi
      .getDetails(item.id)
      .then((res) => {
        if (!cancelled) setBreadcrumbs(res.breadcrumbs);
      })
      .catch(() => {
        if (!cancelled) setBreadcrumbs([]);
      });
    return () => {
      cancelled = true;
    };
  }, [item]);

  if (!item) return null;

  const isImage = getFileCategory(item) === 'image';
  const shareUrl = item.shareToken
    ? `${window.location.origin}/#/shared/${item.shareToken}`
    : null;
  const locationPath =
    breadcrumbs.length > 0 ? `My Drive / ${breadcrumbs.map((b) => b.name).join(' / ')}` : 'My Drive';

  async function handleQuickPermission(permission: SharePermission) {
    if (!item) return;
    setSavingShare(true);
    try {
      await sharesApi.upsert(item.id, { permission, enabled: true });
      onShareUpdated();
      onNotify('success', `Link permission set to ${permission === 'editor' ? 'Editor' : 'Viewer'}`);
    } catch {
      onNotify('error', 'Failed to update share permission');
    } finally {
      setSavingShare(false);
    }
  }

  async function handleCopy() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      onNotify('success', 'Share link copied to clipboard');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('error', 'Could not copy link');
    }
  }

  return (
    <aside className="w-full sm:w-84 lg:w-88 shrink-0 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col h-full animate-slide-in-right overflow-y-auto">
      <div className="h-14 px-4 flex items-center justify-between border-b border-slate-100 dark:border-slate-800 shrink-0">
        <span className="text-sm font-semibold text-slate-900 dark:text-white">Item Details</span>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Close details"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-5 space-y-6">
        {/* Thumbnail / Icon Header */}
        <div className="flex flex-col items-center text-center gap-3">
          {isImage ? (
            <div className="w-full h-44 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800">
              <FileIcon item={item} showThumbnail />
            </div>
          ) : (
            <FileIcon item={item} size="lg" />
          )}
          <div className="w-full">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white break-words">
              {item.name}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {getHumanTypeLabel(item)}
              {item.type === 'file' ? ` · ${formatBytes(item.size)}` : ''}
            </p>
          </div>
        </div>

        {/* Quick Actions */}
        {!item.isTrashed && (
          <div className="grid grid-cols-3 gap-2">
            {item.type === 'file' && (
              <button
                type="button"
                onClick={() => onOpenPreview(item)}
                className="flex flex-col items-center gap-1 py-2.5 px-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
              >
                <Eye className="w-4 h-4 text-blue-500" />
                Preview
              </button>
            )}
            {item.type === 'file' && (
              <button
                type="button"
                onClick={() => onDownload(item)}
                className="flex flex-col items-center gap-1 py-2.5 px-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
              >
                <Download className="w-4 h-4 text-emerald-500" />
                Download
              </button>
            )}
            <button
              type="button"
              onClick={() => onToggleStar(item)}
              className="flex flex-col items-center gap-1 py-2.5 px-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
            >
              <Star
                className={`w-4 h-4 ${
                  item.isStarred ? 'text-amber-500 fill-amber-500' : 'text-slate-400'
                }`}
              />
              {item.isStarred ? 'Starred' : 'Star'}
            </button>
            {item.type === 'folder' && (
              <button
                type="button"
                onClick={() => onOpenShareModal(item)}
                className="col-span-2 flex flex-col items-center gap-1 py-2.5 px-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
              >
                <Share2 className="w-4 h-4 text-violet-500" />
                Share Folder
              </button>
            )}
          </div>
        )}

        {/* Metadata Table */}
        <div className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Properties
          </h4>
          <dl className="space-y-2.5 text-xs">
            <div className="flex items-start justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">Location</dt>
              <dd className="text-slate-800 dark:text-slate-200 font-medium text-right inline-flex items-center gap-1 max-w-[65%] break-words">
                <Folder className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                <span>{locationPath}</span>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">Type</dt>
              <dd className="text-slate-800 dark:text-slate-200 font-medium">
                {getHumanTypeLabel(item)}
              </dd>
            </div>
            {item.type === 'file' && (
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Size</dt>
                <dd className="text-slate-800 dark:text-slate-200 font-medium">
                  {formatBytes(item.size)}
                </dd>
              </div>
            )}
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">Modified</dt>
              <dd className="text-slate-800 dark:text-slate-200 font-medium">
                {formatFullDate(item.updatedAt)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">Created</dt>
              <dd className="text-slate-800 dark:text-slate-200 font-medium">
                {formatFullDate(item.createdAt)}
              </dd>
            </div>
          </dl>
        </div>

        {/* Share Quick Panel */}
        {!item.isTrashed && (
          <div className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Link Sharing
              </h4>
              <button
                type="button"
                onClick={() => onOpenShareModal(item)}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                Manage
              </button>
            </div>

            {item.shareEnabled && shareUrl ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400">
                    <Globe className="w-3.5 h-3.5" />
                    Link active
                  </span>
                  <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                    <button
                      type="button"
                      disabled={savingShare}
                      onClick={() => handleQuickPermission('viewer')}
                      className={`px-2 py-0.5 text-[11px] font-medium ${
                        item.sharePermission === 'viewer'
                          ? 'bg-blue-600 text-white'
                          : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Viewer
                    </button>
                    <button
                      type="button"
                      disabled={savingShare}
                      onClick={() => handleQuickPermission('editor')}
                      className={`px-2 py-0.5 text-[11px] font-medium ${
                        item.sharePermission === 'editor'
                          ? 'bg-blue-600 text-white'
                          : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Editor
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    readOnly
                    value={shareUrl}
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] text-slate-600 dark:text-slate-300"
                  />
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="p-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white shrink-0"
                    title="Copy Link"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onOpenShareModal(item)}
                className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
              >
                <Share2 className="w-3.5 h-3.5" />
                Create Shareable Link
              </button>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
