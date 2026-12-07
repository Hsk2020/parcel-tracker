'use strict';
/* Draws: by repetition, by the fifty-move rule, by material, and by agreement. */
const assert = require('assert');
const C = require('../public/chess.js');

let pass = 0;
const ok = (name, fn) => { fn(); pass++; console.log('  ✓ ' + name); };
const idx = sq => (8 - parseInt(sq[1], 10)) * 8 + 'abcdefgh'.indexOf(sq[0]);

function playList(state, moves) {
  let s = state;
  for (const m of moves) {
    const r = C.play(s, idx(m.slice(0, 2)), idx(m.slice(2, 4)), m[4] ? m[4].toUpperCase() : null);
    assert.ok(r.ok, 'move ' + m + ' rejected: ' + r.error);
    s = r.state;
  }
  return s;
}

console.log('draws without agreement');
ok('the same position three times is a draw', () => {
  // knights out and back, twice: the start position appears for the third time
  const s = playList(C.newGame('modern'), [
    'g1f3', 'g8f6', 'f3g1', 'f6g8',
    'g1f3', 'g8f6', 'f3g1', 'f6g8'
  ]);
  assert.strictEqual(s.status, 'draw');
  assert.strictEqual(s.drawReason, 'repetition');
  assert.strictEqual(s.winner, null);
  assert.strictEqual(C.repetitions(s), 3);
});
ok('two repetitions is not yet a draw', () => {
  const s = playList(C.newGame('modern'), ['g1f3', 'g8f6', 'f3g1', 'f6g8']);
  assert.strictEqual(s.status, 'playing');
  assert.strictEqual(C.repetitions(s), 2);
});
ok('fifty quiet moves by each side is a draw', () => {
  const g = C.newGame('modern');
  g.board = new Array(64).fill(null);
  g.board[idx('e1')] = 'wK';
  g.board[idx('e8')] = 'bK';
  g.board[idx('a1')] = 'wR';
  g.board[idx('h8')] = 'bR';
  g.halfmove = 99;
  const r = C.play(g, idx('a1'), idx('a2'));
  assert.ok(r.ok, r.error);
  assert.strictEqual(r.state.status, 'draw');
  assert.strictEqual(r.state.drawReason, 'fifty');
});
ok('king against king is a draw', () => {
  const g = C.newGame('modern');
  g.board = new Array(64).fill(null);
  g.board[idx('e1')] = 'wK';
  g.board[idx('e8')] = 'bK';
  g.turn = 'w';
  const r = C.play(g, idx('e1'), idx('e2'));
  assert.ok(r.ok, r.error);
  assert.strictEqual(r.state.status, 'draw');
  assert.strictEqual(r.state.drawReason, 'material');
});
ok('king and one knight against king is a draw', () => {
  const g = C.newGame('modern');
  g.board = new Array(64).fill(null);
  g.board[idx('e1')] = 'wK';
  g.board[idx('e8')] = 'bK';
  g.board[idx('b1')] = 'wN';
  g.turn = 'w';
  assert.ok(C.materialDraw(g));
});
ok('a normal position is not a material draw', () => {
  assert.strictEqual(C.materialDraw(C.newGame('modern')), false);
});

console.log('draws by agreement');
ok('agreeing ends the game with reason "agreed"', () => {
  const g = C.newGame('modern');
  const s = C.agreeDraw(g, 'w');
  assert.strictEqual(s.status, 'draw');
  assert.strictEqual(s.drawReason, 'agreed');
  assert.strictEqual(s.winner, null);
  assert.strictEqual(s.history[s.history.length - 1].piece, 'agreed');
});
ok('no moves are accepted once a draw is agreed', () => {
  const s = C.agreeDraw(C.newGame('modern'), 'b');
  const r = C.play(s, idx('e2'), idx('e4'));
  assert.strictEqual(r.ok, false);
});
ok('no moves are accepted after a repetition draw', () => {
  const s = playList(C.newGame('modern'), ['g1f3', 'g8f6', 'f3g1', 'f6g8', 'g1f3', 'g8f6', 'f3g1', 'f6g8']);
  const r = C.play(s, idx('e2'), idx('e4'));
  assert.strictEqual(r.ok, false);
});
ok('the engine reports the game as over', () => {
  assert.strictEqual(C.isOver(C.newGame('modern')), false);
  assert.strictEqual(C.isOver(C.agreeDraw(C.newGame('modern'), 'w')), true);
});

console.log('\n' + pass + ' checks passed');
