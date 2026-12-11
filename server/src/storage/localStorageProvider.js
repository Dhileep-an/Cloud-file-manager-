import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';

function sanitizeFilename(name) {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'file';
}

export class LocalStorageProvider {
  constructor(baseDir) {
    this.baseDir = path.resolve(baseDir);
    fs.mkdirSync(this.baseDir, { recursive: true });
  }

  _resolveSafePath(storageKey) {
    const resolved = path.resolve(this.baseDir, storageKey);
    if (!resolved.startsWith(this.baseDir + path.sep) && resolved !== this.baseDir) {
      throw new Error('Invalid storage key path');
    }
    return resolved;
  }

  _buildStorageKey(userId, fileId, originalName) {
    const safeUser = sanitizeFilename(userId);
    const safeName = sanitizeFilename(originalName);
    return path.posix.join(safeUser, `${fileId}-${safeName}`);
  }

  async saveBuffer({ userId, fileId, originalName, buffer }) {
    const storageKey = this._buildStorageKey(userId, fileId, originalName);
    const fullPath = this._resolveSafePath(storageKey);
    await fsp.mkdir(path.dirname(fullPath), { recursive: true });
    await fsp.writeFile(fullPath, buffer);
    return { storageKey, size: buffer.length };
  }

  async saveFromPath({ userId, fileId, originalName, tempPath }) {
    const storageKey = this._buildStorageKey(userId, fileId, originalName);
    const fullPath = this._resolveSafePath(storageKey);
    await fsp.mkdir(path.dirname(fullPath), { recursive: true });
    try {
      await fsp.rename(tempPath, fullPath);
    } catch (err) {
      if (err.code === 'EXDEV') {
        await fsp.copyFile(tempPath, fullPath);
        await fsp.unlink(tempPath);
      } else {
        throw err;
      }
    }
    const stats = await fsp.stat(fullPath);
    return { storageKey, size: stats.size };
  }

  getReadStream(storageKey, options = {}) {
    const fullPath = this._resolveSafePath(storageKey);
    return fs.createReadStream(fullPath, options);
  }

  async readBuffer(storageKey) {
    const fullPath = this._resolveSafePath(storageKey);
    return fsp.readFile(fullPath);
  }

  async stat(storageKey) {
    const fullPath = this._resolveSafePath(storageKey);
    const stats = await fsp.stat(fullPath);
    return { size: stats.size };
  }

  async delete(storageKey) {
    if (!storageKey) return;
    const fullPath = this._resolveSafePath(storageKey);
    try {
      await fsp.unlink(fullPath);
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
    }
  }
}
