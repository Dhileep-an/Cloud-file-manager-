import { config } from '../config.js';
import { LocalStorageProvider } from './localStorageProvider.js';

/**
 * Storage provider factory.
 * Returns an object implementing:
 * - saveBuffer({ userId, fileId, originalName, buffer }) => Promise<{ storageKey, size }>
 * - saveFromPath({ userId, fileId, originalName, tempPath }) => Promise<{ storageKey, size }>
 * - getReadStream(storageKey, range) => fs.ReadStream
 * - readBuffer(storageKey) => Promise<Buffer>
 * - stat(storageKey) => Promise<{ size }>
 * - delete(storageKey) => Promise<void>
 */
export function createStorageProvider() {
  if (config.storageProvider === 'local') {
    return new LocalStorageProvider(config.uploadDir);
  }
  // Future extension point:
  // if (config.storageProvider === 's3') return new S3StorageProvider(...);
  throw new Error(`Unsupported storage provider: ${config.storageProvider}`);
}
