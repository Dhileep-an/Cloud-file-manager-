import { useEffect, useRef } from 'react';
import {
  Eye,
  FolderOpen,
  Download,
  Share2,
  Star,
  Pencil,
  FolderInput,
  Info,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import type { DriveItem } from '../types';

export interface ContextMenuState {
  item: DriveItem;
  x: number;
  y: number;
}

interface ContextMenuProps {
  menu: ContextMenuState | null;
  onClose: () => void;
  onOpen: (item: DriveItem) => void;
  onDetails: (item: DriveItem) => void;
  onShare: (item: DriveItem) => void;
  onDownload: (item: DriveItem) => void;
  onToggleStar: (item: DriveItem) => void;
  onRename: (item: DriveItem) => void;
  onMove: (item: DriveItem) => void;
  onTrash: (item: DriveItem) => void;
  onRestore: (item: DriveItem) => void;
  onPermanentDelete: (item: DriveItem) => void;
}

export function ContextMenu({
  menu,
  onClose,
  onOpen,
  onDetails,
  onShare,
  onDownload,
  onToggleStar,
  onRename,
  onMove,
  onTrash,
  onRestore,
  onPermanentDelete,
}: ContextMenuProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    function handleOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menu, onClose]);

  if (!menu) return null;

  const { item, x, y } = menu;
  const menuWidth = 210;
  const menuHeight = item.isTrashed ? 105 : 320;
  const left = Math.min(x, window.innerWidth - menuWidth - 12);
  const top = Math.min(y, window.innerHeight - menuHeight - 12);

  const action = (fn: () => void) => {
    onClose();
    fn();
  };

  return (
    <div
      ref={ref}
      style={{ left: Math.max(12, left), top: Math.max(12, top) }}
      className="fixed z-50 w-[210px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-2xl shadow-slate-900/15 dark:shadow-black/50 p-1.5 animate-fade-in"
    >
      {item.isTrashed ? (
        <>
          <button
            type="button"
            onClick={() => action(() => onRestore(item))}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70"
          >
            <RotateCcw className="w-4 h-4 text-emerald-500" />
            Restore
          </button>
          <button
            type="button"
            onClick={() => action(() => onPermanentDelete(item))}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50"
          >
            <Trash2 className="w-4 h-4" />
            Delete Permanently
          </button>
        </>
      ) : (
        <>
          <button
            type="button"
            onClick={() => action(() => onOpen(item))}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70"
          >
            {item.type === 'folder' ? (
              <FolderOpen className="w-4 h-4 text-blue-500" />
            ) : (
              <Eye className="w-4 h-4 text-blue-500" />
            )}
            {item.type === 'folder' ? 'Open Folder' : 'Preview'}
          </button>

          <button
            type="button"
            onClick={() => action(() => onDetails(item))}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70"
          >
            <Info className="w-4 h-4 text-slate-400" />
            Details & Info
          </button>

          <button
            type="button"
            onClick={() => action(() => onShare(item))}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70"
          >
            <Share2 className="w-4 h-4 text-violet-500" />
            Share Link
          </button>

          {item.type === 'file' && (
            <button
              type="button"
              onClick={() => action(() => onDownload(item))}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70"
            >
              <Download className="w-4 h-4 text-emerald-500" />
              Download
            </button>
          )}

          <div className="my-1 border-t border-slate-100 dark:border-slate-700/80" />

          <button
            type="button"
            onClick={() => action(() => onToggleStar(item))}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70"
          >
            <Star
              className={`w-4 h-4 ${
                item.isStarred ? 'text-amber-500 fill-amber-500' : 'text-slate-400'
              }`}
            />
            {item.isStarred ? 'Remove Star' : 'Add to Starred'}
          </button>

          <button
            type="button"
            onClick={() => action(() => onRename(item))}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70"
          >
            <Pencil className="w-4 h-4 text-slate-400" />
            Rename
          </button>

          <button
            type="button"
            onClick={() => action(() => onMove(item))}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70"
          >
            <FolderInput className="w-4 h-4 text-slate-400" />
            Move to Folder
          </button>

          <div className="my-1 border-t border-slate-100 dark:border-slate-700/80" />

          <button
            type="button"
            onClick={() => action(() => onTrash(item))}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50"
          >
            <Trash2 className="w-4 h-4" />
            Move to Trash
          </button>
        </>
      )}
    </div>
  );
}
