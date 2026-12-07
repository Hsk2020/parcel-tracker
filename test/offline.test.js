'use strict';
/* Exercise the production service worker with a cache and a disconnected network. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const origin = 'http://localhost';
const publicDir = path.join(__dirname, '../public');
const listeners = {};
const cached = new Map();
const cache = {
  async addAll(paths) {
    for (const pathname of paths) {
      const file = pathname.endsWith('/') ? pathname + 'index.html' : pathname;
      cached.set(pathname, fs.readFileSync(path.join(publicDir, file)));
    }
  },
  async match(key) { return cached.get(key); }
};
vm.runInNewContext(fs.readFileSync(path.join(publicDir, 'sw.js'), 'utf8'), {
  self: { addEventListener(name, handler) { listeners[name] = handler; }, skipWaiting() {} },
  caches: { async open() { return cache; } },
  location: { origin }, URL, Response,
  fetch: async () => { throw new Error('Offline'); }
});

(async () => {
  let installed;
  listeners.install({ waitUntil(work) { installed = work; } });
  await installed;
  for (const route of ['', 'vaikunthapali', 'chaturanga', 'ludo', 'privacy']) {
    for (const suffix of ['/', '/index.html']) {
      const pathname = route ? '/' + route + suffix : suffix;
      let served;
      listeners.fetch({
        request: { method: 'GET', mode: 'navigate', url: origin + pathname + '?from=test' },
        respondWith(work) { served = work; }
      });
      const file = path.join(publicDir, route, 'index.html');
      assert.deepEqual(await served, fs.readFileSync(file), pathname);
    }
  }
  for (let i = 1; i <= 12; i++) {
    const art = cached.get('/vaikunthapali/art/square-' + i + '.webp');
    assert.equal(art.toString('ascii', 8, 12), 'WEBP');
  }
  console.log('Offline routes and all 12 first-row illustrations passed');
})().catch(err => { console.error(err); process.exitCode = 1; });
