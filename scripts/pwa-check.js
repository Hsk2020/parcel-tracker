'use strict';
/* Checks the installable-app layer: manifest, service worker, and the board rendering offline. */
const assert = require('node:assert/strict');
const puppeteer = require('puppeteer-core');
const { server } = require('../server.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  await new Promise(res => server.listen(0, '127.0.0.1', res));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/usr/local/bin/chromium',
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  await page.goto(base, { waitUntil: 'networkidle2' });

  const manifest = await page.evaluate(async () => {
    const link = document.querySelector('link[rel="manifest"]');
    if (!link) return { ok: false, why: 'no manifest link' };
    const r = await fetch(link.href);
    const j = await r.json();
    return { ok: r.ok, status: r.status, name: j.name, icons: j.icons.length, display: j.display, start: j.start_url };
  });
  console.log('manifest', JSON.stringify(manifest));

  const sw = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return { ok: false, why: 'unsupported' };
    const reg = await navigator.serviceWorker.ready;
    const keys = await caches.keys();
    const cache = await caches.open(keys[0]);
    const entries = await cache.keys();
    return {
      ok: !!reg.active, scope: reg.scope, caches: keys,
      cached: entries.map(r => new URL(r.url).pathname).sort()
    };
  });
  console.log('sw', JSON.stringify(sw));

  // reload once online so the SW controls the page, then go offline
  await page.reload({ waitUntil: 'networkidle2' });
  const controlled = await page.evaluate(() => !!navigator.serviceWorker.controller);
  console.log('controlled by sw:', controlled);

  // A solo host must reach the first throw from the same lobby a player uses.
  await page.goto(base + '/vaikunthapali/', { waitUntil: 'domcontentloaded' });
  await page.click('#vsBot');
  await page.click('#createBtn');
  await page.waitForSelector('#startBtn', { visible: true });
  await page.click('#startBtn');
  await page.waitForFunction(() => !document.querySelector('#rollBtn').disabled);
  await page.click('#rollBtn');
  await page.waitForFunction(() => document.querySelectorAll('#log li').length > 1);
  assert.equal(await page.$$eval('#board .cell image', imgs => imgs.length), 12);
  console.log('Solo Vaikunthapali starts and a throw reaches the board');

  await page.setOfflineMode(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await sleep(1000);
  const offlineHome = await page.evaluate(() => ({
    cards: document.querySelectorAll('.gamecard').length,
    brand: document.querySelector('h1') ? document.querySelector('h1').textContent.trim() : '',
    langs: [...document.querySelectorAll('#langSel option')].length
  }));
  console.log('offline home', JSON.stringify(offlineHome));

  await page.goto(base + '/vaikunthapali/', { waitUntil: 'domcontentloaded' });
  await sleep(1200);
  const offline = await page.evaluate(() => ({
    cells: document.querySelectorAll('#board .cell').length,
    title: document.querySelector('h1') ? document.querySelector('h1').textContent : '',
    lobby: !document.getElementById('lobby').hidden,
    langs: [...document.querySelectorAll('#langSel option')].length
  }));
  console.log('offline board', JSON.stringify(offline));
  assert.equal(offline.cells, 132);

  // and the offline message when someone tries to create a room with no network
  await page.evaluate(() => { document.getElementById('nameInput').value = 'Off'; });
  await page.click('#createBtn');
  await sleep(900);
  const msg = await page.$eval('#lobbyErr', e => e.textContent.trim());
  console.log('offline create message:', JSON.stringify(msg));
  assert.ok(msg);
  assert.ok(await page.evaluate(() => localStorage.getItem('vkp.session')));
  for (const [route, selector] of [['chaturanga', '#cboard'], ['ludo', '#lboard'], ['privacy', 'main.doc']]) {
    await page.goto(base + '/' + route + '/', { waitUntil: 'domcontentloaded' });
    assert.ok(await page.$(selector), 'Wrong offline page for ' + route);
  }

  console.log('errors:', errors.length ? errors : 'none');
  await browser.close();
  server.close();
  process.exit(0);
})().catch(e => { console.error('FAILED', e); process.exit(1); });
