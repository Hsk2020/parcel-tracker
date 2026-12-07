'use strict';
const assert = require('assert');
const V = require('../public/board.js');

let pass = 0;
function ok(name, fn) { fn(); pass++; console.log('  ✓ ' + name); }

function game(pos, opts) {
  const g = V.newGame([{ id: 'a', name: 'A', token: 't1' }, { id: 'b', name: 'B', token: 't2' }]);
  g.started = true;
  Object.assign(g.players[0], { pos: pos }, opts || {});
  return g;
}

console.log('board integrity');
ok('132 squares, all named', () => {
  assert.strictEqual(V.SQUARES.length, 132);
  V.SQUARES.forEach((s, i) => {
    assert.strictEqual(s.n, i + 1);
    assert.ok(s.te && s.en, 'square ' + s.n + ' unnamed');
  });
});
ok('no square is both a ladder foot and a snake head', () => {
  Object.keys(V.LADDERS).forEach(f => assert.ok(!(f in V.SNAKES), 'clash at ' + f));
});
ok('ladder tops are not snake heads and are above their foot', () => {
  Object.keys(V.LADDERS).forEach(f => {
    const to = V.LADDERS[f];
    assert.ok(to > +f, 'ladder ' + f + ' does not ascend');
    assert.ok(to <= V.TOTAL);
    assert.ok(!(to in V.SNAKES), 'ladder ' + f + ' lands on a snake head');
  });
});
ok('snake tails sit below their heads', () => {
  Object.keys(V.SNAKES).forEach(h => assert.ok(V.SNAKES[h] < +h, 'snake ' + h + ' does not descend'));
});

console.log('documented moves');
ok('16 సుగుణం climbs to 28 సాలోక్యం and earns another throw', () => {
  const out = V.playRoll(game(14), 2);
  assert.strictEqual(out.state.players[0].pos, 28);
  assert.strictEqual(out.extraRoll, true);
});
ok('26 ద్వేషం slides to 3, then the small serpent drops the token to పాతాళం', () => {
  const out = V.playRoll(game(24), 2);
  assert.strictEqual(out.state.players[0].pos, 0);
  assert.strictEqual(out.extraRoll, false);
});
ok('106 అరుకాషుడు sends the token back to 1', () => {
  const out = V.playRoll(game(104), 2);
  assert.strictEqual(out.state.players[0].pos, 1);
});
ok('121 అహంకారం drops to 99', () => {
  const out = V.playRoll(game(119), 2);
  assert.strictEqual(out.state.players[0].pos, 99);
});
ok('a plain square just moves you', () => {
  const out = V.playRoll(game(7), 3);
  assert.strictEqual(out.state.players[0].pos, 10);
  assert.strictEqual(out.extraRoll, false);
});

console.log('cowrie shells');
ok('six shells sum to 0-6', () => {
  assert.strictEqual(V.shellValue([1,1,1,1,1,1]), 6);
  assert.strictEqual(V.shellValue([0,0,0,0,0,0]), 0);
  assert.strictEqual(V.shellValue([1,0,1,0,0,0]), 2);
});
ok('a throw of zero leaves the token where it is', () => {
  const out = V.playRoll(game(40), 0);
  assert.strictEqual(out.state.players[0].pos, 40);
  assert.strictEqual(out.extraRoll, false);
  assert.strictEqual(out.state.log[out.state.log.length - 1].e.k, 'noStep');
});

console.log('the turn-back ending');
ok('passing 132 puts the token in Svargadhama, returning', () => {
  const out = V.playRoll(game(130), 4);
  const p = out.state.players[0];
  assert.strictEqual(p.pos, V.SVARGHA);
  assert.strictEqual(p.returning, true);
  assert.strictEqual(p.dir, -1);
});
ok('landing exactly on the Virat form wins', () => {
  const out = V.playRoll(game(V.SVARGHA, { returning: true, dir: -1 }), 66);
  assert.strictEqual(out.state.players[0].pos, V.VIRAT);
  assert.strictEqual(out.state.winner, 'a');
});
ok('overshooting the Virat form bounces you back up, no win', () => {
  const out = V.playRoll(game(V.SVARGHA, { returning: true, dir: -1 }), 70);
  const p = out.state.players[0];
  assert.strictEqual(p.pos, V.VIRAT + (V.VIRAT - 63));
  assert.strictEqual(p.dir, 1);
  assert.strictEqual(out.state.winner, null);
});
ok('the far end bounces you back down again', () => {
  const out = V.playRoll(game(71, { returning: true, dir: 1 }), 65);
  const p = out.state.players[0];
  assert.strictEqual(p.pos, V.SVARGHA - (136 - V.SVARGHA));
  assert.strictEqual(p.dir, -1);
});
ok('no snakes bite on the return leg', () => {
  const out = V.playRoll(game(124, { returning: true, dir: -1, merit: true }), 3);
  assert.strictEqual(out.state.players[0].pos, 121);
});
ok('reaching 122 sets the path of merit', () => {
  const out = V.playRoll(game(120), 2);
  assert.strictEqual(out.state.players[0].pos, 122);
  assert.strictEqual(out.state.players[0].merit, true);
});

console.log('whole games');
ok('300 random two-player games all terminate with a winner', () => {
  for (let i = 0; i < 300; i++) {
    let g = V.newGame([{ id: 'a', name: 'A', token: 't1' }, { id: 'b', name: 'B', token: 't2' }]);
    g.started = true;
    let turns = 0;
    while (!g.winner && turns < 4000) {
      const out = V.playRoll(g, 1 + Math.floor(Math.random() * 6));
      g = out.extraRoll ? out.state : V.advanceTurn(out.state);
      turns++;
    }
    assert.ok(g.winner, 'game ' + i + ' did not finish in 4000 turns');
    assert.ok(g.players.some(p => p.pos === V.VIRAT));
  }
});

console.log('\n' + pass + ' checks passed');
