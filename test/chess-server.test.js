'use strict';
/* End-to-end test for the chaturanga rooms. */
const assert = require('assert');
const { server } = require('../server.js');

let base;
const post = (p, body) => fetch(base + p, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
}).then(async r => ({ status: r.status, body: await r.json() }));

const idx = sq => {
  const f = 'abcdefgh'.indexOf(sq[0]);
  const r = parseInt(sq[1], 10);
  return (8 - r) * 8 + f;
};

(async () => {
  await new Promise(res => server.listen(0, '127.0.0.1', res));
  base = 'http://127.0.0.1:' + server.address().port;
  let pass = 0;
  const ok = n => { pass++; console.log('  ✓ ' + n); };

  const a = await post('/api/c/create', { name: 'Anjali', variant: 'modern' });
  assert.strictEqual(a.status, 200);
  assert.match(a.body.code, /^[A-Z0-9]{4}$/);
  ok('create a chess room: ' + a.body.code);

  const b = await post('/api/c/join', { code: a.body.code, name: 'Ravi' });
  assert.strictEqual(b.status, 200);
  assert.strictEqual(b.body.state.players.length, 2);
  assert.strictEqual(b.body.state.players[1].side, 'b');
  ok('the second player joins and takes the black side');

  const third = await post('/api/c/join', { code: a.body.code, name: 'Third' });
  assert.strictEqual(third.status, 409);
  ok('chess is two players: a third is refused');

  const early = await post('/api/c/move', { code: a.body.code, token: a.body.token, from: idx('e2'), to: idx('e4') });
  assert.strictEqual(early.status, 409);
  ok('no moves before the host starts');

  const started = await post('/api/c/start', { code: a.body.code, token: a.body.token });
  assert.strictEqual(started.body.game.turn, 'w');
  assert.strictEqual(started.body.game.variant, 'modern');
  ok('host starts; white to move');

  const wrongTurn = await post('/api/c/move', { code: a.body.code, token: b.body.token, from: idx('e7'), to: idx('e5') });
  assert.strictEqual(wrongTurn.status, 409);
  ok('black cannot move first');

  const illegal = await post('/api/c/move', { code: a.body.code, token: a.body.token, from: idx('e2'), to: idx('e5') });
  assert.strictEqual(illegal.status, 409);
  ok('an illegal move is refused by the server');

  const e4 = await post('/api/c/move', { code: a.body.code, token: a.body.token, from: idx('e2'), to: idx('e4') });
  assert.strictEqual(e4.status, 200);
  assert.strictEqual(e4.body.game.board[idx('e4')], 'wP');
  assert.strictEqual(e4.body.game.turn, 'b');
  ok('1. e4 accepted, turn passes to black');

  // a fresh board, then fool's mate: 1. f3 e5 2. g4 Qh4#
  await post('/api/c/restart', { code: a.body.code, token: a.body.token });
  const seq = [
    [a.body.token, 'f2', 'f3'], [b.body.token, 'e7', 'e5'],
    [a.body.token, 'g2', 'g4'], [b.body.token, 'd8', 'h4']
  ];
  let last = e4;
  for (const [tok, f, to] of seq) {
    last = await post('/api/c/move', { code: a.body.code, token: tok, from: idx(f), to: idx(to) });
    assert.strictEqual(last.status, 200, f + to + ' rejected: ' + JSON.stringify(last.body));
  }
  assert.strictEqual(last.body.game.status, 'mate');
  assert.strictEqual(last.body.game.winner, 'b');
  ok("fool's mate: black mates in three, status 'mate'");

  const after = await post('/api/c/move', { code: a.body.code, token: a.body.token, from: idx('a2'), to: idx('a3') });
  assert.strictEqual(after.status, 409);
  ok('no moves after mate');

  const again = await post('/api/c/restart', { code: a.body.code, token: a.body.token });
  assert.strictEqual(again.body.game.status, 'playing');
  assert.strictEqual(again.body.game.history.length, 0);
  ok('host restarts; the board is fresh');

  const anc = await post('/api/c/create', { name: 'Old', variant: 'ancient' });
  await post('/api/c/join', { code: anc.body.code, name: 'School' });
  const ancStart = await post('/api/c/start', { code: anc.body.code, token: anc.body.token });
  assert.strictEqual(ancStart.body.game.variant, 'ancient');
  const ancDouble = await post('/api/c/move', { code: anc.body.code, token: anc.body.token, from: idx('e2'), to: idx('e4') });
  assert.strictEqual(ancDouble.status, 409);
  ok('ancient room refuses the two-square pawn step');

  const page = await fetch(base + '/chaturanga/');
  assert.strictEqual(page.status, 200);
  const html = await page.text();
  assert.ok(html.includes('చతురంగం'));
  ok('the chaturanga page is served');

  console.log('\n' + pass + ' checks passed');
  server.close();
  process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); server.close(); process.exit(1); });
