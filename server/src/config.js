import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_ROOT = path.resolve(__dirname, '..');

export const config = {
  port: Number(process.env.PORT) || 4000,
  jwtSecret: process.env.JWT_SECRET || 'aero-drive-dev-secret-key-2026',
  jwtExpiresIn: '7d',
  storageProvider: process.env.STORAGE_PROVIDER || 'local',
  uploadDir: path.resolve(SERVER_ROOT, 'uploads'),
  dataDir: path.resolve(SERVER_ROOT, 'data'),
  dbPath: path.resolve(SERVER_ROOT, 'data', 'aerodrive.db'),
  defaultQuotaBytes: 15 * 1024 * 1024 * 1024, // 15 GB
  maxUploadBytes: 100 * 1024 * 1024, // 100 MB per file
};
