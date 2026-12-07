'use strict';
const puppeteer = require('puppeteer-core');
const { server } = require('../server.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  await new Promise(res => server.listen(0, '127.0.0.1', res));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await puppeteer.launch({
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || '/usr/local/bin/chromium',
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none']
  });
  const errors = [];
  const mk = async (w, h, mobile) => {
    const ctx = await browser.createBrowserContext();
    const page = await ctx.newPage();
    await page.setViewport({ width: w, height: h, deviceScaleFactor: 2, isMobile: !!mobile, hasTouch: !!mobile });
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    return page;
  };

  const M = await mk(390, 844, true);
  await M.goto(base + '/vaikunthapali/', { waitUntil: 'networkidle2' });
  await M.type('#nameInput', 'Meena');
  await M.click('#createBtn');
  await M.waitForSelector('#roomcode:not(:empty)', { timeout: 8000 });
  await sleep(400);
  const code = await M.$eval('#roomcode', e => e.textContent.trim());
  console.log('room', code);

  const A = await mk(1440, 960);
  await A.goto(base + '/vaikunthapali/?room=' + code, { waitUntil: 'networkidle2' });
  await A.type('#nameInput', 'Ravi');
  await A.type('#codeInput', code);
  await A.click('#joinBtn');
  await sleep(800);

  await M.waitForSelector('#startBtn:not([hidden])', { timeout: 8000 });
  await M.click('#startBtn');
  await sleep(700);

  for (let i = 0; i < 16; i++) {
    for (const p of [M, A]) {
      const enabled = await p.$eval('#rollBtn', e => !e.disabled).catch(() => false);
      if (enabled) { await p.click('#rollBtn'); await sleep(600); }
    }
  }
  await sleep(600);

  const state = await A.evaluate(() => ({
    cells: document.querySelectorAll('#board .cell').length,
    langs: [...document.querySelectorAll('#langSel option')].map(o => o.textContent),
    log: document.querySelectorAll('#log li').length,
    players: [...document.querySelectorAll('.prow')].map(r => r.textContent.trim())
  }));
  console.log(JSON.stringify(state));

  await A.screenshot({ path: '/scratch/work/shot-desktop.png' });

  const H = await mk(1280, 860);
  await H.goto(base + '/', { waitUntil: 'networkidle2' });
  await sleep(500);
  await H.screenshot({ path: '/scratch/work/shot-home.png' });

  await A.select('#langSel', 'ta');
  await sleep(700);
  await A.screenshot({ path: '/scratch/work/shot-tamil.png' });

  await A.select('#langSel', 'hi');
  await sleep(700);
  await A.screenshot({ path: '/scratch/work/shot-hindi.png' });

  await A.select('#langSel', 'te');
  await sleep(500);

  await M.screenshot({ path: '/scratch/work/shot-phone.png' });
  await M.evaluate(() => window.scrollTo(0, 560));
  await sleep(300);
  await M.screenshot({ path: '/scratch/work/shot-phone-board.png' });

  const m = await M.evaluate(() => ({
    docW: document.documentElement.scrollWidth, winW: window.innerWidth,
    boardScrollW: document.querySelector('.boardscroll').scrollWidth,
    boardBoxW: document.querySelector('.boardscroll').clientWidth
  }));
  console.log('phone metrics', JSON.stringify(m));
  console.log('errors:', errors.length ? errors : 'none');
  await browser.close();
  server.close();
  process.exit(0);
})().catch(e => { console.error('FAILED', e); process.exit(1); });
