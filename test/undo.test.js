'use strict';
/* Take-back, and the captured pieces that feed the trays. */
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

  /* ---------- two humans ---------- */
  const a = await post('/api/c/create', { name: 'Anjali' });
  const b = await post('/api/c/join', { code: a.body.code, name: 'Ravi' });
  await post('/api/c/start', { code: a.body.code, token: a.body.token });

  const nothing = await post('/api/c/undo', { code: a.body.code, token: a.body.token });
  assert.strictEqual(nothing.status, 409);
  ok('nothing to take back before a move is made');

  await post('/api/c/move', { code: a.body.code, token: a.body.token, from: idx('e2'), to: idx('e4') });
  let st = await get('/api/c/state?code=' + a.body.code);
  assert.strictEqual(st.body.game.turn, 'b');
  ok('white moves, black to play');

  const notMover = await post('/api/c/undo', { code: a.body.code, token: b.body.token });
  assert.strictEqual(notMover.status, 403);
  ok('the opponent cannot take back your move');

  const undone = await post('/api/c/undo', { code: a.body.code, token: a.body.token });
  assert.strictEqual(undone.status, 200);
  assert.strictEqual(undone.body.game.board[idx('e2')], 'wP');
  assert.strictEqual(undone.body.game.board[idx('e4')], null);
  assert.strictEqual(undone.body.game.turn, 'w');
  assert.strictEqual(undone.body.game.history.length, 0);
  ok('the mover takes it back; the pawn returns and it is their turn again');

  const twice = await post('/api/c/undo', { code: a.body.code, token: a.body.token });
  assert.strictEqual(twice.status, 409);
  ok('and cannot take back past the start');

  /* ---------- captures ---------- */
  // 1. e4 d5 2. exd5  -> white has taken a pawn
  await post('/api/c/move', { code: a.body.code, token: a.body.token, from: idx('e2'), to: idx('e4') });
  await post('/api/c/move', { code: a.body.code, token: b.body.token, from: idx('d7'), to: idx('d5') });
  const cap = await post('/api/c/move', { code: a.body.code, token: a.body.token, from: idx('e4'), to: idx('d5') });
  const last = cap.body.game.history[cap.body.game.history.length - 1];
  assert.strictEqual(last.capture, 'bP');
  ok('a capture is recorded on the move: ' + last.capture);
  const taken = cap.body.game.history.filter(h => h.capture && h.piece[0] === 'w');
  assert.strictEqual(taken.length, 1);
  ok('so the trays can count it (white has taken 1 piece)');

  /* ---------- against the computer ---------- */
  const solo = await post('/api/c/create', { name: 'Solo', vsBot: true });
  await post('/api/c/start', { code: solo.body.code, token: solo.body.token });
  await post('/api/c/move', { code: solo.body.code, token: solo.body.token, from: idx('e2'), to: idx('e4') });
  await sleep(2200);
  st = await get('/api/c/state?code=' + solo.body.code);
  assert.strictEqual(st.body.game.history.length, 2, 'the computer should have replied');
  ok('computer game: two plies on the board');

  const back = await post('/api/c/undo', { code: solo.body.code, token: solo.body.token });
  assert.strictEqual(back.status, 200);
  assert.strictEqual(back.body.game.history.length, 0);
  assert.strictEqual(back.body.game.turn, 'w');
  ok('undo takes back both the computer reply and your move');

  console.log('\n' + pass + ' checks passed');
  server.close();
  process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); server.close(); process.exit(1); });
