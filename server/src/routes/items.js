import express from 'express';
import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../db/database.js';
import { config } from '../config.js';
import { requireAuth } from '../middleware/auth.js';

const tmpDir = path.join(config.uploadDir, '_tmp');
fs.mkdirSync(tmpDir, { recursive: true });

const upload = multer({
  dest: tmpDir,
  limits: {
    fileSize: config.maxUploadBytes,
  },
});

function serializeItem(row) {
  return {
    id: row.id,
    userId: row.user_id,
    parentId: row.parent_id,
    name: row.name,
    type: row.type,
    mimeType: row.mime_type,
    extension: row.extension,
    size: row.size,
    isStarred: Boolean(row.is_starred),
    isTrashed: Boolean(row.is_trashed),
    trashedAt: row.trashed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastAccessedAt: row.last_accessed_at,
    shareToken: row.share_token ?? null,
    sharePermission: row.share_permission ?? null,
    shareEnabled: row.share_enabled != null ? Boolean(row.share_enabled) : false,
  };
}

function getBreadcrumbs(db, userId, folderId) {
  if (!folderId) return [];
  const rows = db
    .prepare(
      `WITH RECURSIVE ancestors AS (
        SELECT id, parent_id, name, 0 AS depth
        FROM items
        WHERE id = ? AND user_id = ? AND type = 'folder'
        UNION ALL
        SELECT i.id, i.parent_id, i.name, a.depth + 1
        FROM items i
        JOIN ancestors a ON i.id = a.parent_id
        WHERE i.user_id = ?
      )
      SELECT id, name FROM ancestors ORDER BY depth DESC`
    )
    .all(folderId, userId, userId);
  return rows;
}

function getDescendantIds(db, userId, rootId) {
  return db
    .prepare(
      `WITH RECURSIVE tree AS (
        SELECT id, type, storage_key
        FROM items
        WHERE id = ? AND user_id = ?
        UNION ALL
        SELECT i.id, i.type, i.storage_key
        FROM items i
        JOIN tree t ON i.parent_id = t.id
        WHERE i.user_id = ?
      )
      SELECT id, type, storage_key FROM tree`
    )
    .all(rootId, userId, userId);
}

function getOrderClause(sortBy = 'name', sortDir = 'asc') {
  const dir = sortDir === 'desc' ? 'DESC' : 'ASC';
  const folderFirst = "CASE WHEN i.type = 'folder' THEN 0 ELSE 1 END ASC";
  switch (sortBy) {
    case 'updatedAt':
      return `${folderFirst}, i.updated_at ${dir}, i.name COLLATE NOCASE ASC`;
    case 'size':
      return `${folderFirst}, i.size ${dir}, i.name COLLATE NOCASE ASC`;
    case 'type':
      return `${folderFirst}, COALESCE(i.extension, '') ${dir}, i.name COLLATE NOCASE ASC`;
    case 'name':
    default:
      return `${folderFirst}, i.name COLLATE NOCASE ${dir}`;
  }
}

export function createItemsRouter(storage) {
  const router = express.Router();

  router.use(requireAuth);

  // List items by section: drive | starred | recent | trash
  router.get('/', (req, res) => {
    try {
      const db = getDb();
      const userId = req.user.id;
      const section = String(req.query.section || 'drive');
      const parentId = req.query.parentId ? String(req.query.parentId) : null;
      const search = req.query.search ? String(req.query.search).trim() : '';
      const sortBy = String(req.query.sortBy || 'name');
      const sortDir = String(req.query.sortDir || 'asc');

      const orderClause = getOrderClause(sortBy, sortDir);
      const baseSelect = `
        SELECT i.*, s.token AS share_token, s.permission AS share_permission, s.enabled AS share_enabled
        FROM items i
        LEFT JOIN shares s ON s.item_id = i.id
      `;

      let rows = [];
      let breadcrumbs = [];

      if (search) {
        const pattern = `%${search}%`;
        if (section === 'trash') {
          rows = db
            .prepare(
              `${baseSelect}
               WHERE i.user_id = ? AND i.is_trashed = 1 AND i.name LIKE ?
               ORDER BY ${orderClause}`
            )
            .all(userId, pattern);
        } else {
          rows = db
            .prepare(
              `${baseSelect}
               WHERE i.user_id = ? AND i.is_trashed = 0 AND i.name LIKE ?
               ORDER BY ${orderClause}`
            )
            .all(userId, pattern);
        }
      } else if (section === 'starred') {
        rows = db
          .prepare(
            `${baseSelect}
             WHERE i.user_id = ? AND i.is_trashed = 0 AND i.is_starred = 1
             ORDER BY ${orderClause}`
          )
          .all(userId);
      } else if (section === 'recent') {
        rows = db
          .prepare(
            `${baseSelect}
             WHERE i.user_id = ? AND i.is_trashed = 0
             ORDER BY COALESCE(i.last_accessed_at, i.updated_at) DESC
             LIMIT 40`
          )
          .all(userId);
      } else if (section === 'trash') {
        rows = db
          .prepare(
            `${baseSelect}
             WHERE i.user_id = ? AND i.is_trashed = 1
               AND (
                 i.parent_id IS NULL
                 OR NOT EXISTS (
                   SELECT 1 FROM items p WHERE p.id = i.parent_id AND p.is_trashed = 1
                 )
               )
             ORDER BY COALESCE(i.trashed_at, i.updated_at) DESC`
          )
          .all(userId);
      } else {
        // drive
        if (parentId) {
          const folder = db
            .prepare("SELECT id, is_trashed FROM items WHERE id = ? AND user_id = ? AND type = 'folder'")
            .get(parentId, userId);
          if (!folder || folder.is_trashed) {
            return res.status(404).json({ error: 'Folder not found' });
          }
          breadcrumbs = getBreadcrumbs(db, userId, parentId);
          rows = db
            .prepare(
              `${baseSelect}
               WHERE i.user_id = ? AND i.parent_id = ? AND i.is_trashed = 0
               ORDER BY ${orderClause}`
            )
            .all(userId, parentId);
        } else {
          rows = db
            .prepare(
              `${baseSelect}
               WHERE i.user_id = ? AND i.parent_id IS NULL AND i.is_trashed = 0
               ORDER BY ${orderClause}`
            )
            .all(userId);
        }
      }

      const usage = db
        .prepare("SELECT COALESCE(SUM(size), 0) AS used_bytes FROM items WHERE user_id = ? AND type = 'file'")
        .get(userId);

      return res.json({
        items: rows.map(serializeItem),
        breadcrumbs,
        storage: {
          usedBytes: usage?.used_bytes ?? 0,
          quotaBytes: req.user.quota_bytes,
        },
      });
    } catch (err) {
      console.error('List items error:', err);
      return res.status(500).json({ error: 'Failed to load items' });
    }
  });

  // Folder list for Move-to-Folder dialog
  router.get('/folders', (req, res) => {
    try {
      const db = getDb();
      const rows = db
        .prepare(
          `SELECT id, parent_id, name
           FROM items
           WHERE user_id = ? AND type = 'folder' AND is_trashed = 0
           ORDER BY name COLLATE NOCASE ASC`
        )
        .all(req.user.id);
      return res.json({
        folders: rows.map((r) => ({ id: r.id, parentId: r.parent_id, name: r.name })),
      });
    } catch (err) {
      console.error('List folders error:', err);
      return res.status(500).json({ error: 'Failed to load folders' });
    }
  });

  // Create new folder
  router.post('/folders', (req, res) => {
    try {
      const db = getDb();
      const userId = req.user.id;
      const name = String(req.body?.name || '').trim();
      const parentId = req.body?.parentId ? String(req.body.parentId) : null;

      if (!name) {
        return res.status(400).json({ error: 'Folder name is required' });
      }
      if (name.includes('/') || name.includes('\\')) {
        return res.status(400).json({ error: 'Folder name cannot contain slashes' });
      }

      if (parentId) {
        const parent = db
          .prepare("SELECT id FROM items WHERE id = ? AND user_id = ? AND type = 'folder' AND is_trashed = 0")
          .get(parentId, userId);
        if (!parent) {
          return res.status(404).json({ error: 'Destination folder not found' });
        }
      }

      const duplicate = db
        .prepare(
          `SELECT id FROM items
           WHERE user_id = ? AND parent_id IS ? AND type = 'folder' AND is_trashed = 0 AND LOWER(name) = LOWER(?)`
        )
        .get(userId, parentId, name);
      if (duplicate) {
        return res.status(409).json({ error: 'A folder with that name already exists here' });
      }

      const id = uuidv4();
      const now = new Date().toISOString();
      db.prepare(
        `INSERT INTO items (id, user_id, parent_id, name, type, size, is_starred, is_trashed, created_at, updated_at, last_accessed_at)
         VALUES (?, ?, ?, ?, 'folder', 0, 0, 0, ?, ?, ?)`
      ).run(id, userId, parentId, name, now, now, now);

      const created = db.prepare('SELECT * FROM items WHERE id = ?').get(id);
      return res.status(201).json({ item: serializeItem(created) });
    } catch (err) {
      console.error('Create folder error:', err);
      return res.status(500).json({ error: 'Failed to create folder' });
    }
  });

  // Upload one or multiple files
  router.post('/upload', upload.array('files', 20), async (req, res) => {
    const uploadedFiles = req.files || [];
    try {
      const db = getDb();
      const userId = req.user.id;
      const parentId = req.body?.parentId ? String(req.body.parentId) : null;

      if (uploadedFiles.length === 0) {
        return res.status(400).json({ error: 'No files provided' });
      }

      if (parentId) {
        const parent = db
          .prepare("SELECT id FROM items WHERE id = ? AND user_id = ? AND type = 'folder' AND is_trashed = 0")
          .get(parentId, userId);
        if (!parent) {
          return res.status(404).json({ error: 'Destination folder not found' });
        }
      }

      const usage = db
        .prepare("SELECT COALESCE(SUM(size), 0) AS used_bytes FROM items WHERE user_id = ? AND type = 'file'")
        .get(userId);
      const totalIncoming = uploadedFiles.reduce((acc, f) => acc + f.size, 0);
      if ((usage?.used_bytes ?? 0) + totalIncoming > req.user.quota_bytes) {
        return res.status(413).json({ error: 'Storage quota exceeded' });
      }

      const createdItems = [];
      for (const file of uploadedFiles) {
        const fileId = uuidv4();
        const originalName = path.basename(file.originalname || 'untitled');
        const ext = path.extname(originalName).replace(/^\./, '').toLowerCase() || null;

        const { storageKey, size } = await storage.saveFromPath({
          userId,
          fileId,
          originalName,
          tempPath: file.path,
        });

        const now = new Date().toISOString();
        db.prepare(
          `INSERT INTO items (id, user_id, parent_id, name, type, mime_type, extension, size, storage_key, is_starred, is_trashed, created_at, updated_at, last_accessed_at)
           VALUES (?, ?, ?, ?, 'file', ?, ?, ?, ?, 0, 0, ?, ?, ?)`
        ).run(
          fileId,
          userId,
          parentId,
          originalName,
          file.mimetype || 'application/octet-stream',
          ext,
          size,
          storageKey,
          now,
          now,
          now
        );

        const row = db.prepare('SELECT * FROM items WHERE id = ?').get(fileId);
        createdItems.push(serializeItem(row));
      }

      return res.status(201).json({ items: createdItems });
    } catch (err) {
      console.error('Upload error:', err);
      return res.status(500).json({ error: 'Failed to upload files' });
    } finally {
      for (const file of uploadedFiles) {
        if (file?.path) {
          await fsp.unlink(file.path).catch(() => {});
        }
      }
    }
  });

  // Get single item metadata + path breadcrumbs
  router.get('/:id', (req, res) => {
    try {
      const db = getDb();
      const row = db
        .prepare(
          `SELECT i.*, s.token AS share_token, s.permission AS share_permission, s.enabled AS share_enabled
           FROM items i
           LEFT JOIN shares s ON s.item_id = i.id
           WHERE i.id = ? AND i.user_id = ?`
        )
        .get(req.params.id, req.user.id);

      if (!row) {
        return res.status(404).json({ error: 'Item not found' });
      }

      const breadcrumbs = row.parent_id ? getBreadcrumbs(db, req.user.id, row.parent_id) : [];
      return res.json({ item: serializeItem(row), breadcrumbs });
    } catch (err) {
      console.error('Get item error:', err);
      return res.status(500).json({ error: 'Failed to load item details' });
    }
  });

  // Rename, star/unstar, or move item
  router.patch('/:id', (req, res) => {
    try {
      const db = getDb();
      const userId = req.user.id;
      const item = db
        .prepare('SELECT * FROM items WHERE id = ? AND user_id = ?')
        .get(req.params.id, userId);

      if (!item) {
        return res.status(404).json({ error: 'Item not found' });
      }

      const now = new Date().toISOString();
      let nextName = item.name;
      let nextExt = item.extension;
      let nextStarred = item.is_starred;
      let nextParentId = item.parent_id;

      if (typeof req.body?.name === 'string') {
        const trimmed = req.body.name.trim();
        if (!trimmed) {
          return res.status(400).json({ error: 'Name cannot be empty' });
        }
        if (trimmed.includes('/') || trimmed.includes('\\')) {
          return res.status(400).json({ error: 'Name cannot contain slashes' });
        }
        nextName = trimmed;
        if (item.type === 'file') {
          nextExt = path.extname(trimmed).replace(/^\./, '').toLowerCase() || null;
        }
      }

      if (typeof req.body?.isStarred === 'boolean') {
        nextStarred = req.body.isStarred ? 1 : 0;
      }

      if (Object.prototype.hasOwnProperty.call(req.body || {}, 'parentId')) {
        const targetParentId = req.body.parentId ? String(req.body.parentId) : null;
        if (targetParentId === item.id) {
          return res.status(400).json({ error: 'Cannot move a folder into itself' });
        }
        if (targetParentId) {
          const targetFolder = db
            .prepare("SELECT id FROM items WHERE id = ? AND user_id = ? AND type = 'folder' AND is_trashed = 0")
            .get(targetParentId, userId);
          if (!targetFolder) {
            return res.status(404).json({ error: 'Destination folder not found' });
          }
          if (item.type === 'folder') {
            const descendants = getDescendantIds(db, userId, item.id);
            if (descendants.some((d) => d.id === targetParentId)) {
              return res.status(400).json({ error: 'Cannot move a folder into its own subfolder' });
            }
          }
        }
        nextParentId = targetParentId;
      }

      db.prepare(
        `UPDATE items
         SET name = ?, extension = ?, is_starred = ?, parent_id = ?, updated_at = ?
         WHERE id = ? AND user_id = ?`
      ).run(nextName, nextExt, nextStarred, nextParentId, now, item.id, userId);

      const updated = db
        .prepare(
          `SELECT i.*, s.token AS share_token, s.permission AS share_permission, s.enabled AS share_enabled
           FROM items i
           LEFT JOIN shares s ON s.item_id = i.id
           WHERE i.id = ?`
        )
        .get(item.id);
      return res.json({ item: serializeItem(updated) });
    } catch (err) {
      console.error('Update item error:', err);
      return res.status(500).json({ error: 'Failed to update item' });
    }
  });

  // Soft delete (Move to Trash)
  router.post('/:id/trash', (req, res) => {
    try {
      const db = getDb();
      const userId = req.user.id;
      const item = db.prepare('SELECT * FROM items WHERE id = ? AND user_id = ?').get(req.params.id, userId);
      if (!item) {
        return res.status(404).json({ error: 'Item not found' });
      }

      const now = new Date().toISOString();
      const descendants = getDescendantIds(db, userId, item.id);
      const tx = db.transaction(() => {
        const stmt = db.prepare(
          'UPDATE items SET is_trashed = 1, trashed_at = COALESCE(trashed_at, ?), updated_at = ? WHERE id = ? AND user_id = ?'
        );
        for (const d of descendants) {
          stmt.run(now, now, d.id, userId);
        }
      });
      tx();

      return res.json({ success: true });
    } catch (err) {
      console.error('Trash item error:', err);
      return res.status(500).json({ error: 'Failed to move item to trash' });
    }
  });

  // Restore from Trash
  router.post('/:id/restore', (req, res) => {
    try {
      const db = getDb();
      const userId = req.user.id;
      const item = db.prepare('SELECT * FROM items WHERE id = ? AND user_id = ?').get(req.params.id, userId);
      if (!item) {
        return res.status(404).json({ error: 'Item not found' });
      }

      const now = new Date().toISOString();
      let newParentId = item.parent_id;
      if (newParentId) {
        const parent = db
          .prepare('SELECT id, is_trashed FROM items WHERE id = ? AND user_id = ?')
          .get(newParentId, userId);
        if (!parent || parent.is_trashed) {
          newParentId = null;
        }
      }

      const descendants = getDescendantIds(db, userId, item.id);
      const tx = db.transaction(() => {
        db.prepare(
          'UPDATE items SET parent_id = ?, is_trashed = 0, trashed_at = NULL, updated_at = ? WHERE id = ? AND user_id = ?'
        ).run(newParentId, now, item.id, userId);

        const stmt = db.prepare(
          'UPDATE items SET is_trashed = 0, trashed_at = NULL, updated_at = ? WHERE id = ? AND user_id = ?'
        );
        for (const d of descendants) {
          if (d.id !== item.id) {
            stmt.run(now, d.id, userId);
          }
        }
      });
      tx();

      return res.json({ success: true });
    } catch (err) {
      console.error('Restore item error:', err);
      return res.status(500).json({ error: 'Failed to restore item' });
    }
  });

  // Empty Trash
  router.delete('/trash/empty', async (req, res) => {
    try {
      const db = getDb();
      const userId = req.user.id;
      const trashedFiles = db
        .prepare("SELECT storage_key FROM items WHERE user_id = ? AND is_trashed = 1 AND type = 'file'")
        .all(userId);

      db.prepare('DELETE FROM items WHERE user_id = ? AND is_trashed = 1').run(userId);

      for (const file of trashedFiles) {
        await storage.delete(file.storage_key);
      }

      return res.json({ success: true });
    } catch (err) {
      console.error('Empty trash error:', err);
      return res.status(500).json({ error: 'Failed to empty trash' });
    }
  });

  // Permanent delete
  router.delete('/:id', async (req, res) => {
    try {
      const db = getDb();
      const userId = req.user.id;
      const item = db.prepare('SELECT * FROM items WHERE id = ? AND user_id = ?').get(req.params.id, userId);
      if (!item) {
        return res.status(404).json({ error: 'Item not found' });
      }

      const descendants = getDescendantIds(db, userId, item.id);
      db.prepare('DELETE FROM items WHERE id = ? AND user_id = ?').run(item.id, userId);

      for (const d of descendants) {
        if (d.type === 'file' && d.storage_key) {
          await storage.delete(d.storage_key);
        }
      }

      return res.json({ success: true });
    } catch (err) {
      console.error('Permanent delete error:', err);
      return res.status(500).json({ error: 'Failed to permanently delete item' });
    }
  });

  // Stream file content for preview or download (supports HTTP Range for audio/video)
  router.get('/:id/content', async (req, res) => {
    try {
      const db = getDb();
      const item = db
        .prepare("SELECT * FROM items WHERE id = ? AND user_id = ? AND type = 'file'")
        .get(req.params.id, req.user.id);

      if (!item || !item.storage_key) {
        return res.status(404).json({ error: 'File not found' });
      }

      const stat = await storage.stat(item.storage_key);
      const total = stat.size;
      const mimeType = item.mime_type || 'application/octet-stream';
      const isDownload = req.query.download === '1';

      db.prepare('UPDATE items SET last_accessed_at = ? WHERE id = ?').run(new Date().toISOString(), item.id);

      const safeFilename = encodeURIComponent(item.name);
      res.setHeader('Content-Type', mimeType);
      res.setHeader(
        'Content-Disposition',
        `${isDownload ? 'attachment' : 'inline'}; filename*=UTF-8''${safeFilename}`
      );
      res.setHeader('Accept-Ranges', 'bytes');

      const range = req.headers.range;
      if (range && total > 0) {
        const parts = range.replace(/bytes=/, '').split('-');
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : total - 1;
        if (Number.isNaN(start) || start >= total || end >= total || start > end) {
          res.status(416).setHeader('Content-Range', `bytes */${total}`);
          return res.end();
        }
        const chunkSize = end - start + 1;
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', chunkSize);
        const stream = storage.getReadStream(item.storage_key, { start, end });
        stream.on('error', () => res.end());
        return stream.pipe(res);
      }

      res.setHeader('Content-Length', total);
      const stream = storage.getReadStream(item.storage_key);
      stream.on('error', () => res.end());
      return stream.pipe(res);
    } catch (err) {
      console.error('Stream file error:', err);
      return res.status(404).json({ error: 'File content not available' });
    }
  });

  // Read text content for code/text preview
  router.get('/:id/text', async (req, res) => {
    try {
      const db = getDb();
      const item = db
        .prepare("SELECT * FROM items WHERE id = ? AND user_id = ? AND type = 'file'")
        .get(req.params.id, req.user.id);

      if (!item || !item.storage_key) {
        return res.status(404).json({ error: 'File not found' });
      }

      if (item.size > 2 * 1024 * 1024) {
        return res.status(413).json({ error: 'File is too large for inline text preview' });
      }

      const buf = await storage.readBuffer(item.storage_key);
      db.prepare('UPDATE items SET last_accessed_at = ? WHERE id = ?').run(new Date().toISOString(), item.id);
      return res.json({ content: buf.toString('utf8') });
    } catch (err) {
      console.error('Read text error:', err);
      return res.status(500).json({ error: 'Failed to read file text' });
    }
  });

  return router;
}
