import { useRef, useState } from 'react';
import {
  MoreVertical,
  Star,
  UploadCloud,
  FolderOpen,
  Link2,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { DriveItem, Section, SortDirection, SortField, ViewMode } from '../types';
import { formatBytes, formatDate, getFileCategory, getHumanTypeLabel } from '../utils/format';
import { FileIcon } from './FileIcon';

interface FileBrowserProps {
  items: DriveItem[];
  loading: boolean;
  section: Section;
  search: string;
  viewMode: ViewMode;
  sortBy: SortField;
  sortDir: SortDirection;
  selectedId: string | null;
  canUploadHere: boolean;
  onSortColumn: (field: SortField) => void;
  onSelect: (item: DriveItem) => void;
  onOpen: (item: DriveItem) => void;
  onContextMenu: (item: DriveItem, x: number, y: number) => void;
  onToggleStar: (item: DriveItem) => void;
  onUploadFiles: (files: FileList | File[]) => void;
  onRestore: (item: DriveItem) => void;
  onPermanentDelete: (item: DriveItem) => void;
}

export function FileBrowser({
  items,
  loading,
  section,
  search,
  viewMode,
  sortBy,
  sortDir,
  selectedId,
  canUploadHere,
  onSortColumn,
  onSelect,
  onOpen,
  onContextMenu,
  onToggleStar,
  onUploadFiles,
  onRestore,
  onPermanentDelete,
}: FileBrowserProps) {
  const [isDragging, setIsDragging] = useState(false);
  const dragCounter = useRef(0);
  const dropInputRef = useRef<HTMLInputElement>(null);

  function handleDragEnter(e: React.DragEvent) {
    if (!canUploadHere) return;
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    dragCounter.current += 1;
    setIsDragging(true);
  }

  function handleDragOver(e: React.DragEvent) {
    if (!canUploadHere) return;
    if (!e.dataTransfer?.types?.includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  }

  function handleDragLeave(e: React.DragEvent) {
    if (!canUploadHere) return;
    e.preventDefault();
    dragCounter.current = Math.max(0, dragCounter.current - 1);
    if (dragCounter.current === 0) {
      setIsDragging(false);
    }
  }

  function handleDrop(e: React.DragEvent) {
    if (!canUploadHere) return;
    e.preventDefault();
    dragCounter.current = 0;
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onUploadFiles(e.dataTransfer.files);
    }
  }

  function openMenuFromButton(e: React.MouseEvent, item: DriveItem) {
    e.stopPropagation();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    onContextMenu(item, rect.right - 190, rect.bottom + 6);
  }

  const folders = items.filter((i) => i.type === 'folder');
  const files = items.filter((i) => i.type === 'file');

  return (
    <div
      className="relative flex-1 flex flex-col min-h-0"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Full-pane Drag & Drop Overlay */}
      {isDragging && canUploadHere && (
        <div className="absolute inset-0 z-30 rounded-2xl border-2 border-dashed border-blue-500 bg-blue-500/10 backdrop-blur-xs flex flex-col items-center justify-center p-6 pointer-events-none animate-fade-in">
          <div className="w-16 h-16 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-lg mb-3">
            <UploadCloud className="w-8 h-8" />
          </div>
          <p className="text-base font-semibold text-blue-700 dark:text-blue-300">
            Drop files here to upload
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
            Files will be uploaded into the current folder
          </p>
        </div>
      )}

      {/* Subtle Drag-and-Drop Upload Strip in My Drive */}
      {canUploadHere && (
        <div className="mb-5">
          <input
            ref={dropInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onUploadFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />
          <button
            type="button"
            onClick={() => dropInputRef.current?.click()}
            className="w-full rounded-2xl border border-dashed border-slate-300 dark:border-slate-700/90 hover:border-blue-500 dark:hover:border-blue-500 bg-white/60 dark:bg-slate-900/50 hover:bg-blue-50/40 dark:hover:bg-blue-950/20 px-4 py-3 flex items-center justify-center gap-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 transition-all group"
          >
            <UploadCloud className="w-4 h-4 text-blue-500 group-hover:scale-110 transition-transform" />
            <span>
              Drag &amp; drop files anywhere here, or{' '}
              <span className="font-semibold text-blue-600 dark:text-blue-400 underline underline-offset-2">
                browse from your device
              </span>
            </span>
          </button>
        </div>
      )}

      {/* Skeleton Loading State */}
      {loading ? (
        viewMode === 'grid' ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
            {Array.from({ length: 10 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-3 animate-pulse"
              >
                <div className="h-24 rounded-xl bg-slate-200/80 dark:bg-slate-800" />
                <div className="h-3.5 rounded bg-slate-200/80 dark:bg-slate-800 w-3/4" />
                <div className="h-3 rounded bg-slate-100 dark:bg-slate-800/60 w-1/2" />
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden animate-pulse">
            {Array.from({ length: 7 }).map((_, idx) => (
              <div
                key={idx}
                className="flex items-center gap-4 px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 last:border-0"
              >
                <div className="w-8 h-8 rounded-lg bg-slate-200 dark:bg-slate-800" />
                <div className="h-3.5 rounded bg-slate-200 dark:bg-slate-800 flex-1 max-w-xs" />
                <div className="h-3 rounded bg-slate-100 dark:bg-slate-800/70 w-20 hidden sm:block" />
                <div className="h-3 rounded bg-slate-100 dark:bg-slate-800/70 w-16 hidden md:block" />
              </div>
            ))}
          </div>
        )
      ) : items.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-16 text-center">
          <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800/80 text-slate-400 flex items-center justify-center mb-4">
            <FolderOpen className="w-8 h-8" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            {search.trim()
              ? 'No matching files or folders'
              : section === 'starred'
                ? 'No starred items yet'
                : section === 'trash'
                  ? 'Trash is empty'
                  : section === 'recent'
                    ? 'No recent activity'
                    : 'This folder is empty'}
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
            {search.trim()
              ? 'Try a different keyword or clear the search filter.'
              : section === 'drive'
                ? 'Drop files here or create a new folder to get started.'
                : section === 'starred'
                  ? 'Star important files or folders to access them quickly.'
                  : section === 'trash'
                    ? 'Items moved to Trash will appear here until deleted permanently.'
                    : 'Files you upload or open will show up here.'}
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="space-y-6 pb-8">
          {/* Folders Grid */}
          {folders.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 px-0.5">
                Folders ({folders.length})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3">
                {folders.map((item) => {
                  const selected = selectedId === item.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => onSelect(item)}
                      onDoubleClick={() => onOpen(item)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        onSelect(item);
                        onContextMenu(item, e.clientX, e.clientY);
                      }}
                      className={`group relative flex items-center justify-between gap-2.5 px-3.5 py-3 rounded-2xl border cursor-pointer transition-all select-none ${
                        selected
                          ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-500/10 ring-2 ring-blue-500/20'
                          : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-sm'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <FileIcon item={item} />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {item.name}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {formatDate(item.updatedAt)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        {!item.isTrashed && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleStar(item);
                            }}
                            className={`p-1 rounded-lg transition-opacity ${
                              item.isStarred
                                ? 'opacity-100 text-amber-500'
                                : 'opacity-0 group-hover:opacity-100 text-slate-400 hover:text-amber-500'
                            }`}
                            aria-label={item.isStarred ? 'Unstar' : 'Star'}
                          >
                            <Star className={`w-3.5 h-3.5 ${item.isStarred ? 'fill-amber-500' : ''}`} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => openMenuFromButton(e, item)}
                          className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                          aria-label={`Actions for ${item.name}`}
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Files Grid */}
          {files.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 px-0.5">
                Files ({files.length})
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3.5">
                {files.map((item) => {
                  const selected = selectedId === item.id;
                  const isImage = getFileCategory(item) === 'image';
                  return (
                    <div
                      key={item.id}
                      onClick={() => onSelect(item)}
                      onDoubleClick={() => onOpen(item)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        onSelect(item);
                        onContextMenu(item, e.clientX, e.clientY);
                      }}
                      className={`group relative flex flex-col rounded-2xl border overflow-hidden cursor-pointer transition-all select-none ${
                        selected
                          ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-500/10 ring-2 ring-blue-500/20'
                          : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-md hover:shadow-slate-900/5'
                      }`}
                    >
                      {/* Thumbnail / Preview Box */}
                      <div className="relative h-32 p-2.5 bg-slate-50/80 dark:bg-slate-800/40 flex items-center justify-center border-b border-slate-100 dark:border-slate-800/80">
                        {isImage ? (
                          <FileIcon item={item} showThumbnail />
                        ) : (
                          <FileIcon item={item} size="lg" />
                        )}

                        {/* Top-right badges & action trigger */}
                        <div className="absolute top-2 right-2 flex items-center gap-1">
                          {item.shareEnabled && item.shareToken && (
                            <span
                              className="w-6 h-6 rounded-lg bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-violet-500 shadow-xs"
                              title="Shared link active"
                            >
                              <Link2 className="w-3 h-3" />
                            </span>
                          )}
                          {!item.isTrashed && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleStar(item);
                              }}
                              className={`w-6 h-6 rounded-lg bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 flex items-center justify-center shadow-xs transition-opacity ${
                                item.isStarred
                                  ? 'opacity-100 text-amber-500'
                                  : 'opacity-0 group-hover:opacity-100 text-slate-400 hover:text-amber-500'
                              }`}
                              aria-label={item.isStarred ? 'Unstar' : 'Star'}
                            >
                              <Star className={`w-3 h-3 ${item.isStarred ? 'fill-amber-500' : ''}`} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => openMenuFromButton(e, item)}
                            className="w-6 h-6 rounded-lg bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-slate-800 dark:text-slate-300 dark:hover:text-white shadow-xs"
                            aria-label={`Actions for ${item.name}`}
                          >
                            <MoreVertical className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Card Footer */}
                      <div className="p-3">
                        <p
                          className="text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 truncate"
                          title={item.name}
                        >
                          {item.name}
                        </p>
                        <div className="flex items-center justify-between gap-2 mt-1 text-[11px] text-slate-400">
                          <span>{formatBytes(item.size)}</span>
                          <span>{formatDate(item.updatedAt)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      ) : (
        /* List View */
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden mb-8">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 select-none">
                  <th className="py-3 pl-4 pr-3">
                    <button
                      type="button"
                      onClick={() => onSortColumn('name')}
                      className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200"
                    >
                      Name
                      {sortBy === 'name' &&
                        (sortDir === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />)}
                    </button>
                  </th>
                  <th className="py-3 px-3 hidden sm:table-cell">
                    <button
                      type="button"
                      onClick={() => onSortColumn('updatedAt')}
                      className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200"
                    >
                      Last Modified
                      {sortBy === 'updatedAt' &&
                        (sortDir === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />)}
                    </button>
                  </th>
                  <th className="py-3 px-3 hidden md:table-cell">
                    <button
                      type="button"
                      onClick={() => onSortColumn('size')}
                      className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200"
                    >
                      Size
                      {sortBy === 'size' &&
                        (sortDir === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />)}
                    </button>
                  </th>
                  <th className="py-3 px-3 hidden lg:table-cell">
                    <button
                      type="button"
                      onClick={() => onSortColumn('type')}
                      className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-slate-200"
                    >
                      Type
                      {sortBy === 'type' &&
                        (sortDir === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />)}
                    </button>
                  </th>
                  <th className="py-3 pl-3 pr-4 text-right w-24">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {items.map((item) => {
                  const selected = selectedId === item.id;
                  return (
                    <tr
                      key={item.id}
                      onClick={() => onSelect(item)}
                      onDoubleClick={() => onOpen(item)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        onSelect(item);
                        onContextMenu(item, e.clientX, e.clientY);
                      }}
                      className={`group cursor-pointer transition-colors select-none ${
                        selected
                          ? 'bg-blue-50/70 dark:bg-blue-500/10'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <td className="py-2.5 pl-4 pr-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <FileIcon item={item} size="sm" />
                          <span className="font-medium text-slate-900 dark:text-slate-100 truncate max-w-[220px] sm:max-w-xs md:max-w-sm">
                            {item.name}
                          </span>
                          {item.shareEnabled && item.shareToken && (
                            <span title="Shared link active" className="text-violet-500 shrink-0">
                              <Link2 className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-500 dark:text-slate-400 hidden sm:table-cell whitespace-nowrap">
                        {formatDate(item.updatedAt)}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-500 dark:text-slate-400 hidden md:table-cell whitespace-nowrap">
                        {item.type === 'folder' ? '—' : formatBytes(item.size)}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-500 dark:text-slate-400 hidden lg:table-cell whitespace-nowrap">
                        {getHumanTypeLabel(item)}
                      </td>
                      <td className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {item.isTrashed ? (
                            <>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onRestore(item);
                                }}
                                title="Restore"
                                className="p-1.5 rounded-lg text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onPermanentDelete(item);
                                }}
                                title="Delete permanently"
                                className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleStar(item);
                              }}
                              className={`p-1.5 rounded-lg transition-opacity ${
                                item.isStarred
                                  ? 'opacity-100 text-amber-500'
                                  : 'opacity-0 group-hover:opacity-100 text-slate-400 hover:text-amber-500'
                              }`}
                              aria-label={item.isStarred ? 'Unstar' : 'Star'}
                            >
                              <Star className={`w-3.5 h-3.5 ${item.isStarred ? 'fill-amber-500' : ''}`} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={(e) => openMenuFromButton(e, item)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                            aria-label={`Actions for ${item.name}`}
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
