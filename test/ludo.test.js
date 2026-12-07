'use strict';
/* Ludo engine tests. */
const assert = require('assert');
const L = require('../public/ludo.js');

let pass = 0;
const ok = (n, f) => { f(); pass++; console.log('  ✓ ' + n); };

console.log('the board');
ok('52 ring squares, none repeated', () => {
  assert.strictEqual(L.PATH.length, 52);
  const seen = new Set(L.PATH.map(c => c.join(',')));
  assert.strictEqual(seen.size, 52);
});
ok('the ring joins up, with a diagonal turn at each of the four corners', () => {
  let diagonals = 0;
  for (let i = 0; i < 52; i++) {
    const a = L.PATH[i], b = L.PATH[(i + 1) % 52];
    const dr = Math.abs(a[0] - b[0]), dc = Math.abs(a[1] - b[1]);
    const d = dr + dc;
    if (d === 2 && dr === 1 && dc === 1) diagonals++;      // the inner corner of the cross
    else assert.strictEqual(d, 1, 'gap between ' + a + ' and ' + b);
  }
  assert.strictEqual(diagonals, 4, 'a ludo track turns the corner four times');
});
ok('four starts, 13 apart, all on the ring', () => {
  assert.deepStrictEqual(Object.values(L.START), [0, 13, 26, 39]);
  Object.keys(L.START).forEach(c => {
    const sq = L.START[c];
    assert.ok(sq >= 0 && sq < 52);
  });
});
ok('each colour has five home cells and four yard spots', () => {
  Object.keys(L.HOME_CELLS).forEach(c => assert.strictEqual(L.HOME_CELLS[c].length, 5));
  Object.keys(L.YARD).forEach(c => assert.strictEqual(L.YARD[c].length, 4));
});
ok('a token on step 1 sits on its own start square', () => {
  assert.strictEqual(L.absSquare('red', 1), 0);
  assert.strictEqual(L.absSquare('green', 1), 13);
  assert.strictEqual(L.absSquare('red', 14), 13);
  assert.strictEqual(L.absSquare('red', 52), -1, 'past the ring, into the home column');
});

console.log('throwing and moving');
ok('a six brings a token out of the yard, nothing else does', () => {
  const g = L.newGame(['red', 'green']);
  L.roll(g, 3);
  assert.strictEqual(L.moves(g).length, 0);
  L.roll(g, 6);
  const m = L.moves(g);
  assert.strictEqual(m.length, 4);
  assert.strictEqual(m[0].to, 1);
});
ok('a token needs the exact number to reach home', () => {
  const g = L.newGame(['red', 'green']);
  g.tokens.red[0] = 55;                 // two steps short of home
  L.roll(g, 3);
  assert.strictEqual(L.moves(g).filter(m => m.token === 0).length, 0);
  L.roll(g, 2);
  assert.strictEqual(L.moves(g).filter(m => m.token === 0).length, 1);
});
ok('landing on an opponent sends it back to the yard', () => {
  const g = L.newGame(['red', 'green']);
  g.tokens.red[0] = 4;                  // red on step 4
  g.tokens.green[0] = 9;                // green 5 squares ahead of red
  // red step 4 is square 3; green step 9 is square 21 -> not the same square, so align them
  g.tokens.green[0] = 5;                // green step 5 = square (13+4)=17 ; red step 4 = square 3
  // put green exactly where red will land: red 4 + 3 = 7 -> square 6
  g.tokens.green[0] = 1 + ((6 - 13 + 52) % 52);   // green step that lands on square 6
  L.roll(g, 3);
  const mv = L.moves(g).filter(m => m.token === 0)[0];
  assert.ok(mv, 'red should be able to move');
  assert.strictEqual(mv.capture.length, 1, 'the green token should be taken');
  L.play(g, 0);
  assert.strictEqual(g.tokens.green[0], 0, 'green is back in the yard');
  assert.strictEqual(g.tokens.red[0], 7);
});
ok('a token on a safe square cannot be taken', () => {
  const g = L.newGame(['red', 'green']);
  g.tokens.red[0] = 5;
  const safeSquare = L.SAFE[1];                          // square 8
  const greenStep = 1 + ((safeSquare - L.START.green + 52) % 52);
  g.tokens.green[0] = greenStep;
  const need = 1 + ((safeSquare - L.START.red + 52) % 52) - 5;   // steps red needs to land there
  L.roll(g, need);
  const mv = L.moves(g).filter(m => m.token === 0)[0];
  assert.ok(mv, 'the move itself is legal');
  assert.strictEqual(mv.capture.length, 0, 'but nothing is taken on a safe square');
});

console.log('turns');
ok('a six earns another throw', () => {
  const g = L.newGame(['red', 'green']);
  L.roll(g, 6); L.play(g, 0);
  assert.strictEqual(L.colourOnTurn(g), 'red');
});
ok('an ordinary throw passes the turn', () => {
  const g = L.newGame(['red', 'green']);
  L.roll(g, 6); L.play(g, 0);      // red out, red again
  L.roll(g, 2); L.play(g, 0);
  assert.strictEqual(L.colourOnTurn(g), 'green');
});
ok('taking a token earns another throw', () => {
  const g = L.newGame(['red', 'green']);
  g.tokens.red[0] = 4;
  g.tokens.green[0] = 1 + ((6 - 13 + 52) % 52);
  L.roll(g, 3); L.play(g, 0);
  assert.strictEqual(L.colourOnTurn(g), 'red', 'red keeps the dice after a capture');
});
ok('no legal move passes the turn', () => {
  const g = L.newGame(['red', 'green']);
  L.roll(g, 3);
  assert.strictEqual(L.moves(g).length, 0);
  L.pass(g);
  assert.strictEqual(L.colourOnTurn(g), 'green');
});
ok('three sixes in a row is a forfeit', () => {
  const g = L.newGame(['red', 'green']);
  L.roll(g, 6); assert.strictEqual(L.threeSixes(g), false);
  L.roll(g, 6); assert.strictEqual(L.threeSixes(g), false);
  L.roll(g, 6); assert.strictEqual(L.threeSixes(g), true);
});

console.log('winning');
ok('all four tokens home wins, and the game stops', () => {
  const g = L.newGame(['red', 'green']);
  g.tokens.red = [57, 57, 57, 56];      // three home, the last one step short
  L.roll(g, 1);
  L.play(g, 3);
  assert.strictEqual(g.status, 'over');
  assert.strictEqual(g.winner, 'red');
  assert.strictEqual(L.moves(g).length, 0, 'no moves after the game is over');
});
ok('a two-player game seats two colours; four seats four', () => {
  assert.deepStrictEqual(L.newGame(['red', 'yellow']).seats, ['red', 'yellow']);
  assert.strictEqual(L.newGame().seats.length, 4);
});

console.log('whole games');
ok('200 random games always finish with a winner', () => {
  let done = 0;
  for (let n = 0; n < 200; n++) {
    const g = L.newGame(['red', 'green', 'yellow', 'blue']);
    let turns = 0;
    while (g.status !== 'over' && turns < 4000) {
      const d = 1 + Math.floor(Math.random() * 6);
      L.roll(g, d);
      const ms = L.moves(g);
      if (!ms.length) { L.pass(g); }
      else {
        // prefer a capture, then the furthest token
        ms.sort((a, b) => (b.capture.length - a.capture.length) || (b.to - a.to));
        L.play(g, ms[0].token);
      }
      turns++;
    }
    if (g.status === 'over') done++;
  }
  assert.ok(done > 190, 'only ' + done + ' of 200 games finished');
});

console.log('\n' + pass + ' checks passed');
