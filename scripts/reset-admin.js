import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import sqlite3 from 'sqlite3';
import bcrypt from 'bcryptjs';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.join(__dirname, '..');
const DB_PATH = process.env.DB_PATH || path.join(root, 'data.db');

function getArg(flag) {
  const idx = process.argv.indexOf(flag);
  if (idx === -1) return '';
  return process.argv[idx + 1] || '';
}

const emailRaw = (getArg('--email') || process.env.ADMIN_EMAIL || '').trim();
const email = emailRaw.replace(/^['"]+|['"]+$/g, '').toLowerCase().trim();
const password = getArg('--password');
const name = getArg('--name') || 'Admin';

if (!email || !password) {
  console.error('Usage: node scripts/reset-admin.js --email you@example.com --password NEW_PASS [--name "Admin Name"]');
  process.exit(1);
}

const db = new sqlite3.Database(DB_PATH);
const run = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
const get = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });

async function main() {
  await run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      plan TEXT NOT NULL DEFAULT 'free',
      ai_used_date TEXT,
      ai_used_count INTEGER DEFAULT 0,
      created_at TEXT NOT NULL
    )
  `);

  const password_hash = await bcrypt.hash(String(password), 10);
  const variants = Array.from(new Set([email, emailRaw, `"${email}"`, `'${email}'`].filter(Boolean)));
  const placeholders = variants.map(() => '?').join(',');
  const rows = variants.length
    ? await new Promise((resolve, reject) => {
        db.all(`SELECT id, email FROM users WHERE email IN (${placeholders})`, variants, (err, rs) => {
          if (err) reject(err);
          else resolve(rs);
        });
      })
    : [];

  if (rows.length) {
    for (const row of rows) {
      await run('UPDATE users SET password_hash = ?, role = ? WHERE id = ?', [password_hash, 'admin', row.id]);
    }
    console.log(`Admin password updated for ${email}`);
  } else {
    await run(
      'INSERT INTO users (name, email, phone, password_hash, role, plan, created_at) VALUES (?,?,?,?,?,?,?)',
      [name, email, '', password_hash, 'admin', 'free', new Date().toISOString()]
    );
    console.log(`Admin user created: ${email}`);
  }
  db.close();
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});
