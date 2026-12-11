import { useState } from 'react';
import {
  Folder,
  FileText,
  FileCode2,
  FileImage,
  FileVideo,
  FileAudio,
  FileSpreadsheet,
  FileArchive,
  File as FileIconBase,
} from 'lucide-react';
import type { DriveItem } from '../types';
import { getFileCategory } from '../utils/format';
import { getItemContentUrl } from '../api/client';

interface FileIconProps {
  item: Pick<DriveItem, 'id' | 'type' | 'mimeType' | 'extension' | 'name'>;
  size?: 'sm' | 'md' | 'lg';
  showThumbnail?: boolean;
}

export function FileIcon({ item, size = 'md', showThumbnail = false }: FileIconProps) {
  const [imgError, setImgError] = useState(false);
  const category = getFileCategory(item);

  if (showThumbnail && category === 'image' && !imgError) {
    return (
      <div className="w-full h-full flex items-center justify-center overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800/80">
        <img
          src={getItemContentUrl(item.id)}
          alt={item.name}
          loading="lazy"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </div>
    );
  }

  const iconSize = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-8 h-8' : 'w-5 h-5';
  const boxSize =
    size === 'sm'
      ? 'w-7 h-7 rounded-lg'
      : size === 'lg'
        ? 'w-14 h-14 rounded-2xl'
        : 'w-9 h-9 rounded-xl';

  if (category === 'folder') {
    return (
      <div
        className={`${boxSize} flex items-center justify-center bg-blue-500/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400 shrink-0`}
      >
        <Folder className={`${iconSize} fill-current/20`} />
      </div>
    );
  }

  const config: Record<string, { bg: string; Icon: typeof FileText }> = {
    image: {
      bg: 'bg-pink-500/10 text-pink-600 dark:bg-pink-500/15 dark:text-pink-400',
      Icon: FileImage,
    },
    pdf: {
      bg: 'bg-rose-500/10 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400',
      Icon: FileText,
    },
    video: {
      bg: 'bg-purple-500/10 text-purple-600 dark:bg-purple-500/15 dark:text-purple-400',
      Icon: FileVideo,
    },
    audio: {
      bg: 'bg-amber-500/10 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
      Icon: FileAudio,
    },
    code: {
      bg: 'bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
      Icon: FileCode2,
    },
    spreadsheet: {
      bg: 'bg-teal-500/10 text-teal-600 dark:bg-teal-500/15 dark:text-teal-400',
      Icon: FileSpreadsheet,
    },
    text: {
      bg: 'bg-sky-500/10 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400',
      Icon: FileText,
    },
    archive: {
      bg: 'bg-orange-500/10 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400',
      Icon: FileArchive,
    },
    other: {
      bg: 'bg-slate-500/10 text-slate-600 dark:bg-slate-500/15 dark:text-slate-400',
      Icon: FileIconBase,
    },
  };

  const { bg, Icon } = config[category] || config.other;

  return (
    <div className={`${boxSize} flex items-center justify-center ${bg} shrink-0`}>
      <Icon className={iconSize} />
    </div>
  );
}
