'use strict';
/* Chaturanga / chess engine tests. */
const assert = require('assert');
const C = require('../public/chess.js');

let pass = 0;
const ok = (name, fn) => { fn(); pass++; console.log('  ✓ ' + name); };

function playList(state, moves) {
  let s = state;
  for (const m of moves) {
    const from = C.sq ? idx(m.slice(0, 2)) : 0;
    const to = idx(m.slice(2, 4));
    const r = C.play(s, from, to, m[4] ? m[4].toUpperCase() : null);
    assert.ok(r.ok, 'move ' + m + ' rejected: ' + r.error);
    s = r.state;
  }
  return s;
}
function idx(sq) {
  const f = 'abcdefgh'.indexOf(sq[0]);
  const r = parseInt(sq[1], 10);
  return (8 - r) * 8 + f;
}

console.log('opening position');
ok('modern chess has 20 legal first moves', () => {
  assert.strictEqual(C.allLegal(C.newGame('modern')).length, 20);
});
ok('chaturanga has 16: no double pawn step, no castling, minister boxed in', () => {
  const g = C.newGame('ancient');
  assert.strictEqual(C.allLegal(g).length, 16);
  assert.strictEqual(C.targets(g, idx('e2')).length, 1, 'pawn should have one step only');
  assert.strictEqual(C.targets(g, idx('d1')).length, 0, 'minister is boxed in at the start');
  assert.strictEqual(C.targets(g, idx('c1')).length, 2, 'elephant: two diagonals');
});

console.log('pieces');
ok('knight jumps', () => {
  const g = C.newGame('modern');
  assert.deepStrictEqual(C.targets(g, idx('g1')).sort(), [idx('f3'), idx('h3')].sort());
});
ok('elephant jumps over a blocker in chaturanga', () => {
  const g = C.newGame('ancient');
  g.board[idx('b2')] = 'wP';                       // nothing in the elephant's way anyway
  g.board[idx('b2')] = null;
  assert.strictEqual(C.targets(g, idx('c1')).length, 2);
  // put a piece on the middle square: the elephant still jumps
  g.board[idx('b2')] = 'wP';
  assert.strictEqual(C.targets(g, idx('c1')).length, 2);
});
ok('minister moves one square diagonally in chaturanga', () => {
  const g = C.newGame('ancient');
  g.board[idx('c2')] = null;
  g.board[idx('d2')] = null;
  g.board[idx('e2')] = null;
  const t = C.targets(g, idx('d1'));
  assert.deepStrictEqual(t.sort(), [idx('c2'), idx('e2')].sort());
});

console.log('checks and endings');
ok("fool's mate is detected as checkmate", () => {
  const s = playList(C.newGame('modern'), ['f2f3', 'e7e5', 'g2g4', 'd8h4']);
  assert.strictEqual(s.status, 'mate');
  assert.strictEqual(s.winner, 'b');
});
ok('a pinned piece cannot move off the line', () => {
  const g = C.newGame('modern');
  g.board = new Array(64).fill(null);
  g.board[idx('e1')] = 'wK';
  g.board[idx('e2')] = 'wR';
  g.board[idx('e8')] = 'bR';
  g.board[idx('a8')] = 'bK';
  g.turn = 'w';
  const rookMoves = C.legalFrom(g, idx('e2')).map(m => C.sq(m.to));
  assert.ok(rookMoves.length > 0);
  assert.ok(rookMoves.every(s => s[0] === 'e'), 'the pinned rook may only move along the file: ' + rookMoves);
  assert.ok(rookMoves.includes('e8'), 'and may take the pinner');
});
ok('castling is legal when the way is clear, and not in chaturanga', () => {
  let s = C.newGame('modern');
  s = playList(s, ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6']);
  const moves = C.legalFrom(s, idx('e1')).map(m => m.to);
  assert.ok(moves.includes(idx('g1')), 'white should be able to castle short');
  const a = C.newGame('ancient');
  a.board[idx('f1')] = null; a.board[idx('g1')] = null;
  assert.ok(!C.legalFrom(a, idx('e1')).some(m => m.castle), 'no castling in chaturanga');
});
ok('a pawn reaching the last rank promotes', () => {
  const g = C.newGame('modern');
  g.board = new Array(64).fill(null);
  g.board[idx('e7')] = 'wP';
  g.board[idx('e8')] = null;
  g.board[idx('a1')] = 'wK';
  g.board[idx('h8')] = 'bK';
  const r = C.play(g, idx('e7'), idx('e8'), 'N');
  assert.ok(r.ok, r.error);
  assert.strictEqual(r.state.board[idx('e8')], 'wN');
});
ok('stalemate is not a win', () => {
  const g = C.newGame('modern');
  g.board = new Array(64).fill(null);
  g.board[idx('a8')] = 'bK';
  g.board[idx('b5')] = 'wQ';
  g.board[idx('c6')] = 'wK';
  g.turn = 'w';
  const r = C.play(g, idx('b5'), idx('b6'));
  assert.ok(r.ok, r.error);
  assert.strictEqual(r.state.status, 'stalemate');
  assert.strictEqual(r.state.winner, null);
});

console.log('whole games');
ok('100 random modern games run without a crash and end legally', () => {
  let finished = 0;
  for (let g = 0; g < 100; g++) {
    let s = C.newGame('modern');
    let plies = 0;
    while (!C.isOver(s) && plies < 400) {
      const moves = C.allLegal(s);
      if (!moves.length) break;
      const m = moves[Math.floor(Math.random() * moves.length)];
      const r = C.play(s, m.from, m.to, m.promo);
      assert.ok(r.ok, 'engine refused its own move: ' + r.error);
      s = r.state;
      plies++;
    }
    assert.ok(['playing', 'check', 'mate', 'stalemate', 'draw'].includes(s.status), 'bad status ' + s.status);
    if (C.isOver(s)) finished++;
  }
  assert.ok(finished > 20, 'only ' + finished + ' of 100 random games reached an ending');
});

console.log('\n' + pass + ' checks passed');
