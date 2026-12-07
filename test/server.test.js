'use strict';
/* End-to-end test: real HTTP server, real rooms, real dice. */
const assert = require('assert');
const http = require('http');
const { server } = require('../server.js');

let base;
const post = (p, body) => fetch(base + p, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
}).then(async r => ({ status: r.status, body: await r.json() }));
const get = (p) => fetch(base + p).then(async r => ({ status: r.status, body: await r.json() }));

(async () => {
  await new Promise(res => server.listen(0, '127.0.0.1', res));
  base = 'http://127.0.0.1:' + server.address().port;
  let pass = 0;
  const ok = (n) => { pass++; console.log('  ✓ ' + n); };

  const a = await post('/api/create', { name: 'Anjali' });
  assert.strictEqual(a.status, 200);
  assert.match(a.body.code, /^[A-Z0-9]{4}$/);
  ok('create a room: code ' + a.body.code);

  const b = await post('/api/join', { code: a.body.code.toLowerCase(), name: 'Ravi' });
  assert.strictEqual(b.status, 200);
  assert.strictEqual(b.body.state.players.length, 2);
  ok('a second player joins by code (lower case accepted)');

  const dup = await post('/api/join', { code: 'ZZZZ', name: 'X' });
  assert.strictEqual(dup.status, 404);
  ok('joining a room that does not exist gives 404');

  const early = await post('/api/roll', { code: a.body.code, token: a.body.token });
  assert.strictEqual(early.status, 409);
  ok('cannot roll before the host starts');

  const notHost = await post('/api/start', { code: a.body.code, token: b.body.token });
  assert.strictEqual(notHost.status, 403);
  ok('only the host can start');

  const started = await post('/api/start', { code: a.body.code, token: a.body.token });
  assert.strictEqual(started.body.game.started, true);
  assert.strictEqual(started.body.game.turn, 0);
  ok('host starts; first turn is player one');

  const wrong = await post('/api/roll', { code: a.body.code, token: b.body.token });
  assert.strictEqual(wrong.status, 409);
  ok('the second player cannot roll out of turn');

  const first = await post('/api/roll', { code: a.body.code, token: a.body.token });
  assert.strictEqual(first.status, 200);
  assert.ok(first.body.roll >= 0 && first.body.roll <= 6);
  assert.strictEqual(first.body.faces.length, 6);
  assert.strictEqual(first.body.faces.filter(f => f === 1).length, first.body.roll);
  assert.strictEqual(first.body.game.throwType, 'shells');
  ok('server throws six shells: ' + first.body.faces.join('') + ' = ' + first.body.roll);

  const state = await get('/api/state?code=' + a.body.code);
  assert.strictEqual(state.status, 200);
  assert.ok(!JSON.stringify(state.body).includes(a.body.token), 'tokens leaked to clients');
  ok('state endpoint hides player tokens');

  // stream check
  await new Promise((resolve, reject) => {
    http.get(base + '/api/events?code=' + a.body.code, res => {
      assert.strictEqual(res.headers['content-type'], 'text/event-stream');
      res.once('data', chunk => {
        assert.ok(chunk.toString().startsWith('retry') || chunk.toString().startsWith('data:'));
        res.destroy();
        resolve();
      });
    }).on('error', reject);
  });
  ok('SSE stream opens and pushes the room');

  // play a whole game through the API
  let turns = 0, winner = null, snapshot = first.body;
  while (!winner && turns < 4000) {
    const cur = snapshot.game.players[snapshot.game.turn];
    const who = cur.id === a.body.id ? a.body.token : b.body.token;
    const r = await post('/api/roll', { code: a.body.code, token: who });
    assert.strictEqual(r.status, 200, 'roll failed at turn ' + turns + ': ' + JSON.stringify(r.body));
    snapshot = r.body;
    winner = snapshot.game.winner;
    turns++;
  }
  assert.ok(winner, 'game did not finish');
  ok('a full game plays through the API in ' + turns + ' turns');

  const over = await post('/api/roll', { code: a.body.code, token: a.body.token });
  assert.strictEqual(over.status, 409);
  ok('no rolls after the game is won');

  const again = await post('/api/restart', { code: a.body.code, token: a.body.token });
  assert.strictEqual(again.body.game.winner, null);
  assert.strictEqual(again.body.game.players[0].pos, 0);
  ok('host restarts; tokens return to పాతాళం');

  const die = await post('/api/create', { name: 'Die', throwType: 'die' });
  await post('/api/join', { code: die.body.code, name: 'Two' });
  const dieStarted = await post('/api/start', { code: die.body.code, token: die.body.token });
  assert.strictEqual(dieStarted.body.game.throwType, 'die');
  const dr = await post('/api/roll', { code: die.body.code, token: die.body.token });
  assert.ok(dr.body.roll >= 1 && dr.body.roll <= 6);
  assert.strictEqual(dr.body.faces, null);
  ok('a room set to one die rolls 1-6 with no shells');

  const home = await fetch(base + '/');
  assert.strictEqual(home.status, 200);
  const homeHtml = await home.text();
  assert.ok(homeHtml.includes('HSK Games'), 'home page missing the brand');
  ok('the HSK Games home page is served at /');

  const game = await fetch(base + '/vaikunthapali/');
  assert.strictEqual(game.status, 200);
  const gameHtml = await game.text();
  assert.ok(gameHtml.includes('వైకుంఠపాళి'), 'game page missing the title');
  assert.ok(gameHtml.includes('/app.js'), 'game page assets not absolute');
  ok('the game is served at /vaikunthapali/');

  const icon = await fetch(base + '/icon-192.png');
  assert.strictEqual(icon.status, 200);
  ok('icons are served');

  console.log('\n' + pass + ' checks passed');
  server.close();
  process.exit(0);
})().catch(e => { console.error('FAILED:', e.message); server.close(); process.exit(1); });
