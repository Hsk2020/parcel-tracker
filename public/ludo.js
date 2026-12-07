/* Ludo — rules engine. Shared by the server and the browser.
   One 52-square ring, four home columns, four tokens each.

   A token's position is a single number:
     0        in its base (yard)
     1..51    on the ring; the absolute square is (start + step - 1) % 52
     52..57   up its own home column; 57 is home, and it must be reached exactly
   Colours start 13 apart: red 0, green 13, yellow 26, blue 39. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LUDO = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var COLOURS = ['red', 'green', 'yellow', 'blue'];
  var START = { red: 0, green: 13, yellow: 26, blue: 39 };
  var RING = 52, HOME = 57, TOKENS = 4;

  /* the 52 ring squares as [row, col] on a 15x15 board, clockwise from red's start */
  var PATH = [
    [6,1],[6,2],[6,3],[6,4],[6,5],
    [5,6],[4,6],[3,6],[2,6],[1,6],[0,6],
    [0,7],
    [0,8],[1,8],[2,8],[3,8],[4,8],[5,8],
    [6,9],[6,10],[6,11],[6,12],[6,13],[6,14],
    [7,14],
    [8,14],[8,13],[8,12],[8,11],[8,10],[8,9],
    [9,8],[10,8],[11,8],[12,8],[13,8],[14,8],
    [14,7],
    [14,6],[13,6],[12,6],[11,6],[10,6],[9,6],
    [8,5],[8,4],[8,3],[8,2],[8,1],[8,0],
    [7,0],
    [6,0]
  ];

  /* the five home-column squares for each colour, ending at the centre */
  var HOME_CELLS = {
    red:    [[7,1],[7,2],[7,3],[7,4],[7,5]],
    green:  [[1,7],[2,7],[3,7],[4,7],[5,7]],
    yellow: [[7,13],[7,12],[7,11],[7,10],[7,9]],
    blue:   [[13,7],[12,7],[11,7],[10,7],[9,7]]
  };

  /* the four bases, and where their tokens rest when they are out */
  var YARD = {
    red:    [[1.5,1.5],[1.5,3.5],[3.5,1.5],[3.5,3.5]],
    green:  [[1.5,13.5],[1.5,11.5],[3.5,13.5],[3.5,11.5]],
    yellow: [[13.5,13.5],[13.5,11.5],[11.5,13.5],[11.5,11.5]],
    blue:   [[13.5,1.5],[13.5,3.5],[11.5,1.5],[11.5,3.5]]
  };

  /* squares where a token cannot be taken: the four starts and four stars */
  var SAFE = [0, 8, 13, 21, 26, 34, 39, 47];

  function newGame(players) {
    var seats = players && players.length ? players : COLOURS.slice();
    var tokens = {};
    seats.forEach(function (c) { tokens[c] = [0, 0, 0, 0]; });
    return {
      seats: seats,
      tokens: tokens,
      turn: 0,
      dice: null,
      sixes: 0,          // consecutive sixes by the player on turn
      status: 'playing', // playing | over
      winner: null,
      last: null,        // { colour, token, from, to, captured: [] }
      log: []
    };
  }

  function clone(s) {
    var t = {};
    Object.keys(s.tokens).forEach(function (c) { t[c] = s.tokens[c].slice(); });
    return {
      seats: s.seats.slice(), tokens: t, turn: s.turn, dice: s.dice, sixes: s.sixes,
      status: s.status, winner: s.winner,
      last: s.last ? JSON.parse(JSON.stringify(s.last)) : null,
      log: s.log.slice(-40)
    };
  }

  function colourOnTurn(s) { return s.seats[s.turn]; }

  function absSquare(colour, step) {
    return step >= 1 && step <= 51 ? (START[colour] + step - 1) % RING : -1;
  }

  /* who stands on this ring square, ignoring the colour that owns it */
  function occupants(s, square) {
    var out = [];
    Object.keys(s.tokens).forEach(function (c) {
      s.tokens[c].forEach(function (step, i) {
        if (absSquare(c, step) === square) out.push({ colour: c, token: i });
      });
    });
    return out;
  }

  /* every move available to the colour on turn with the dice it has */
  function moves(s) {
    var c = colourOnTurn(s);
    if (!c || s.status === 'over') return [];
    var d = s.dice;
    if (!d) return [];
    var out = [];
    s.tokens[c].forEach(function (step, i) {
      if (step === HOME) return;
      if (step === 0) {
        if (d === 6) out.push({ token: i, from: 0, to: 1, capture: [] });
        return;
      }
      var to = step + d;
      if (to > HOME) return;                       // needs the exact number
      var captures = [];
      if (to <= 51) {
        var sq = absSquare(c, to);
        if (SAFE.indexOf(sq) === -1) {
          occupants(s, sq).forEach(function (o) {
            if (o.colour !== c) captures.push(o);
          });
        }
      }
      out.push({ token: i, from: step, to: to, capture: captures });
    });
    return out;
  }

  /* roll for the colour on turn. Returns the dice value. */
  function roll(s, value) {
    s.dice = value;
    if (value === 6) s.sixes += 1;
    else s.sixes = 0;
    return value;
  }

  /* play one of the moves from moves(); returns { ok, error } */
  function play(s, tokenIndex) {
    var list = moves(s);
    var mv = null;
    for (var i = 0; i < list.length; i++) if (list[i].token === tokenIndex) mv = list[i];
    if (!mv) return { ok: false, error: 'That token cannot move with this throw.' };

    var c = colourOnTurn(s);
    s.tokens[c][tokenIndex] = mv.to;

    var captured = [];
    mv.capture.forEach(function (o) {
      s.tokens[o.colour][o.token] = 0;             // back to its yard
      captured.push(o);
    });

    s.last = { colour: c, token: tokenIndex, from: mv.from, to: mv.to, captured: captured };
    s.log.push({ colour: c, token: tokenIndex, from: mv.from, to: mv.to, dice: s.dice, captured: captured.length });

    var finished = s.tokens[c].every(function (step) { return step === HOME; });
    if (finished) {
      s.status = 'over';
      s.winner = c;
      s.dice = null;
      return { ok: true };
    }

    // another throw for a six, for taking a token, or for bringing one home
    var again = s.dice === 6 || captured.length > 0 || mv.to === HOME;
    s.dice = null;
    if (!again) next(s);
    else if (s.dice === 6) s.sixes = s.sixes;
    return { ok: true };
  }

  function next(s) {
    s.sixes = 0;
    s.turn = (s.turn + 1) % s.seats.length;
  }

  /* the turn passes without a move — no legal token for this throw */
  function pass(s) {
    var again = s.dice === 6;
    s.dice = null;
    if (!again) next(s);
    return { ok: true };
  }

  /* three sixes in a row forfeits the turn */
  function threeSixes(s) { return s.sixes >= 3; }

  return {
    COLOURS: COLOURS, START: START, PATH: PATH, HOME_CELLS: HOME_CELLS, YARD: YARD,
    SAFE: SAFE, RING: RING, HOME: HOME,
    newGame: newGame, clone: clone, moves: moves, roll: roll, play: play, pass: pass,
    next: next, absSquare: absSquare, occupants: occupants, colourOnTurn: colourOnTurn,
    threeSixes: threeSixes
  };
});
