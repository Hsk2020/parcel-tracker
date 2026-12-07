'use strict';
/* Ludo rooms over HTTP. */
const assert = require('assert');
const { server } = require('../server.js');

let base;
const post = (p, body) => fetch(base + p, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
}).then(async r => ({ status: r.status, body: await r.json() }));
const get = p => fetch(base + p).then(async r => ({ status: r.status, body: await r.json() }));
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Script only game dice in this isolated test process. Room codes still use real randomness.
const crypto = require('node:crypto');
const realRandomInt = crypto.randomInt;
const dice = [];
crypto.randomInt = function (min, max) {
  if (min === 1 && max === 7 && dice.length) return dice.shift();
  return realRandomInt.apply(this, arguments);
};

(async () => {
  await new Promise(res => server.listen(0, '127.0.0.1', res));
  base = 'http://127.0.0.1:' + server.address().port;
  let pass = 0;
  const ok = n => { pass++; console.log('  ✓ ' + n); };

  const a = await post('/api/l/create', { name: 'Anjali', seats: 2 });
  assert.strictEqual(a.status, 200);
  assert.match(a.body.code, /^[A-Z0-9]{4}$/);
  assert.strictEqual(a.body.state.seats, 2);
  assert.strictEqual(a.body.state.players[0].colour, 'red');
  ok('create a two-player table: ' + a.body.code);

  const b = await post('/api/l/join', { code: a.body.code, name: 'Ravi' });
  assert.strictEqual(b.status, 200);
  assert.strictEqual(b.body.state.players[1].colour, 'yellow', 'opposite seat for two players');
  ok('the second player takes the opposite seat');

  const third = await post('/api/l/join', { code: a.body.code, name: 'Third' });
  assert.strictEqual(third.status, 409);
  ok('a two-player table refuses a third');

  const early = await post('/api/l/roll', { code: a.body.code, token: a.body.token });
  assert.strictEqual(early.status, 409);
  ok('no throws before the host starts');

  const started = await post('/api/l/start', { code: a.body.code, token: a.body.token });
  assert.strictEqual(started.status, 200);
  assert.strictEqual(started.body.game.seats.length, 2);
  assert.strictEqual(started.body.game.seats[0], 'red');
  ok('host starts; red to throw');

  const wrongTurn = await post('/api/l/roll', { code: a.body.code, token: b.body.token });
  assert.strictEqual(wrongTurn.status, 409);
  ok('yellow cannot throw out of turn');

  dice.push(6);
  const rolled = await post('/api/l/roll', { code: a.body.code, token: a.body.token });
  assert.strictEqual(rolled.status, 200);
  assert.strictEqual(rolled.body.game.dice, 6);
  const moved = await post('/api/l/move', { code: a.body.code, token: a.body.token, piece: 0 });
  assert.strictEqual(moved.status, 200);
  assert.strictEqual(moved.body.game.tokens.red[0], 1);
  ok('a throw followed by a token move is accepted');

  const notYourTurn = await post('/api/l/move', { code: a.body.code, token: b.body.token, piece: 0 });
  assert.strictEqual(notYourTurn.status, 409);
  ok('the other player cannot move on your turn');

  const badPiece = await post('/api/l/move', { code: a.body.code, token: a.body.token, piece: 9 });
  assert.ok([400, 409].includes(badPiece.status));
  ok('a nonsense token index is refused');

  /* ---------- against the computer ---------- */
  const solo = await post('/api/l/create', { name: 'Solo', seats: 2, vsBot: true });
  assert.strictEqual(solo.body.state.players.length, 2);
  assert.strictEqual(solo.body.state.players[1].name, 'Computer');
  ok('a solo table seats the computer');

  const intruder = await post('/api/l/join', { code: solo.body.code, name: 'Friend' });
  assert.strictEqual(intruder.status, 409);
  ok('nobody can join a solo table');

  await post('/api/l/start', { code: solo.body.code, token: solo.body.token });
  // Red passes on a two. Yellow then rolls a six and moves a piece out of the yard.
  dice.push(2, 6, 1);
  const humanRoll = await post('/api/l/roll', { code: solo.body.code, token: solo.body.token });
  assert.strictEqual(humanRoll.status, 200);
  let yellowMoves = 0;
  const timeout = Date.now() + 10000;
  while (!yellowMoves && Date.now() < timeout) {
    const state = await get('/api/l/state?code=' + solo.body.code);
    yellowMoves = state.body.game.log.filter(h => h.colour === 'yellow').length;
    if (!yellowMoves) await sleep(75);
  }
  assert.ok(yellowMoves, 'the computer should enter its first piece after the six');
  ok('the computer throws and moves on its own (' + yellowMoves + ' computer moves)');

  const page = await fetch(base + '/ludo/');
  assert.strictEqual(page.status, 200);
  const html = await page.text();
  assert.ok(html.includes('Ludo'));
  ok('the ludo page is served');

  console.log('\n' + pass + ' checks passed');
  server.close();
  process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); server.close(); process.exit(1); });
