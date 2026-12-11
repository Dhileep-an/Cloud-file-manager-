import { CheckCircle2, AlertCircle, Loader2, X } from 'lucide-react';
import type { UploadTask } from '../types';
import { formatBytes } from '../utils/format';

interface UploadTrayProps {
  tasks: UploadTask[];
  onDismissAll: () => void;
}

export function UploadTray({ tasks, onDismissAll }: UploadTrayProps) {
  if (tasks.length === 0) return null;

  const activeCount = tasks.filter((t) => t.status === 'uploading').length;

  return (
    <div className="fixed bottom-4 left-4 z-40 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden animate-fade-in">
      <div className="px-4 py-2.5 bg-slate-900 dark:bg-slate-800 text-white flex items-center justify-between text-xs font-semibold">
        <span>
          {activeCount > 0
            ? `Uploading ${activeCount} ${activeCount === 1 ? 'file' : 'files'}...`
            : 'Uploads Complete'}
        </span>
        {activeCount === 0 && (
          <button
            type="button"
            onClick={onDismissAll}
            className="text-slate-300 hover:text-white p-0.5 rounded"
            aria-label="Close upload progress"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
        {tasks.map((task) => (
          <div key={task.id} className="px-4 py-2.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                {task.fileName}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[11px] text-slate-400">{formatBytes(task.size)}</span>
                {task.status === 'uploading' && (
                  <Loader2 className="w-3.5 h-3.5 text-blue-500 animate-spin" />
                )}
                {task.status === 'done' && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                )}
                {task.status === 'error' && <AlertCircle className="w-3.5 h-3.5 text-rose-500" />}
              </div>
            </div>

            <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-200 ${
                  task.status === 'error'
                    ? 'bg-rose-500'
                    : task.status === 'done'
                      ? 'bg-emerald-500'
                      : 'bg-blue-600'
                }`}
                style={{ width: `${task.progress}%` }}
              />
            </div>

            {task.error && <p className="text-[11px] text-rose-500">{task.error}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
