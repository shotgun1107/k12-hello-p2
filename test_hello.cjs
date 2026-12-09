'use strict';

const assert = require('node:assert/strict');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const test = require('node:test');
const { openVisits, reply } = require('./server.cjs');

test('S0 initializes one visits row and preserves updates on reopen', () => {
  const dir = mkdtempSync(join(tmpdir(), 'k12-hello-'));
  const path = join(dir, 'db.sqlite');
  let visits = openVisits(path);
  try {
    const ro = new DatabaseSync(path, { readOnly: true });
    try {
      assert.equal(ro.prepare('SELECT total FROM visits WHERE id = 1').get().total, 0);
    } finally {
      ro.close();
    }
    assert.equal(visits.hit(), 1n);
    visits.close();
    visits = null;
    visits = openVisits(path);
    assert.equal(visits.hit(), 2n);
  } finally {
    visits?.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('only GET / increments; health and version are read-only', () => {
  const sha = 'ab'.repeat(20);
  let count = 0;
  const visits = { hit: () => ++count };
  assert.deepEqual(reply('GET', '/healthz', visits, sha).slice(0, 1), [200]);
  assert.deepEqual(JSON.parse(reply('GET', '/healthz', visits, sha)[2]), { ok: true });
  assert.deepEqual(JSON.parse(reply('GET', '/version', visits, sha)[2]), { version: sha });
  assert.equal(reply('HEAD', '/', visits, sha)[0], 405);
  assert.equal(reply('POST', '/', visits, sha)[0], 405);
  assert.equal(reply('GET', '/missing', visits, sha)[0], 404);
  assert.equal(count, 0);
  const landing = reply('GET', '/?ref=smoke', visits, sha);
  assert.equal(landing[0], 200);
  assert.match(landing[2], /<h1>hello<\/h1><p>Visits: 1<\/p>/);
});
