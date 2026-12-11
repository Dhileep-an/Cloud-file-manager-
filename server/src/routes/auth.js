import express from 'express';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../db/database.js';
import { config } from '../config.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { seedDemoUser } from '../db/seed.js';

export function createAuthRouter(storage) {
  const router = express.Router();

  function formatUser(user, db) {
    const usage = db
      .prepare("SELECT COALESCE(SUM(size), 0) AS used_bytes FROM items WHERE user_id = ? AND type = 'file'")
      .get(user.id);
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      isDemo: Boolean(user.is_demo),
      quotaBytes: user.quota_bytes,
      usedBytes: usage?.used_bytes ?? 0,
      createdAt: user.created_at,
    };
  }

  router.post('/register', async (req, res) => {
    try {
      const { name, email, password } = req.body ?? {};
      if (!name?.trim() || !email?.trim() || !password || password.length < 4) {
        return res.status(400).json({ error: 'Name, valid email, and password (min 4 chars) are required' });
      }

      const normalizedEmail = email.trim().toLowerCase();
      const db = getDb();
      const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
      if (existing) {
        return res.status(409).json({ error: 'An account with this email already exists' });
      }

      const id = uuidv4();
      const now = new Date().toISOString();
      const passwordHash = await bcrypt.hash(password, 10);

      db.prepare(
        `INSERT INTO users (id, name, email, password_hash, is_demo, quota_bytes, created_at)
         VALUES (?, ?, ?, ?, 0, ?, ?)`
      ).run(id, name.trim(), normalizedEmail, passwordHash, config.defaultQuotaBytes, now);

      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
      const token = signToken(user);

      return res.status(201).json({ token, user: formatUser(user, db) });
    } catch (err) {
      console.error('Register error:', err);
      return res.status(500).json({ error: 'Failed to create account' });
    }
  });

  router.post('/login', async (req, res) => {
    try {
      const { email, password } = req.body ?? {};
      if (!email?.trim() || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
      }

      const normalizedEmail = email.trim().toLowerCase();
      const db = getDb();
      const user = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail);
      if (!user) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      const matches = await bcrypt.compare(password, user.password_hash);
      if (!matches) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      const token = signToken(user);
      return res.json({ token, user: formatUser(user, db) });
    } catch (err) {
      console.error('Login error:', err);
      return res.status(500).json({ error: 'Failed to sign in' });
    }
  });

  router.post('/demo', async (req, res) => {
    try {
      const db = getDb();
      const user = await seedDemoUser(db, storage);
      const token = signToken(user);
      return res.json({ token, user: formatUser(user, db) });
    } catch (err) {
      console.error('Demo login error:', err);
      return res.status(500).json({ error: 'Failed to sign in with demo account' });
    }
  });

  router.get('/me', requireAuth, (req, res) => {
    const db = getDb();
    return res.json({ user: formatUser(req.user, db) });
  });

  return router;
}
