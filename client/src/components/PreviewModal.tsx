import { useEffect, useMemo, useState } from 'react';
import hljs from 'highlight.js';
import {
  X,
  Download,
  Share2,
  Star,
  Info,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  FileWarning,
} from 'lucide-react';
import type { DriveItem } from '../types';
import { getItemContentUrl, itemsApi } from '../api/client';
import {
  formatBytes,
  getFileCategory,
  getHighlightLanguage,
  getHumanTypeLabel,
} from '../utils/format';

interface PreviewModalProps {
  item: DriveItem | null;
  allFiles: DriveItem[];
  onSelectItem: (item: DriveItem) => void;
  onClose: () => void;
  onDownload: (item: DriveItem) => void;
  onToggleStar: (item: DriveItem) => void;
  onShare: (item: DriveItem) => void;
  onOpenDetails: (item: DriveItem) => void;
}

export function PreviewModal({
  item,
  allFiles,
  onSelectItem,
  onClose,
  onDownload,
  onToggleStar,
  onShare,
  onOpenDetails,
}: PreviewModalProps) {
  const [textContent, setTextContent] = useState<string | null>(null);
  const [loadingText, setLoadingText] = useState(false);
  const [textError, setTextError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const category = item ? getFileCategory(item) : 'other';
  const isTextLike = category === 'code' || category === 'text' || category === 'spreadsheet';

  useEffect(() => {
    if (!item || !isTextLike) {
      setTextContent(null);
      setTextError(null);
      return;
    }
    let cancelled = false;
    setLoadingText(true);
    setTextError(null);
    itemsApi
      .getTextContent(item.id)
      .then((content) => {
        if (!cancelled) setTextContent(content);
      })
      .catch((err) => {
        if (!cancelled) {
          setTextError(err?.response?.data?.error || 'Could not load text preview');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingText(false);
      });

    return () => {
      cancelled = true;
    };
  }, [item, isTextLike]);

  useEffect(() => {
    if (!item) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [item, onClose]);

  const highlightedHtml = useMemo(() => {
    if (!item || textContent == null) return '';
    const lang = getHighlightLanguage(item.extension);
    try {
      if (lang && hljs.getLanguage(lang)) {
        return hljs.highlight(textContent, { language: lang }).value;
      }
      return hljs.highlightAuto(textContent).value;
    } catch {
      return textContent
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    }
  }, [item, textContent]);

  if (!item) return null;

  const currentIdx = allFiles.findIndex((f) => f.id === item.id);
  const prevFile = currentIdx > 0 ? allFiles[currentIdx - 1] : null;
  const nextFile = currentIdx >= 0 && currentIdx < allFiles.length - 1 ? allFiles[currentIdx + 1] : null;
  const contentUrl = getItemContentUrl(item.id, false);

  async function handleCopyCode() {
    if (!textContent) return;
    await navigator.clipboard.writeText(textContent);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950/85 backdrop-blur-sm animate-fade-in">
      {/* Header Toolbar */}
      <div className="h-14 px-4 sm:px-6 flex items-center justify-between gap-3 border-b border-white/10 bg-slate-900/90 text-white shrink-0">
        <div className="min-w-0 flex items-center gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold truncate">{item.name}</h2>
            <p className="text-[11px] text-slate-400">
              {getHumanTypeLabel(item)} · {formatBytes(item.size)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {isTextLike && textContent != null && (
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/10 hover:bg-white/15 transition-colors"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{copiedCode ? 'Copied' : 'Copy Text'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onToggleStar(item)}
            className="p-2 rounded-lg hover:bg-white/10 transition-colors"
            title={item.isStarred ? 'Remove Star' : 'Star'}
          >
            <Star
              className={`w-4 h-4 ${item.isStarred ? 'text-amber-400 fill-amber-400' : 'text-slate-300'}`}
            />
          </button>
          <button
            type="button"
            onClick={() => onShare(item)}
            className="p-2 rounded-lg hover:bg-white/10 transition-colors"
            title="Share Link"
          >
            <Share2 className="w-4 h-4 text-slate-300" />
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenDetails(item);
              onClose();
            }}
            className="p-2 rounded-lg hover:bg-white/10 transition-colors"
            title="Details"
          >
            <Info className="w-4 h-4 text-slate-300" />
          </button>
          <button
            type="button"
            onClick={() => onDownload(item)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold transition-colors ml-1"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Download</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white ml-1"
            aria-label="Close preview"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Preview Body */}
      <div className="flex-1 relative flex items-center justify-center p-4 sm:p-8 overflow-auto">
        {prevFile && (
          <button
            type="button"
            onClick={() => onSelectItem(prevFile)}
            className="hidden md:flex fixed left-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-slate-900/80 border border-white/15 text-white items-center justify-center hover:bg-slate-800 transition-colors"
            title={`Previous: ${prevFile.name}`}
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}
        {nextFile && (
          <button
            type="button"
            onClick={() => onSelectItem(nextFile)}
            className="hidden md:flex fixed right-4 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-slate-900/80 border border-white/15 text-white items-center justify-center hover:bg-slate-800 transition-colors"
            title={`Next: ${nextFile.name}`}
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}

        {category === 'image' && (
          <div className="max-w-5xl max-h-full flex items-center justify-center rounded-2xl overflow-hidden bg-slate-900/60 border border-white/10 p-2 shadow-2xl">
            <img
              src={contentUrl}
              alt={item.name}
              className="max-w-full max-h-[78vh] object-contain rounded-xl"
            />
          </div>
        )}

        {category === 'pdf' && (
          <div className="w-full max-w-5xl h-[80vh] rounded-2xl overflow-hidden border border-white/10 bg-white shadow-2xl">
            <iframe src={contentUrl} title={item.name} className="w-full h-full border-0" />
          </div>
        )}

        {category === 'video' && (
          <div className="w-full max-w-4xl rounded-2xl overflow-hidden border border-white/10 bg-black shadow-2xl">
            <video src={contentUrl} controls autoPlay className="w-full max-h-[78vh]" />
          </div>
        )}

        {category === 'audio' && (
          <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-slate-900 p-8 text-center space-y-5 shadow-2xl">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center font-bold text-lg">
              AUDIO
            </div>
            <div>
              <h3 className="text-base font-semibold text-white truncate">{item.name}</h3>
              <p className="text-xs text-slate-400 mt-1">{formatBytes(item.size)}</p>
            </div>
            <audio src={contentUrl} controls className="w-full" />
          </div>
        )}

        {isTextLike && (
          <div className="w-full max-w-4xl max-h-[80vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60">
              <span className="font-mono">{item.name}</span>
              <span className="uppercase">{item.extension || 'text'}</span>
            </div>
            <div className="flex-1 overflow-auto p-5 font-mono text-[13px] leading-relaxed">
              {loadingText ? (
                <div className="space-y-2 animate-pulse">
                  <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-3/4" />
                  <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-1/2" />
                  <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-5/6" />
                </div>
              ) : textError ? (
                <p className="text-rose-500 text-sm">{textError}</p>
              ) : (
                <pre className="whitespace-pre-wrap break-words">
                  <code
                    className="hljs"
                    dangerouslySetInnerHTML={{ __html: highlightedHtml }}
                  />
                </pre>
              )}
            </div>
          </div>
        )}

        {category !== 'image' &&
          category !== 'pdf' &&
          category !== 'video' &&
          category !== 'audio' &&
          !isTextLike && (
            <div className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 p-8 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-800 text-slate-300 flex items-center justify-center">
                <FileWarning className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-white">No inline preview available</h3>
                <p className="text-xs text-slate-400 mt-1">
                  Download &ldquo;{item.name}&rdquo; to open it locally.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onDownload(item)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold"
              >
                <Download className="w-4 h-4" />
                Download ({formatBytes(item.size)})
              </button>
            </div>
          )}
      </div>
    </div>
  );
}
