import { useEffect, useState } from 'react';
import { X, Link2, Copy, Check, Globe, Shield, ExternalLink, Trash2 } from 'lucide-react';
import type { DriveItem, SharePermission } from '../types';
import { sharesApi } from '../api/client';

interface ShareModalProps {
  item: DriveItem | null;
  onClose: () => void;
  onUpdated: () => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export function ShareModal({ item, onClose, onUpdated, onNotify }: ShareModalProps) {
  const [permission, setPermission] = useState<SharePermission>('viewer');
  const [shareToken, setShareToken] = useState<string | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!item) return;
    setPermission(item.sharePermission || 'viewer');
    setShareToken(item.shareToken);
    setEnabled(Boolean(item.shareToken && item.shareEnabled));
  }, [item]);

  if (!item) return null;

  const shareUrl = shareToken ? `${window.location.origin}/#/shared/${shareToken}` : '';

  async function handleGenerateOrUpdate(nextPermission: SharePermission) {
    if (!item) return;
    setLoading(true);
    try {
      const share = await sharesApi.upsert(item.id, { permission: nextPermission, enabled: true });
      setShareToken(share.token);
      setPermission(share.permission);
      setEnabled(share.enabled);
      onUpdated();
      onNotify(
        'success',
        shareToken ? 'Share permissions updated' : 'Shareable link generated',
        `Access set to ${nextPermission === 'editor' ? 'Editor' : 'Viewer'}`
      );
    } catch {
      onNotify('error', 'Failed to update share settings');
    } finally {
      setLoading(false);
    }
  }

  async function handleRevoke() {
    if (!item) return;
    setLoading(true);
    try {
      await sharesApi.revoke(item.id);
      setShareToken(null);
      setEnabled(false);
      onUpdated();
      onNotify('info', 'Share link revoked');
    } catch {
      onNotify('error', 'Failed to revoke share link');
    } finally {
      setLoading(false);
    }
  }

  async function handleCopyLink() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      onNotify('success', 'Link copied to clipboard');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('error', 'Could not copy to clipboard');
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl p-6 animate-fade-in">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
              <Link2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white truncate">
                Share &ldquo;{item.name}&rdquo;
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manage link access and permissions
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Permission selector */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Globe className="w-4 h-4 text-blue-500 shrink-0" />
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  Anyone with the link
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {permission === 'editor'
                    ? 'Can view, download, and collaborate'
                    : 'Can view and download only'}
                </p>
              </div>
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5">
              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  enabled ? handleGenerateOrUpdate('viewer') : setPermission('viewer')
                }
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  permission === 'viewer'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                Viewer
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  enabled ? handleGenerateOrUpdate('editor') : setPermission('editor')
                }
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                  permission === 'editor'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                Editor
              </button>
            </div>
          </div>

          {enabled && shareToken ? (
            <div className="space-y-3 pt-2 border-t border-slate-200/80 dark:border-slate-700/80">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-700 dark:text-slate-200"
                />
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shrink-0 transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy Link'}
                </button>
              </div>

              <div className="flex items-center justify-between text-xs">
                <a
                  href={`#/shared/${shareToken}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline font-medium"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open shared view
                </a>

                <button
                  type="button"
                  disabled={loading}
                  onClick={handleRevoke}
                  className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 hover:underline font-medium"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Revoke link
                </button>
              </div>
            </div>
          ) : (
            <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <Shield className="w-3.5 h-3.5" />
                Private — only you can access
              </span>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleGenerateOrUpdate(permission)}
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors disabled:opacity-50"
              >
                {loading ? 'Generating...' : 'Generate Share Link'}
              </button>
            </div>
          )}
        </div>

        <div className="flex justify-end mt-5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
