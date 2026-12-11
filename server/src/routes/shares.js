import express from 'express';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../db/database.js';
import { requireAuth } from '../middleware/auth.js';

export function createSharesRouter(storage) {
  const router = express.Router();

  function formatShare(row) {
    if (!row) return null;
    return {
      id: row.id,
      itemId: row.item_id,
      token: row.token,
      permission: row.permission,
      enabled: Boolean(row.enabled),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  // Authenticated: create or update share link for an item
  router.post('/items/:itemId', requireAuth, (req, res) => {
    try {
      const db = getDb();
      const item = db
        .prepare('SELECT id, user_id FROM items WHERE id = ? AND user_id = ?')
        .get(req.params.itemId, req.user.id);

      if (!item) {
        return res.status(404).json({ error: 'Item not found' });
      }

      const permission = req.body?.permission === 'editor' ? 'editor' : 'viewer';
      const enabled = req.body?.enabled !== undefined ? (req.body.enabled ? 1 : 0) : 1;
      const now = new Date().toISOString();

      const existing = db.prepare('SELECT * FROM shares WHERE item_id = ?').get(item.id);
      if (existing) {
        db.prepare('UPDATE shares SET permission = ?, enabled = ?, updated_at = ? WHERE id = ?').run(
          permission,
          enabled,
          now,
          existing.id
        );
        const updated = db.prepare('SELECT * FROM shares WHERE id = ?').get(existing.id);
        return res.json({ share: formatShare(updated) });
      }

      const id = uuidv4();
      const token = crypto.randomBytes(12).toString('base64url');
      db.prepare(
        `INSERT INTO shares (id, item_id, user_id, token, permission, enabled, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(id, item.id, req.user.id, token, permission, enabled, now, now);

      const created = db.prepare('SELECT * FROM shares WHERE id = ?').get(id);
      return res.status(201).json({ share: formatShare(created) });
    } catch (err) {
      console.error('Create/update share error:', err);
      return res.status(500).json({ error: 'Failed to manage share link' });
    }
  });

  // Authenticated: revoke/disable share link
  router.delete('/items/:itemId', requireAuth, (req, res) => {
    try {
      const db = getDb();
      db.prepare('DELETE FROM shares WHERE item_id = ? AND user_id = ?').run(req.params.itemId, req.user.id);
      return res.json({ success: true });
    } catch (err) {
      console.error('Delete share error:', err);
      return res.status(500).json({ error: 'Failed to revoke share link' });
    }
  });

  // Public: view shared item metadata
  router.get('/public/:token', (req, res) => {
    try {
      const db = getDb();
      const row = db
        .prepare(
          `SELECT s.permission, s.enabled, i.id, i.name, i.type, i.mime_type, i.extension, i.size, i.updated_at, u.name AS owner_name
           FROM shares s
           JOIN items i ON i.id = s.item_id
           JOIN users u ON u.id = s.user_id
           WHERE s.token = ? AND s.enabled = 1 AND i.is_trashed = 0`
        )
        .get(req.params.token);

      if (!row) {
        return res.status(404).json({ error: 'Shared link is invalid or has been disabled' });
      }

      return res.json({
        share: {
          permission: row.permission,
          ownerName: row.owner_name,
          item: {
            id: row.id,
            name: row.name,
            type: row.type,
            mimeType: row.mime_type,
            extension: row.extension,
            size: row.size,
            updatedAt: row.updated_at,
          },
        },
      });
    } catch (err) {
      console.error('Public share metadata error:', err);
      return res.status(500).json({ error: 'Failed to load shared item' });
    }
  });

  // Public: stream shared file content
  router.get('/public/:token/content', async (req, res) => {
    try {
      const db = getDb();
      const row = db
        .prepare(
          `SELECT i.*
           FROM shares s
           JOIN items i ON i.id = s.item_id
           WHERE s.token = ? AND s.enabled = 1 AND i.is_trashed = 0 AND i.type = 'file'`
        )
        .get(req.params.token);

      if (!row || !row.storage_key) {
        return res.status(404).json({ error: 'Shared file not found' });
      }

      const stat = await storage.stat(row.storage_key);
      const isDownload = req.query.download === '1';
      res.setHeader('Content-Type', row.mime_type || 'application/octet-stream');
      res.setHeader(
        'Content-Disposition',
        `${isDownload ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(row.name)}`
      );
      res.setHeader('Content-Length', stat.size);

      const stream = storage.getReadStream(row.storage_key);
      stream.on('error', () => res.end());
      return stream.pipe(res);
    } catch (err) {
      console.error('Public share content error:', err);
      return res.status(404).json({ error: 'File unavailable' });
    }
  });

  return router;
}
