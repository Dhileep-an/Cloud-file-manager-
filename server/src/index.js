import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { getDb } from './db/database.js';
import { seedDemoUser } from './db/seed.js';
import { createStorageProvider } from './storage/storageProvider.js';
import { createAuthRouter } from './routes/auth.js';
import { createItemsRouter } from './routes/items.js';
import { createSharesRouter } from './routes/shares.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientDistDir = path.resolve(__dirname, '../../client/dist');
const clientIndexHtml = path.join(clientDistDir, 'index.html');

async function bootstrap() {
  const db = getDb();
  const storage = createStorageProvider();

  // Ensure demo account and sample files are ready on boot
  await seedDemoUser(db, storage);

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'aero-drive-api' });
  });

  app.use('/api/auth', createAuthRouter(storage));
  app.use('/api/items', createItemsRouter(storage));
  app.use('/api/shares', createSharesRouter(storage));

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  if (fs.existsSync(clientDistDir) && fs.existsSync(clientIndexHtml)) {
    app.use(express.static(clientDistDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        return next();
      }
      return res.sendFile(clientIndexHtml);
    });
  }

  app.use((err, _req, res, _next) => {
    if (err?.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'File exceeds the 100 MB upload limit' });
    }
    console.error('Unhandled API error:', err);
    return res.status(500).json({ error: 'Internal server error' });
  });

  app.listen(config.port, () => {
    console.log(`AeroDrive API listening on http://localhost:${config.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start AeroDrive API:', err);
  process.exit(1);
});
