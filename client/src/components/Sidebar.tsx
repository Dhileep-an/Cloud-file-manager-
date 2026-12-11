import { useState, useRef, useEffect } from 'react';
import {
  Cloud,
  HardDrive,
  Star,
  Clock,
  Trash2,
  Plus,
  FolderPlus,
  Upload,
  X,
} from 'lucide-react';
import type { Section, StorageStats } from '../types';
import { formatBytes } from '../utils/format';

interface SidebarProps {
  open: boolean;
  collapsed: boolean;
  onCloseMobile: () => void;
  section: Section;
  onSelectSection: (section: Section) => void;
  onNewFolder: () => void;
  onTriggerUpload: () => void;
  storage: StorageStats;
}

export function Sidebar({
  open,
  collapsed,
  onCloseMobile,
  section,
  onSelectSection,
  onNewFolder,
  onTriggerUpload,
  storage,
}: SidebarProps) {
  const [newMenuOpen, setNewMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setNewMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const navItems: Array<{ id: Section; label: string; icon: typeof HardDrive }> = [
    { id: 'drive', label: 'My Drive', icon: HardDrive },
    { id: 'starred', label: 'Starred', icon: Star },
    { id: 'recent', label: 'Recent', icon: Clock },
    { id: 'trash', label: 'Trash', icon: Trash2 },
  ];

  const usedPct =
    storage.quotaBytes > 0
      ? Math.min(100, Math.max(storage.usedBytes > 0 ? 1.5 : 0, (storage.usedBytes / storage.quotaBytes) * 100))
      : 0;

  const barColor =
    usedPct > 85 ? 'bg-rose-500' : usedPct > 65 ? 'bg-amber-500' : 'bg-blue-600 dark:bg-blue-500';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800/90 select-none">
      {/* Brand Header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-slate-100 dark:border-slate-800/70">
        <button
          type="button"
          onClick={() => {
            onSelectSection('drive');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left"
        >
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-cyan-500 flex items-center justify-center shadow-sm shadow-blue-600/20 shrink-0">
            <Cloud className="w-4 h-4 text-white" />
          </div>
          {!collapsed && (
            <span className="font-bold text-base tracking-tight text-slate-900 dark:text-white">
              AeroDrive
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* New Action Button */}
      <div className="p-3 relative" ref={menuRef}>
        <button
          type="button"
          onClick={() => setNewMenuOpen((v) => !v)}
          className={`w-full flex items-center ${
            collapsed ? 'justify-center px-0' : 'justify-center gap-2 px-4'
          } py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm shadow-sm shadow-blue-600/20 transition-all active:scale-[0.98]`}
          title="New"
        >
          <Plus className="w-4 h-4 shrink-0" />
          {!collapsed && <span>New</span>}
        </button>

        {newMenuOpen && (
          <div className="absolute left-3 right-3 top-16 z-30 min-w-[180px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xl p-1.5 animate-fade-in">
            <button
              type="button"
              onClick={() => {
                setNewMenuOpen(false);
                onNewFolder();
                onCloseMobile();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 transition-colors"
            >
              <FolderPlus className="w-4 h-4 text-blue-500" />
              New Folder
            </button>
            <button
              type="button"
              onClick={() => {
                setNewMenuOpen(false);
                onTriggerUpload();
                onCloseMobile();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 transition-colors"
            >
              <Upload className="w-4 h-4 text-emerald-500" />
              Upload Files
            </button>
          </div>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-1 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectSection(item.id);
                onCloseMobile();
              }}
              title={collapsed ? item.label : undefined}
              className={`w-full flex items-center ${
                collapsed ? 'justify-center px-0' : 'gap-3 px-3'
              } py-2.5 rounded-xl text-sm font-medium transition-colors ${
                active
                  ? 'bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {!collapsed && <span>{item.label}</span>}
            </button>
          );
        })}
      </nav>

      {/* Storage Quota */}
      {!collapsed && (
        <div className="p-4 m-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
            <span>Storage</span>
            <span className="text-slate-500 dark:text-slate-400">
              {((storage.usedBytes / (storage.quotaBytes || 1)) * 100).toFixed(1)}%
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${barColor}`}
              style={{ width: `${usedPct}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {formatBytes(storage.usedBytes)}
            </span>{' '}
            of {formatBytes(storage.quotaBytes)} used
          </p>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative w-68 max-w-[80vw] h-full z-10">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
}
