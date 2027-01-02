// node scripts/check-server.mjs: the local server survives bad URLs, answers only to its own
// host name, and never serves the data folder or dotfiles.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';

const PORT = 18000 + Math.floor(Math.random() * 1000);
const root = new URL('../', import.meta.url);
// The data folder moved (VTUBER_DATA), inside the project so it can be asked for: both it and an old data/ stay private.
const moved = fs.mkdtempSync(path.join(fileURLToPath(root), 'check-data-'));
fs.mkdirSync(new URL('data/', root), { recursive: true });
const markers = [new URL('data/check-server.txt', root), path.join(moved, 'check-server.txt')];
const server = spawn(process.execPath, ['server.js'], { cwd: root, env: { ...process.env, PORT: String(PORT), VTUBER_DATA: moved }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((resolve, reject) => {
  server.stdout.on('data', (d) => d.includes('running') && resolve());
  server.on('exit', (code) => reject(new Error(`server exited (${code})`)));
});
for (const m of markers) fs.writeFileSync(m, 'private');

// Raw requests, so the path and Host header go out exactly as written.
const get = (path, host = `localhost:${PORT}`) => new Promise((resolve, reject) => {
  http.get({ port: PORT, host: '127.0.0.1', path, headers: { Host: host } }, (res) => { res.resume(); resolve(res.statusCode); }).on('error', reject);
});
const ws = (host) => new Promise((resolve) => {
  const s = new WebSocket(`ws://127.0.0.1:${PORT}/ws`, { headers: { Host: host } });
  s.on('open', () => { s.close(); resolve('open'); });
  s.on('error', () => resolve('refused'));
});

try {
  assert.equal(await get('/%'), 400);
  assert.equal(await get('/index.html'), 200, 'server still up after a malformed URL');
  assert.equal(await get('/index.html', `127.0.0.1:${PORT}`), 200);
  assert.equal(await get('/index.html', `evil.example:${PORT}`), 421);
  assert.equal(await get('/api/state', 'evil.example'), 421);
  assert.equal(await get('/data/check-server.txt'), 404);
  assert.equal(await get('/vendor/three/../../data/check-server.txt'), 404);
  assert.equal(await get(`/${path.basename(moved)}/check-server.txt`), 404, 'moved data folder');
  assert.equal(await get('/.gitignore'), 404);
  // Other spellings of the same files on Windows.
  for (const p of ['/DATA/check-server.txt', '/data%5Ccheck-server.txt']) assert.equal(await get(p), 404, p);
  for (const p of ['/data::$INDEX_ALLOCATION/check-server.txt', '/GITIGN~1', '/%00']) assert.equal(await get(p), 400, p);
  assert.equal(await get('/index.html'), 200, 'server still up after a NUL');
  assert.equal(await ws(`localhost:${PORT}`), 'open');
  assert.equal(await ws(`evil.example:${PORT}`), 'refused');
  console.log('ok: server rejects bad URLs, foreign hosts, data and dotfiles');
} finally {
  const closed = new Promise((resolve) => server.on('close', resolve));
  server.kill();
  await closed;
  for (const m of markers) fs.rmSync(m, { force: true });
  fs.rmSync(moved, { recursive: true, force: true });
}
