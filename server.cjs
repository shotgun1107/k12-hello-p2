'use strict';

const { createServer } = require('node:http');
const { DatabaseSync } = require('node:sqlite');

function openVisits(path) {
  const db = new DatabaseSync(path);
  try {
    db.exec(`
      PRAGMA busy_timeout = 1500;
      CREATE TABLE IF NOT EXISTS visits (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        total INTEGER NOT NULL CHECK (total >= 0)
      );
      INSERT OR IGNORE INTO visits (id, total) VALUES (1, 0);
    `);
    const increment = db.prepare('UPDATE visits SET total = total + 1 WHERE id = 1 RETURNING total');
    increment.setReadBigInts(true);
    return { hit: () => increment.get().total, close: () => db.close() };
  } catch (err) {
    db.close();
    throw err;
  }
}

const json = (status, value) => [status, 'application/json; charset=utf-8', JSON.stringify(value)];

function reply(method, url, visits, version) {
  if (method !== 'GET') return json(405, { error: 'GET only' });
  const path = url.split('?', 1)[0];
  if (path === '/healthz') return json(200, { ok: true });
  if (path === '/version') return json(200, { version });
  if (path !== '/') return json(404, { error: 'not found' });
  return [200, 'text/html; charset=utf-8',
    '<!doctype html><meta charset="utf-8"><title>hello</title><h1>hello</h1><p>Visits: ' + visits.hit() + '</p>\n'];
}

if (require.main === module) {
  const version = process.env.K12_COMMIT;
  if (!/^[0-9a-f]{40}$/.test(version || '')) throw new Error('K12_COMMIT is required');
  process.umask(0o027);
  const visits = openVisits('/data/db.sqlite');
  const server = createServer((req, res) => {
    let result;
    try {
      result = reply(req.method, req.url, visits, version);
    } catch {
      result = json(503, { error: 'counter unavailable' });
    }
    const [status, type, body] = result;
    res.writeHead(status, {
      'Content-Type': type, 'Cache-Control': 'no-store', ...(status === 405 && { Allow: 'GET' }),
    });
    res.end(body);
  });
  server.listen(8080, '0.0.0.0');
  process.once('SIGTERM', () => server.close(() => visits.close()));
}

module.exports = { openVisits, reply };
