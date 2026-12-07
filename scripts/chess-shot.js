'use strict';
/* Two players, a real board, real clicks. */
const puppeteer = require('puppeteer-core');
const { server } = require('../server.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  await new Promise(res => server.listen(0, '127.0.0.1', res));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/usr/local/bin/chromium',
    headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage']
  });
  const errors = [];
  const mk = async (w, h) => {
    const ctx = await browser.createBrowserContext();
    const page = await ctx.newPage();
    await page.setViewport({ width: w, height: h, deviceScaleFactor: 2 });
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    return page;
  };

  const A = await mk(1280, 1000);
  await A.goto(base + '/chaturanga/', { waitUntil: 'networkidle2' });
  await A.type('#nameInput', 'Anjali');
  await A.click('#createBtn');
  await A.waitForSelector('#roomcode:not(:empty)', { timeout: 8000 });
  await sleep(400);
  const code = await A.$eval('#roomcode', e => e.textContent.trim());
  console.log('room', code);

  const B = await mk(1100, 900);
  await B.goto(base + '/chaturanga/?room=' + code, { waitUntil: 'networkidle2' });
  await B.type('#nameInput', 'Ravi');
  await B.type('#codeInput', code);
  await B.click('#joinBtn');
  await sleep(700);

  await A.waitForSelector('#startBtn:not([hidden])', { timeout: 8000 });
  await A.click('#startBtn');
  await sleep(600);

  const move = async (page, from, to) => {
    await page.click('[data-i="' + from + '"]');
    await sleep(160);
    await page.click('[data-i="' + to + '"]');
    await sleep(420);
  };

  await move(A, 52, 36);   // e2 e4
  await move(B, 12, 28);   // e7 e5
  await move(A, 62, 45);   // g1 f3
  await move(B, 1, 18);    // b8 c6
  await move(A, 5, 26);    // f1 c4

  const state = await A.evaluate(() => ({
    squares: document.querySelectorAll('#cboard .sq').length,
    pieces: document.querySelectorAll('#cboard .pc').length,
    moves: document.querySelectorAll('#clog li').length,
    status: document.getElementById('cstatus').textContent,
    sub: document.getElementById('csub').textContent,
    lastMove: document.querySelectorAll('#cboard .sq.last').length
  }));
  console.log(JSON.stringify(state));
  await A.screenshot({ path: '/scratch/work/chess-shot.png' });

  const M = await mk(390, 844);
  await M.goto(base + '/chaturanga/', { waitUntil: 'networkidle2' });
  await M.evaluate(() => { document.getElementById('lobby').hidden = true; });
  await sleep(400);
  await M.screenshot({ path: '/scratch/work/chess-phone.png' });
  const m = await M.evaluate(() => ({ docW: document.documentElement.scrollWidth, winW: window.innerWidth }));
  console.log('phone', JSON.stringify(m));

  const home = await mk(1280, 900);
  await home.goto(base + '/', { waitUntil: 'networkidle2' });
  await sleep(400);
  await home.screenshot({ path: '/scratch/work/home-two-games.png' });

  console.log('errors:', errors.length ? errors : 'none');
  await browser.close();
  server.close();
  process.exit(0);
})().catch(e => { console.error('FAILED', e); process.exit(1); });
