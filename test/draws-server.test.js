'use strict';
/* Draw offers over HTTP: offer, decline, accept, and how the computer answers. */
const assert = require('assert');
const { server } = require('../server.js');

let base;
const post = (p, body) => fetch(base + p, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
}).then(async r => ({ status: r.status, body: await r.json() }));
const get = p => fetch(base + p).then(async r => ({ status: r.status, body: await r.json() }));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const idx = sq => (8 - parseInt(sq[1], 10)) * 8 + 'abcdefgh'.indexOf(sq[0]);

(async () => {
  await new Promise(res => server.listen(0, '127.0.0.1', res));
  base = 'http://127.0.0.1:' + server.address().port;
  let pass = 0;
  const ok = n => { pass++; console.log('  ✓ ' + n); };

  const a = await post('/api/c/create', { name: 'Anjali' });
  const b = await post('/api/c/join', { code: a.body.code, name: 'Ravi' });
  await post('/api/c/start', { code: a.body.code, token: a.body.token });

  const early = await post('/api/c/accept', { code: a.body.code, token: b.body.token });
  assert.strictEqual(early.status, 409);
  ok('nothing to accept before anyone offers');

  const offer = await post('/api/c/offer', { code: a.body.code, token: a.body.token });
  assert.strictEqual(offer.status, 200);
  assert.strictEqual(offer.body.offer.by, a.body.id);
  ok('a draw can be offered');

  const selfAccept = await post('/api/c/accept', { code: a.body.code, token: a.body.token });
  assert.strictEqual(selfAccept.status, 409);
  ok('the offerer cannot accept their own offer');

  const selfDecline = await post('/api/c/decline', { code: a.body.code, token: a.body.token });
  assert.strictEqual(selfDecline.status, 409);
  ok('nor decline it');

  const declined = await post('/api/c/decline', { code: a.body.code, token: b.body.token });
  assert.strictEqual(declined.status, 200);
  assert.strictEqual(declined.body.offer, null);
  assert.strictEqual(declined.body.game.status, 'playing');
  ok('the opponent can decline; the game goes on');

  await post('/api/c/offer', { code: a.body.code, token: b.body.token });
  const accepted = await post('/api/c/accept', { code: a.body.code, token: a.body.token });
  assert.strictEqual(accepted.body.game.status, 'draw');
  assert.strictEqual(accepted.body.game.drawReason, 'agreed');
  assert.strictEqual(accepted.body.game.winner, null);
  assert.strictEqual(accepted.body.offer, null);
  ok('accepting ends the game as a draw by agreement');

  const afterMove = await post('/api/c/move', { code: a.body.code, token: a.body.token, from: idx('e2'), to: idx('e4') });
  assert.strictEqual(afterMove.status, 409);
  ok('no moves once the draw is agreed');

  const lateOffer = await post('/api/c/offer', { code: a.body.code, token: a.body.token });
  assert.strictEqual(lateOffer.status, 409);
  ok('and no offers once the game is over');

  // an offer is withdrawn by making a move
  const r2 = await post('/api/c/create', { name: 'Second' });
  const r2b = await post('/api/c/join', { code: r2.body.code, name: 'Other' });
  await post('/api/c/start', { code: r2.body.code, token: r2.body.token });
  await post('/api/c/offer', { code: r2.body.code, token: r2.body.token });
  const moved = await post('/api/c/move', { code: r2.body.code, token: r2.body.token, from: idx('e2'), to: idx('e4') });
  assert.strictEqual(moved.body.offer, null);
  ok('playing a move withdraws a pending offer');

  // the computer answers an offer
  const solo = await post('/api/c/create', { name: 'Solo', vsBot: true });
  await post('/api/c/start', { code: solo.body.code, token: solo.body.token });
  await post('/api/c/offer', { code: solo.body.code, token: solo.body.token });
  await sleep(1600);
  const soloState = await get('/api/c/state?code=' + solo.body.code);
  assert.strictEqual(soloState.body.offer, null, 'the computer should have answered');
  assert.ok(['draw', 'playing'].includes(soloState.body.game.status));
  ok('the computer answers a draw offer (' + soloState.body.game.status + ')');

  console.log('\n' + pass + ' checks passed');
  server.close();
  process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); server.close(); process.exit(1); });
