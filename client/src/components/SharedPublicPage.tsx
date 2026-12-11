import { useEffect, useState } from 'react';
import { Cloud, Download, ArrowLeft, ShieldCheck, AlertCircle } from 'lucide-react';
import { getPublicShareContentUrl, sharesApi } from '../api/client';
import type { DriveItem, SharePermission } from '../types';
import { formatBytes, formatFullDate, getFileCategory, getHumanTypeLabel } from '../utils/format';
import { FileIcon } from './FileIcon';

interface SharedPublicPageProps {
  shareToken: string;
}

export function SharedPublicPage({ shareToken }: SharedPublicPageProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<{
    permission: SharePermission;
    ownerName: string;
    item: Pick<DriveItem, 'id' | 'name' | 'type' | 'mimeType' | 'extension' | 'size' | 'updatedAt'>;
  } | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    sharesApi
      .getPublic(shareToken)
      .then((res) => setData(res))
      .catch((err) => {
        setError(err?.response?.data?.error || 'Shared link is invalid or expired.');
      })
      .finally(() => setLoading(false));
  }, [shareToken]);

  const category = data ? getFileCategory({ ...data.item }) : 'other';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
      <header className="h-16 px-6 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-cyan-500 flex items-center justify-center">
            <Cloud className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-slate-900 dark:text-white">AeroDrive Shared</span>
        </div>

        <a
          href="#/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to AeroDrive
        </a>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        {loading ? (
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 animate-pulse space-y-4">
            <div className="h-6 bg-slate-200 dark:bg-slate-800 rounded w-1/3" />
            <div className="h-56 bg-slate-200 dark:bg-slate-800 rounded-xl" />
          </div>
        ) : error || !data ? (
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
            <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
            <h1 className="text-lg font-semibold text-slate-900 dark:text-white">
              Link Unavailable
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">{error}</p>
          </div>
        ) : (
          <div className="w-full max-w-3xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3 min-w-0">
                <FileIcon item={data.item} />
                <div className="min-w-0">
                  <h1 className="text-base font-semibold text-slate-900 dark:text-white truncate">
                    {data.item.name}
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Shared by {data.ownerName} · {getHumanTypeLabel(data.item)}
                    {data.item.type === 'file' ? ` · ${formatBytes(data.item.size)}` : ''} · Updated{' '}
                    {formatFullDate(data.item.updatedAt)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 capitalize">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {data.permission}
                </span>

                {data.item.type === 'file' && (
                  <a
                    href={getPublicShareContentUrl(shareToken, true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </a>
                )}
              </div>
            </div>

            <div className="p-6 bg-slate-50/70 dark:bg-slate-950/40 flex items-center justify-center min-h-[260px]">
              {data.item.type === 'folder' ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Shared folder access ({data.permission} permission enabled).
                </p>
              ) : category === 'image' ? (
                <img
                  src={getPublicShareContentUrl(shareToken, false)}
                  alt={data.item.name}
                  className="max-h-[60vh] rounded-xl object-contain"
                />
              ) : category === 'pdf' ? (
                <iframe
                  src={getPublicShareContentUrl(shareToken, false)}
                  title={data.item.name}
                  className="w-full h-[60vh] rounded-xl border border-slate-200 dark:border-slate-800 bg-white"
                />
              ) : category === 'audio' ? (
                <audio src={getPublicShareContentUrl(shareToken, false)} controls className="w-full max-w-md" />
              ) : category === 'video' ? (
                <video
                  src={getPublicShareContentUrl(shareToken, false)}
                  controls
                  className="w-full max-h-[60vh] rounded-xl"
                />
              ) : (
                <div className="text-center space-y-2">
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    Ready to download &ldquo;{data.item.name}&rdquo;
                  </p>
                  <a
                    href={getPublicShareContentUrl(shareToken, true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download File
                  </a>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
