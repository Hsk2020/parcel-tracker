'use strict';
/* The computer opponent: does it take its turn, and only its turn? */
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

  /* ---------- chaturanga ---------- */
  const room = await post('/api/c/create', { name: 'Anjali', variant: 'modern', vsBot: true });
  assert.strictEqual(room.status, 200);
  assert.strictEqual(room.body.state.players.length, 2);
  assert.strictEqual(room.body.state.players[1].name, 'Computer');
  assert.strictEqual(room.body.state.players[1].side, 'b');
  ok('a solo room seats the computer as black');

  const intruder = await post('/api/c/join', { code: room.body.code, name: 'Friend' });
  assert.strictEqual(intruder.status, 409);
  ok('nobody can join a solo room and take its seat');

  await post('/api/c/start', { code: room.body.code, token: room.body.token });
  await sleep(300);
  let state = await get('/api/c/state?code=' + room.body.code);
  assert.strictEqual(state.body.game.turn, 'w');
  ok('the computer waits for the human to move first');

  await post('/api/c/move', { code: room.body.code, token: room.body.token, from: idx('e2'), to: idx('e4') });
  await sleep(2500);
  state = await get('/api/c/state?code=' + room.body.code);
  assert.strictEqual(state.body.game.history.length, 2, 'the computer should have answered');
  assert.strictEqual(state.body.game.history[1].piece[0], 'b');
  assert.strictEqual(state.body.game.turn, 'w', 'and handed the turn back');
  ok('the computer answers a human move: ' + state.body.game.history[1].piece + ' ' +
     state.body.game.history[1].from + '→' + state.body.game.history[1].to);

  const impatient = await post('/api/c/move', {
    code: room.body.code, token: 'computer', from: idx('d7'), to: idx('d5')
  });
  assert.strictEqual(impatient.status, 403);
  ok('the computer cannot be driven by a token from outside');

  /* ---------- vaikunthapali ---------- */
  const vroom = await post('/api/create', { name: 'Meena', throwType: 'shells', vsBot: true });
  assert.strictEqual(vroom.body.state.players.length, 2);
  assert.strictEqual(vroom.body.state.players[1].name, 'Computer');
  ok('a solo Vaikunthapali room seats the computer');

  await post('/api/start', { code: vroom.body.code, token: vroom.body.token });
  await post('/api/roll', { code: vroom.body.code, token: vroom.body.token });
  await sleep(3000);
  const vs = await get('/api/state?code=' + vroom.body.code);
  const bot = vs.body.game.players[1];
  assert.ok(bot.rolls >= 1, 'the computer should have thrown at least once');
  ok('the computer throws on its own turn (' + bot.rolls + ' throws)');

  const meddle = await post('/api/roll', { code: vroom.body.code, token: 'computer' });
  assert.strictEqual(meddle.status, 403);
  ok('and cannot be rolled by an outside token');

  console.log('\n' + pass + ' checks passed');
  server.close();
  process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); server.close(); process.exit(1); });
