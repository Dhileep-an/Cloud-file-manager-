import { ChevronRight, HardDrive, Star, Clock, Trash2, Search } from 'lucide-react';
import type { Breadcrumb, Section } from '../types';

interface BreadcrumbsProps {
  section: Section;
  breadcrumbs: Breadcrumb[];
  search: string;
  itemCount: number;
  onNavigateFolder: (folderId: string | null) => void;
  onEmptyTrash: () => void;
}

export function Breadcrumbs({
  section,
  breadcrumbs,
  search,
  itemCount,
  onNavigateFolder,
  onEmptyTrash,
}: BreadcrumbsProps) {
  if (search.trim()) {
    return (
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-2 text-sm">
          <Search className="w-4 h-4 text-blue-500" />
          <span className="font-semibold text-slate-900 dark:text-white">
            Search results for &ldquo;{search}&rdquo;
          </span>
          <span className="text-xs px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
            {itemCount} {itemCount === 1 ? 'item' : 'items'}
          </span>
        </div>
      </div>
    );
  }

  if (section !== 'drive') {
    const meta =
      section === 'starred'
        ? { label: 'Starred', Icon: Star, color: 'text-amber-500' }
        : section === 'recent'
          ? { label: 'Recent', Icon: Clock, color: 'text-blue-500' }
          : { label: 'Trash', Icon: Trash2, color: 'text-rose-500' };
    const Icon = meta.Icon;

    return (
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-2.5">
          <Icon className={`w-5 h-5 ${meta.color}`} />
          <h1 className="text-lg font-semibold text-slate-900 dark:text-white">{meta.label}</h1>
          <span className="text-xs px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
            {itemCount} {itemCount === 1 ? 'item' : 'items'}
          </span>
        </div>

        {section === 'trash' && itemCount > 0 && (
          <button
            type="button"
            onClick={onEmptyTrash}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-800/80 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-xs font-semibold transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Empty Trash
          </button>
        )}
      </div>
    );
  }

  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1 flex-wrap text-sm">
      <button
        type="button"
        onClick={() => onNavigateFolder(null)}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition-colors ${
          breadcrumbs.length === 0
            ? 'font-semibold text-slate-900 dark:text-white bg-slate-200/60 dark:bg-slate-800'
            : 'font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
        }`}
      >
        <HardDrive className="w-4 h-4 text-blue-500" />
        <span>My Drive</span>
      </button>

      {breadcrumbs.map((crumb, idx) => {
        const isLast = idx === breadcrumbs.length - 1;
        return (
          <div key={crumb.id} className="flex items-center gap-1">
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            <button
              type="button"
              onClick={() => onNavigateFolder(crumb.id)}
              className={`px-2.5 py-1 rounded-lg max-w-[180px] truncate transition-colors ${
                isLast
                  ? 'font-semibold text-slate-900 dark:text-white bg-slate-200/60 dark:bg-slate-800'
                  : 'font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
              }`}
              title={crumb.name}
            >
              {crumb.name}
            </button>
          </div>
        );
      })}
    </nav>
  );
}
