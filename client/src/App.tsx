import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getItemContentUrl,
  getStoredToken,
  itemsApi,
  authApi,
  setStoredToken,
} from './api/client';
import type {
  Breadcrumb,
  DriveItem,
  FolderNode,
  Section,
  SortDirection,
  SortField,
  StorageStats,
  ToastMessage,
  UploadTask,
  User,
  ViewMode,
} from './types';
import { AuthScreen } from './components/AuthScreen';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { Breadcrumbs } from './components/Breadcrumbs';
import { FileBrowser } from './components/FileBrowser';
import { ContextMenu, type ContextMenuState } from './components/ContextMenu';
import { DetailsDrawer } from './components/DetailsDrawer';
import { PreviewModal } from './components/PreviewModal';
import { ShareModal } from './components/ShareModal';
import { ConfirmModal, InputModal, MoveModal } from './components/Modals';
import { UploadTray } from './components/UploadTray';
import { ToastContainer } from './components/ToastContainer';
import { SharedPublicPage } from './components/SharedPublicPage';

function parseSharedHash(): string | null {
  const hash = window.location.hash || '';
  const match = hash.match(/^#\/shared\/([A-Za-z0-9_-]+)/);
  return match ? match[1] : null;
}

export function App() {
  const [sharedToken, setSharedToken] = useState<string | null>(() => parseSharedHash());
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('aerodrive_theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const [user, setUser] = useState<User | null>(null);
  const [authChecking, setAuthChecking] = useState(true);

  const [section, setSection] = useState<Section>('drive');
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [breadcrumbs, setBreadcrumbs] = useState<Breadcrumb[]>([]);
  const [items, setItems] = useState<DriveItem[]>([]);
  const [storage, setStorage] = useState<StorageStats>({
    usedBytes: 0,
    quotaBytes: 15 * 1024 * 1024 * 1024,
  });
  const [loadingItems, setLoadingItems] = useState(false);

  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>(
    () => (localStorage.getItem('aerodrive_view') as ViewMode) || 'grid'
  );
  const [sortBy, setSortBy] = useState<SortField>('name');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [selectedItem, setSelectedItem] = useState<DriveItem | null>(null);
  const [detailsItem, setDetailsItem] = useState<DriveItem | null>(null);
  const [previewItem, setPreviewItem] = useState<DriveItem | null>(null);
  const [shareItem, setShareItem] = useState<DriveItem | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);

  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [renameTarget, setRenameTarget] = useState<DriveItem | null>(null);
  const [moveTarget, setMoveTarget] = useState<DriveItem | null>(null);
  const [allFolders, setAllFolders] = useState<FolderNode[]>([]);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  const [uploadTasks, setUploadTasks] = useState<UploadTask[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onHashChange() {
      setSharedToken(parseSharedHash());
    }
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('aerodrive_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('aerodrive_view', viewMode);
  }, [viewMode]);

  const notify = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, type, title, description }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3800);
    },
    []
  );

  // Restore existing JWT session on boot
  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setAuthChecking(false);
      return;
    }
    authApi
      .me()
      .then((res) => {
        setUser(res.user);
        setStorage({ usedBytes: res.user.usedBytes, quotaBytes: res.user.quotaBytes });
      })
      .catch(() => {
        setStoredToken(null);
      })
      .finally(() => setAuthChecking(false));
  }, []);

  const fetchItems = useCallback(async () => {
    if (!user) return;
    setLoadingItems(true);
    try {
      const res = await itemsApi.list({
        section,
        parentId: section === 'drive' ? currentFolderId : null,
        search,
        sortBy,
        sortDir,
      });
      setItems(res.items);
      setBreadcrumbs(res.breadcrumbs);
      setStorage(res.storage);

      // Keep open drawers/modals synced with latest metadata
      setDetailsItem((prev) => (prev ? res.items.find((i) => i.id === prev.id) || prev : null));
      setShareItem((prev) => (prev ? res.items.find((i) => i.id === prev.id) || prev : null));
      setPreviewItem((prev) => (prev ? res.items.find((i) => i.id === prev.id) || prev : null));
    } catch {
      notify('error', 'Failed to load files');
    } finally {
      setLoadingItems(false);
    }
  }, [user, section, currentFolderId, search, sortBy, sortDir, notify]);

  useEffect(() => {
    if (user && !sharedToken) {
      fetchItems();
    }
  }, [user, sharedToken, fetchItems]);

  function handleAuthenticated(token: string, loggedInUser: User, remember: boolean) {
    setStoredToken(token, remember);
    setUser(loggedInUser);
    setStorage({ usedBytes: loggedInUser.usedBytes, quotaBytes: loggedInUser.quotaBytes });
    setSection('drive');
    setCurrentFolderId(null);
    notify('success', `Welcome, ${loggedInUser.name}`);
  }

  function handleLogout() {
    setStoredToken(null);
    setUser(null);
    setItems([]);
    setDetailsItem(null);
    setPreviewItem(null);
    setSelectedItem(null);
  }

  function handleSelectSection(next: Section) {
    setSection(next);
    setSearch('');
    setSelectedItem(null);
    if (next !== 'drive') {
      setCurrentFolderId(null);
    }
  }

  function handleNavigateFolder(folderId: string | null) {
    setSection('drive');
    setCurrentFolderId(folderId);
    setSearch('');
    setSelectedItem(null);
  }

  function handleOpenItem(item: DriveItem) {
    if (item.isTrashed) return;
    if (item.type === 'folder') {
      handleNavigateFolder(item.id);
    } else {
      setPreviewItem(item);
    }
  }

  function handleDownload(item: DriveItem) {
    if (item.type !== 'file') return;
    const url = getItemContentUrl(item.id, true);
    const a = document.createElement('a');
    a.href = url;
    a.download = item.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function handleCreateFolder(name: string) {
    try {
      await itemsApi.createFolder(name, section === 'drive' ? currentFolderId : null);
      setNewFolderOpen(false);
      notify('success', 'Folder created', name);
      await fetchItems();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Could not create folder';
      notify('error', msg);
    }
  }

  async function handleRename(item: DriveItem, newName: string) {
    try {
      await itemsApi.update(item.id, { name: newName });
      setRenameTarget(null);
      notify('success', 'Renamed successfully', newName);
      await fetchItems();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Could not rename item';
      notify('error', msg);
    }
  }

  async function openMoveDialog(item: DriveItem) {
    try {
      const folders = await itemsApi.listFolders();
      setAllFolders(folders);
      setMoveTarget(item);
    } catch {
      notify('error', 'Failed to load folder tree');
    }
  }

  async function handleMove(item: DriveItem, targetParentId: string | null) {
    try {
      await itemsApi.update(item.id, { parentId: targetParentId });
      setMoveTarget(null);
      notify('success', 'Moved item', item.name);
      await fetchItems();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Could not move item';
      notify('error', msg);
    }
  }

  async function handleToggleStar(item: DriveItem) {
    try {
      const next = !item.isStarred;
      await itemsApi.update(item.id, { isStarred: next });
      notify('info', next ? 'Added to Starred' : 'Removed from Starred', item.name);
      await fetchItems();
    } catch {
      notify('error', 'Failed to update star status');
    }
  }

  async function handleMoveToTrash(item: DriveItem) {
    try {
      await itemsApi.moveToTrash(item.id);
      if (detailsItem?.id === item.id) setDetailsItem(null);
      if (selectedItem?.id === item.id) setSelectedItem(null);
      notify('info', 'Moved to Trash', item.name);
      await fetchItems();
    } catch {
      notify('error', 'Failed to move item to Trash');
    }
  }

  async function handleRestore(item: DriveItem) {
    try {
      await itemsApi.restore(item.id);
      notify('success', 'Restored from Trash', item.name);
      await fetchItems();
    } catch {
      notify('error', 'Failed to restore item');
    }
  }

  function requestPermanentDelete(item: DriveItem) {
    setConfirmState({
      title: `Delete "${item.name}" permanently?`,
      description: 'This action cannot be undone and will remove the item from storage.',
      confirmLabel: 'Delete Permanently',
      onConfirm: async () => {
        await itemsApi.permanentDelete(item.id);
        setConfirmState(null);
        if (detailsItem?.id === item.id) setDetailsItem(null);
        notify('info', 'Permanently deleted', item.name);
        await fetchItems();
      },
    });
  }

  function requestEmptyTrash() {
    setConfirmState({
      title: 'Empty Trash?',
      description: 'All items in Trash will be permanently deleted and storage will be reclaimed.',
      confirmLabel: 'Empty Trash',
      onConfirm: async () => {
        await itemsApi.emptyTrash();
        setConfirmState(null);
        notify('info', 'Trash emptied');
        await fetchItems();
      },
    });
  }

  async function handleUploadFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const targetFolderId = section === 'drive' ? currentFolderId : null;
    const newTasks: UploadTask[] = files.map((file) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      fileName: file.name,
      size: file.size,
      progress: 0,
      status: 'uploading',
    }));

    setUploadTasks((prev) => [...prev, ...newTasks]);

    let completedCount = 0;
    await Promise.all(
      files.map(async (file, idx) => {
        const taskId = newTasks[idx].id;
        try {
          await itemsApi.uploadFile(file, targetFolderId, (pct) => {
            setUploadTasks((prev) =>
              prev.map((t) => (t.id === taskId ? { ...t, progress: pct } : t))
            );
          });
          completedCount++;
          setUploadTasks((prev) =>
            prev.map((t) => (t.id === taskId ? { ...t, progress: 100, status: 'done' } : t))
          );
        } catch (err: unknown) {
          const msg =
            (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
            'Upload failed';
          setUploadTasks((prev) =>
            prev.map((t) => (t.id === taskId ? { ...t, status: 'error', error: msg } : t))
          );
          notify('error', `Failed to upload ${file.name}`, msg);
        }
      })
    );

    if (completedCount > 0) {
      notify(
        'success',
        completedCount === 1 ? 'Upload complete' : `${completedCount} files uploaded`
      );
      await fetchItems();
    }
  }

  function handleSortColumn(field: SortField) {
    if (sortBy === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir('asc');
    }
  }

  const previewableFiles = useMemo(() => items.filter((i) => i.type === 'file'), [items]);

  if (sharedToken) {
    return <SharedPublicPage shareToken={sharedToken} />;
  }

  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-2xl border-4 border-blue-600/30 border-t-blue-600 animate-spin" />
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Loading AeroDrive...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <AuthScreen
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onAuthenticated={handleAuthenticated}
        />
        <ToastContainer
          toasts={toasts}
          onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        />
      </>
    );
  }

  const canCreateInCurrentView = section === 'drive' && !search.trim();

  return (
    <div className="h-screen flex overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleUploadFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      <Sidebar
        open={sidebarOpen}
        collapsed={sidebarCollapsed}
        onCloseMobile={() => setSidebarOpen(false)}
        section={section}
        onSelectSection={handleSelectSection}
        onNewFolder={() => {
          if (section !== 'drive') setSection('drive');
          setNewFolderOpen(true);
        }}
        onTriggerUpload={() => {
          if (section !== 'drive') setSection('drive');
          fileInputRef.current?.click();
        }}
        storage={storage}
      />

      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <TopBar
          user={user}
          search={search}
          onSearchChange={setSearch}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          sortBy={sortBy}
          sortDir={sortDir}
          onSortChange={setSortBy}
          onToggleSortDir={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebarCollapse={() => setSidebarCollapsed((c) => !c)}
          onOpenMobileSidebar={() => setSidebarOpen(true)}
          onTriggerUpload={() => fileInputRef.current?.click()}
          onNewFolder={() => setNewFolderOpen(true)}
          onLogout={handleLogout}
          canCreateInCurrentView={canCreateInCurrentView}
        />

        <div className="flex-1 flex min-h-0 overflow-hidden">
          <main className="flex-1 flex flex-col min-w-0 overflow-y-auto px-4 sm:px-6 py-5">
            <div className="mb-4">
              <Breadcrumbs
                section={section}
                breadcrumbs={breadcrumbs}
                search={search}
                itemCount={items.length}
                onNavigateFolder={handleNavigateFolder}
                onEmptyTrash={requestEmptyTrash}
              />
            </div>

            <FileBrowser
              items={items}
              loading={loadingItems}
              section={section}
              search={search}
              viewMode={viewMode}
              sortBy={sortBy}
              sortDir={sortDir}
              selectedId={selectedItem?.id ?? null}
              canUploadHere={canCreateInCurrentView}
              onSortColumn={handleSortColumn}
              onSelect={(item) => {
                setSelectedItem(item);
                if (detailsItem) setDetailsItem(item);
              }}
              onOpen={handleOpenItem}
              onContextMenu={(item, x, y) => setContextMenu({ item, x, y })}
              onToggleStar={handleToggleStar}
              onUploadFiles={handleUploadFiles}
              onRestore={handleRestore}
              onPermanentDelete={requestPermanentDelete}
            />
          </main>

          <DetailsDrawer
            item={detailsItem}
            onClose={() => setDetailsItem(null)}
            onOpenPreview={(item) => setPreviewItem(item)}
            onDownload={handleDownload}
            onToggleStar={handleToggleStar}
            onOpenShareModal={(item) => setShareItem(item)}
            onShareUpdated={fetchItems}
            onNotify={notify}
          />
        </div>
      </div>

      <ContextMenu
        menu={contextMenu}
        onClose={() => setContextMenu(null)}
        onOpen={handleOpenItem}
        onDetails={(item) => setDetailsItem(item)}
        onShare={(item) => setShareItem(item)}
        onDownload={handleDownload}
        onToggleStar={handleToggleStar}
        onRename={(item) => setRenameTarget(item)}
        onMove={openMoveDialog}
        onTrash={handleMoveToTrash}
        onRestore={handleRestore}
        onPermanentDelete={requestPermanentDelete}
      />

      <PreviewModal
        item={previewItem}
        allFiles={previewableFiles}
        onSelectItem={(item) => setPreviewItem(item)}
        onClose={() => setPreviewItem(null)}
        onDownload={handleDownload}
        onToggleStar={handleToggleStar}
        onShare={(item) => setShareItem(item)}
        onOpenDetails={(item) => setDetailsItem(item)}
      />

      <ShareModal
        item={shareItem}
        onClose={() => setShareItem(null)}
        onUpdated={fetchItems}
        onNotify={notify}
      />

      <InputModal
        open={newFolderOpen}
        title="Create New Folder"
        label="Folder Name"
        placeholder="e.g. Design Assets"
        confirmLabel="Create Folder"
        onClose={() => setNewFolderOpen(false)}
        onSubmit={handleCreateFolder}
      />

      <InputModal
        open={Boolean(renameTarget)}
        title={`Rename ${renameTarget?.type === 'folder' ? 'Folder' : 'File'}`}
        label="New Name"
        initialValue={renameTarget?.name || ''}
        confirmLabel="Rename"
        onClose={() => setRenameTarget(null)}
        onSubmit={(newName) => (renameTarget ? handleRename(renameTarget, newName) : undefined)}
      />

      <MoveModal
        open={Boolean(moveTarget)}
        item={moveTarget}
        folders={allFolders}
        onClose={() => setMoveTarget(null)}
        onMove={(targetParentId) =>
          moveTarget ? handleMove(moveTarget, targetParentId) : Promise.resolve()
        }
      />

      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        description={confirmState?.description || ''}
        confirmLabel={confirmState?.confirmLabel || 'Confirm'}
        onClose={() => setConfirmState(null)}
        onConfirm={() => (confirmState ? confirmState.onConfirm() : Promise.resolve())}
      />

      <UploadTray
        tasks={uploadTasks}
        onDismissAll={() => setUploadTasks([])}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}

export default App;
