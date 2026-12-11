import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config.js';
import { getDb } from './database.js';
import { createStorageProvider } from '../storage/storageProvider.js';

function createMinimalPdfBuffer(title, lines) {
  const escapedLines = [title, '', ...lines].map((l) =>
    l.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
  );
  const textOps = escapedLines
    .map((line, idx) => `BT /F1 ${idx === 0 ? 18 : 11} Tf 54 ${740 - idx * 20} Td (${line}) Tj ET`)
    .join('\n');

  const streamContent = `${textOps}\n`;
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    `5 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}endstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefStart = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

function createToneWavBuffer(durationSec = 1.5, freq = 440) {
  const sampleRate = 22050;
  const numSamples = Math.floor(sampleRate * durationSec);
  const dataSize = numSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM
  buffer.writeUInt16LE(1, 20); // AudioFormat = 1
  buffer.writeUInt16LE(1, 22); // Mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const envelope = Math.min(1, t * 10) * Math.max(0, 1 - t / durationSec);
    const sample = Math.sin(2 * Math.PI * freq * t) * 0.25 * envelope;
    buffer.writeInt16LE(Math.round(sample * 32767), 44 + i * 2);
  }
  return buffer;
}

export async function seedDemoUser(db, storage) {
  const demoEmail = 'demo@aerodrive.app';
  const existing = db.prepare('SELECT * FROM users WHERE email = ?').get(demoEmail);
  if (existing) {
    return existing;
  }

  const userId = 'demo-user-001';
  const now = Date.now();
  const iso = (offsetMinutes = 0) => new Date(now - offsetMinutes * 60_000).toISOString();
  const passwordHash = await bcrypt.hash('demo1234', 10);

  db.prepare(
    `INSERT INTO users (id, name, email, password_hash, is_demo, quota_bytes, created_at)
     VALUES (?, ?, ?, ?, 1, ?, ?)`
  ).run(userId, 'Alex Mercer (Demo)', demoEmail, passwordHash, config.defaultQuotaBytes, iso(1440));

  const insertFolder = db.prepare(
    `INSERT INTO items (id, user_id, parent_id, name, type, size, is_starred, is_trashed, created_at, updated_at, last_accessed_at)
     VALUES (?, ?, ?, ?, 'folder', 0, ?, ?, ?, ?, ?)`
  );

  const insertFile = db.prepare(
    `INSERT INTO items (id, user_id, parent_id, name, type, mime_type, extension, size, storage_key, is_starred, is_trashed, trashed_at, created_at, updated_at, last_accessed_at)
     VALUES (?, ?, ?, ?, 'file', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

  // Root folders
  const fProjects = uuidv4();
  const fDocuments = uuidv4();
  const fMedia = uuidv4();
  const fEngineering = uuidv4();

  insertFolder.run(fProjects, userId, null, 'Projects', 1, 0, iso(900), iso(120), iso(120));
  insertFolder.run(fDocuments, userId, null, 'Documents', 0, 0, iso(850), iso(240), iso(240));
  insertFolder.run(fMedia, userId, null, 'Media & Assets', 0, 0, iso(800), iso(180), iso(180));
  insertFolder.run(fEngineering, userId, null, 'Engineering', 1, 0, iso(750), iso(60), iso(60));

  // Nested folders under Projects (My Drive > Projects > Design > Brand Kit)
  const fDesign = uuidv4();
  const fBrandKit = uuidv4();
  const fLaunch = uuidv4();
  const fBackend = uuidv4();

  insertFolder.run(fDesign, userId, fProjects, 'Design', 1, 0, iso(700), iso(90), iso(90));
  insertFolder.run(fBrandKit, userId, fDesign, 'Brand Kit', 0, 0, iso(680), iso(45), iso(45));
  insertFolder.run(fLaunch, userId, fProjects, 'Q4 Product Launch', 0, 0, iso(650), iso(150), iso(150));
  insertFolder.run(fBackend, userId, fEngineering, 'Backend API', 0, 0, iso(640), iso(35), iso(35));

  async function addSeedFile({
    parentId = null,
    name,
    mimeType,
    extension,
    content,
    starred = 0,
    trashed = 0,
    offsetMinutes = 30,
  }) {
    const fileId = uuidv4();
    const buf = Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8');
    const { storageKey, size } = await storage.saveBuffer({
      userId,
      fileId,
      originalName: name,
      buffer: buf,
    });
    const ts = iso(offsetMinutes);
    insertFile.run(
      fileId,
      userId,
      parentId,
      name,
      mimeType,
      extension,
      size,
      storageKey,
      starred,
      trashed,
      trashed ? ts : null,
      ts,
      ts,
      ts
    );
    return fileId;
  }

  const heroBannerSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="50%" stop-color="#1e3a8a"/>
      <stop offset="100%" stop-color="#06b6d4"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="40%" r="55%">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#0f172a" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <circle cx="960" cy="140" r="180" fill="#22d3ee" fill-opacity="0.12"/>
  <circle cx="240" cy="510" r="220" fill="#6366f1" fill-opacity="0.16"/>
  <rect x="110" y="130" width="980" height="370" rx="28" fill="#0f172a" fill-opacity="0.55" stroke="#ffffff" stroke-opacity="0.18"/>
  <text x="170" y="265" font-family="system-ui, -apple-system, sans-serif" font-size="62" font-weight="700" fill="#f8fafc">AeroDrive Cloud 2.0</text>
  <text x="170" y="330" font-family="system-ui, -apple-system, sans-serif" font-size="28" fill="#bae6fd">Unified storage, instant previews &amp; team permissions</text>
  <rect x="170" y="380" width="210" height="52" rx="12" fill="#38bdf8"/>
  <text x="220" y="414" font-family="system-ui, -apple-system, sans-serif" font-size="20" font-weight="600" fill="#0f172a">Launch Workspace</text>
</svg>`;

  const architectureSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540">
  <rect width="960" height="540" fill="#f8fafc"/>
  <text x="48" y="64" font-family="system-ui, sans-serif" font-size="28" font-weight="700" fill="#0f172a">System Architecture — Pluggable Storage</text>
  <rect x="60" y="130" width="220" height="120" rx="16" fill="#eff6ff" stroke="#3b82f6" stroke-width="2"/>
  <text x="170" y="185" text-anchor="middle" font-family="system-ui, sans-serif" font-size="20" font-weight="600" fill="#1e3a8a">React + Vite UI</text>
  <text x="170" y="215" text-anchor="middle" font-family="system-ui, sans-serif" font-size="14" fill="#3b82f6">Drag &amp; Drop + Previews</text>
  <rect x="370" y="130" width="220" height="120" rx="16" fill="#ecfdf5" stroke="#10b981" stroke-width="2"/>
  <text x="480" y="185" text-anchor="middle" font-family="system-ui, sans-serif" font-size="20" font-weight="600" fill="#065f46">Express REST API</text>
  <text x="480" y="215" text-anchor="middle" font-family="system-ui, sans-serif" font-size="14" fill="#059669">Multer + Range Streaming</text>
  <rect x="680" y="130" width="220" height="120" rx="16" fill="#f5f3ff" stroke="#8b5cf6" stroke-width="2"/>
  <text x="790" y="185" text-anchor="middle" font-family="system-ui, sans-serif" font-size="20" font-weight="600" fill="#4c1d95">SQLite Metadata</text>
  <text x="790" y="215" text-anchor="middle" font-family="system-ui, sans-serif" font-size="14" fill="#7c3aed">WAL Mode + Recursive CTEs</text>
  <rect x="370" y="330" width="530" height="130" rx="16" fill="#fff7ed" stroke="#f97316" stroke-width="2"/>
  <text x="635" y="388" text-anchor="middle" font-family="system-ui, sans-serif" font-size="20" font-weight="600" fill="#9a3412">StorageProvider Abstraction</text>
  <text x="635" y="418" text-anchor="middle" font-family="system-ui, sans-serif" font-size="14" fill="#ea580c">Local Disk (/uploads) &lt;--&gt; S3-Compatible Provider</text>
  <line x1="280" y1="190" x2="370" y2="190" stroke="#64748b" stroke-width="2.5"/>
  <line x1="590" y1="190" x2="680" y2="190" stroke="#64748b" stroke-width="2.5"/>
  <line x1="480" y1="250" x2="480" y2="330" stroke="#64748b" stroke-width="2.5"/>
</svg>`;

  const brandMarkSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600">
  <rect width="600" height="600" rx="120" fill="#1d4ed8"/>
  <path d="M180 390c-44 0-80-34-80-78 0-39 28-72 66-77 14-56 64-97 124-97 71 0 128 57 128 128 0 4 0 8-.5 12 45 7 79.5 46 79.5 93 0 52-42 94-94 94H180z" fill="#ffffff"/>
  <path d="M275 265l55 55-55 55v-35h-65v-40h65v-35z" fill="#1d4ed8"/>
</svg>`;

  const readmeContent = `# AeroDrive Workspace Guide

Welcome to **AeroDrive**! This demo workspace includes nested folders, rich media, code files, and PDFs so you can test every feature right away.

## What's Included
- \`Projects > Design > Brand Kit\`: Visual assets & SVG illustrations
- \`Documents\`: Q4 Product Roadmap PDF & meeting notes
- \`Engineering > Backend API\`: TypeScript, Python, SQL, and JSON configs
- \`Media & Assets\`: Audio tone sample and hero artwork

## Try These Actions
1. **Drag & drop** any file from your computer anywhere onto the browser window.
2. **Right-click** (or click the \`...\`) on any item to Rename, Move, Star, Share, or Trash.
3. **Click any file** to open the rich preview modal or inspect metadata in the details drawer.
`;

  const tsSample = `export interface StorageObject {
  key: string;
  size: number;
  mimeType: string;
  etag?: string;
}

export interface StorageProvider {
  saveBuffer(params: {
    userId: string;
    fileId: string;
    originalName: string;
    buffer: Buffer;
  }): Promise<{ storageKey: string; size: number }>;

  getReadStream(storageKey: string, range?: { start: number; end: number }): NodeJS.ReadableStream;
  delete(storageKey: string): Promise<void>;
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return \`\${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} \${units[i]}\`;
}
`;

  const configJson = JSON.stringify(
    {
      service: 'aerodrive-api',
      version: '2.4.0',
      storage: {
        provider: 'local',
        s3CompatibleReady: true,
        maxUploadMb: 100,
        chunkStreaming: true,
      },
      quota: {
        defaultGb: 15,
        warnThresholdPercent: 85,
      },
    },
    null,
    2
  );

  const pythonScript = `"""Batch integrity verifier for local/S3 storage keys."""
import hashlib
from pathlib import Path


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


if __name__ == "__main__":
    uploads = Path("server/uploads")
    for item in uploads.rglob("*"):
        if item.is_file():
            print(f"{item.name}: {sha256_file(item)[:12]}")
`;

  const sqlSample = `-- Recursive folder ancestor lookup (breadcrumbs)
WITH RECURSIVE ancestors AS (
  SELECT id, parent_id, name, 0 AS depth
  FROM items
  WHERE id = :folder_id AND user_id = :user_id
  UNION ALL
  SELECT i.id, i.parent_id, i.name, a.depth + 1
  FROM items i
  JOIN ancestors a ON i.id = a.parent_id
)
SELECT id, name FROM ancestors ORDER BY depth DESC;
`;

  const roadmapPdf = createMinimalPdfBuffer('AeroDrive Q4 Product Roadmap 2026', [
    'Prepared by: Product & Platform Team',
    'Status: Approved for Engineering Execution',
    '1. Pluggable S3-compatible object storage adapter',
    '2. End-to-end encrypted share links with expiry controls',
    '3. Real-time collaborative comments on PDF and design previews',
    '4. Incremental folder sync client for macOS, Windows, and Linux',
    'Target Availability: Q4 2026',
  ]);

  const audioWav = createToneWavBuffer(1.8, 523.25);

  const sharedRoadmapId = await addSeedFile({
    parentId: null,
    name: 'README.md',
    mimeType: 'text/markdown',
    extension: 'md',
    content: readmeContent,
    starred: 1,
    offsetMinutes: 15,
  });

  await addSeedFile({
    parentId: fDocuments,
    name: 'Q4-Roadmap-2026.pdf',
    mimeType: 'application/pdf',
    extension: 'pdf',
    content: roadmapPdf,
    starred: 1,
    offsetMinutes: 25,
  });

  await addSeedFile({
    parentId: fDocuments,
    name: 'Release-Checklist.txt',
    mimeType: 'text/plain',
    extension: 'txt',
    content:
      'Release Checklist\n[x] SQLite WAL mode enabled\n[x] Range streaming for audio/video\n[x] Light/Dark theme persistence\n[ ] Configure S3 bucket credentials for production\n',
    offsetMinutes: 110,
  });

  await addSeedFile({
    parentId: fDesign,
    name: 'System-Architecture.svg',
    mimeType: 'image/svg+xml',
    extension: 'svg',
    content: architectureSvg,
    starred: 1,
    offsetMinutes: 40,
  });

  await addSeedFile({
    parentId: fBrandKit,
    name: 'AeroDrive-Logo-Mark.svg',
    mimeType: 'image/svg+xml',
    extension: 'svg',
    content: brandMarkSvg,
    offsetMinutes: 55,
  });

  await addSeedFile({
    parentId: fMedia,
    name: 'Hero-Banner-2.0.svg',
    mimeType: 'image/svg+xml',
    extension: 'svg',
    content: heroBannerSvg,
    starred: 1,
    offsetMinutes: 20,
  });

  await addSeedFile({
    parentId: fMedia,
    name: 'Notification-Chime.wav',
    mimeType: 'audio/wav',
    extension: 'wav',
    content: audioWav,
    offsetMinutes: 95,
  });

  await addSeedFile({
    parentId: fLaunch,
    name: 'Launch-Metrics.csv',
    mimeType: 'text/csv',
    extension: 'csv',
    content:
      'week,active_users,files_uploaded,storage_gb\n2026-W40,1240,18900,412.5\n2026-W41,1580,24300,530.2\n2026-W42,2110,31750,695.8\n',
    offsetMinutes: 160,
  });

  await addSeedFile({
    parentId: fBackend,
    name: 'storageProvider.ts',
    mimeType: 'text/typescript',
    extension: 'ts',
    content: tsSample,
    starred: 1,
    offsetMinutes: 30,
  });

  await addSeedFile({
    parentId: fBackend,
    name: 'server-config.json',
    mimeType: 'application/json',
    extension: 'json',
    content: configJson,
    offsetMinutes: 70,
  });

  await addSeedFile({
    parentId: fEngineering,
    name: 'verify_checksums.py',
    mimeType: 'text/x-python',
    extension: 'py',
    content: pythonScript,
    offsetMinutes: 85,
  });

  await addSeedFile({
    parentId: fEngineering,
    name: 'breadcrumbs_query.sql',
    mimeType: 'application/sql',
    extension: 'sql',
    content: sqlSample,
    offsetMinutes: 130,
  });

  // Trashed item so Trash view has an immediate example to restore or delete permanently
  await addSeedFile({
    parentId: null,
    name: 'legacy-draft-notes.txt',
    mimeType: 'text/plain',
    extension: 'txt',
    content: 'Old draft notes from initial prototype. Safe to delete permanently or restore.\n',
    trashed: 1,
    offsetMinutes: 300,
  });

  // Create a pre-populated share link on README.md
  db.prepare(
    `INSERT INTO shares (id, item_id, user_id, token, permission, enabled, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'viewer', 1, ?, ?)`
  ).run(uuidv4(), sharedRoadmapId, userId, crypto.randomBytes(9).toString('base64url'), iso(15), iso(15));

  return db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
}

// Allow running directly: `node src/db/seed.js`
if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  const db = getDb();
  const storage = createStorageProvider();
  seedDemoUser(db, storage)
    .then((u) => {
      console.log(`Seeded demo user: ${u.email}`);
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
