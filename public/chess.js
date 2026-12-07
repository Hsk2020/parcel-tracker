/* Chaturanga / chess — rules engine. Shared by the server and the browser.
   64 squares, index 0 = a8 (top-left) ... 63 = h1.
   Pieces: K king, Q minister (queen), R chariot (rook), B elephant (bishop), N horse (knight), P soldier.
   Two variants:
     'modern'  — ordinary chess: castling, double pawn step, en passant, sliding elephant.
     'ancient' — chaturanga: elephant moves exactly two squares diagonally and may jump;
                 the minister moves one square diagonally; no castling, no double step, no en passant. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CHESS = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var START = [
    'bR','bN','bB','bQ','bK','bB','bN','bR',
    'bP','bP','bP','bP','bP','bP','bP','bP',
    null,null,null,null,null,null,null,null,
    null,null,null,null,null,null,null,null,
    null,null,null,null,null,null,null,null,
    null,null,null,null,null,null,null,null,
    'wP','wP','wP','wP','wP','wP','wP','wP',
    'wR','wN','wB','wQ','wK','wB','wN','wR'
  ];

  var N_OFF = [-17,-15,-10,-6,6,10,15,17];
  var K_OFF = [-9,-8,-7,-1,1,7,8,9];
  var R_DIR = [-8,8,-1,1];
  var B_DIR = [-9,-7,7,9];

  function file(i) { return i % 8; }
  function rank(i) { return Math.floor(i / 8); }
  function onBoard(i) { return i >= 0 && i < 64; }
  function colour(p) { return p ? p[0] : null; }
  function type(p) { return p ? p[1] : null; }
  function other(c) { return c === 'w' ? 'b' : 'w'; }
  function sq(i) { return 'abcdefgh'[file(i)] + (8 - rank(i)); }

  function newGame(variant) {
    return {
      board: START.slice(),
      turn: 'w',
      castling: variant === 'ancient' ? { wK: false, wQ: false, bK: false, bQ: false }
                                      : { wK: true, wQ: true, bK: true, bQ: true },
      ep: -1,
      variant: variant === 'ancient' ? 'ancient' : 'modern',
      halfmove: 0,
      fullmove: 1,
      history: [],
      keys: [positionKey({ board: START, turn: 'w', ep: -1,
                           castling: { wK: true, wQ: true, bK: true, bQ: true } })],
      status: 'playing',      // playing | check | mate | stalemate | draw
      drawReason: null,       // repetition | fifty | material | agreed
      winner: null,
      last: null
    };
  }

  /* a compact fingerprint of a position: what a repetition is counted on */
  function positionKey(s) {
    var c = s.castling || {};
    return s.board.join('') + '|' + s.turn + '|' + s.ep + '|' +
      (c.wK ? 'K' : '') + (c.wQ ? 'Q' : '') + (c.bK ? 'k' : '') + (c.bQ ? 'q' : '');
  }

  function clone(s) {
    return {
      board: s.board.slice(), turn: s.turn,
      castling: { wK: s.castling.wK, wQ: s.castling.wQ, bK: s.castling.bK, bQ: s.castling.bQ },
      ep: s.ep, variant: s.variant, halfmove: s.halfmove, fullmove: s.fullmove,
      history: s.history.slice(), keys: (s.keys || []).slice(),
      status: s.status, drawReason: s.drawReason || null, winner: s.winner,
      last: s.last ? { from: s.last.from, to: s.last.to } : null
    };
  }

  function attacked(board, target, by) {
    // pawns: a white pawn on i attacks i-9 and i-7, so it sits at target+9 or target+7
    var dir = by === 'w' ? 1 : -1;
    for (var d = 0; d < 2; d++) {
      var o = target + (d === 0 ? 9 : 7) * dir;
      if (onBoard(o) && Math.abs(file(o) - file(target)) === 1 && board[o] === by + 'P') return true;
    }
    // knights
    for (var n = 0; n < 8; n++) {
      var j = target + N_OFF[n];
      if (!onBoard(j)) continue;
      var df = Math.abs(file(j) - file(target)), dr = Math.abs(rank(j) - rank(target));
      if ((df === 1 && dr === 2) || (df === 2 && dr === 1)) {
        if (board[j] === by + 'N') return true;
      }
    }
    // king
    for (var k = 0; k < 8; k++) {
      var m = target + K_OFF[k];
      if (onBoard(m) && Math.abs(file(m) - file(target)) <= 1 && Math.abs(rank(m) - rank(target)) <= 1) {
        if (board[m] === by + 'K') return true;
      }
    }
    // chariot and minister along ranks/files
    for (var r = 0; r < 4; r++) {
      var step = R_DIR[r], cur = target;
      while (true) {
        var nx = cur + step;
        if (!onBoard(nx)) break;
        if (Math.abs(file(nx) - file(cur)) > 1) break;      // wrapped a row
        cur = nx;
        var pc = board[cur];
        if (!pc) continue;
        if (pc === by + 'R' || pc === by + 'Q') return true;
        break;
      }
    }
    // elephant / bishop along diagonals
    for (var b = 0; b < 4; b++) {
      var st = B_DIR[b], c2 = target;
      while (true) {
        var n2 = c2 + st;
        if (!onBoard(n2)) break;
        if (Math.abs(file(n2) - file(c2)) !== 1) break;
        c2 = n2;
        var p2 = board[c2];
        if (!p2) continue;
        if (p2 === by + 'B' || p2 === by + 'Q') return true;
        break;
      }
    }
    return false;
  }

  function kingAt(board, c) {
    for (var i = 0; i < 64; i++) if (board[i] === c + 'K') return i;
    return -1;
  }

  function inCheck(state, c) {
    var k = kingAt(state.board, c);
    return k >= 0 && attacked(state.board, k, other(c));
  }

  /* pseudo-legal moves for the piece on `from` */
  function pseudo(state, from) {
    var p = state.board[from];
    if (!p) return [];
    var c = colour(p), t = type(p), out = [];
    var ancient = state.variant === 'ancient';

    function push(to, promo) {
      if (!onBoard(to)) return;
      var q = state.board[to];
      if (q && colour(q) === c) return;
      out.push({ from: from, to: to, promo: promo || null });
    }
    function slide(dirs, oneStep) {
      dirs.forEach(function (st) {
        var cur = from;
        while (true) {
          var nx = cur + st;
          if (!onBoard(nx)) break;
          if (Math.abs(file(nx) - file(cur)) > 1) break;
          cur = nx;
          if (state.board[cur]) { push(cur); break; }
          push(cur);
          if (oneStep) break;
        }
      });
    }

    if (t === 'P') {
      var dir = c === 'w' ? -8 : 8;
      var startRank = c === 'w' ? 6 : 1;
      var lastRank = c === 'w' ? 0 : 7;
      var one = from + dir;
      if (onBoard(one) && !state.board[one]) {
        if (rank(one) === lastRank) out.push({ from: from, to: one, promo: 'Q' });
        else {
          out.push({ from: from, to: one });
          var two = from + 2 * dir;
          if (!ancient && rank(from) === startRank && onBoard(two) && !state.board[two]) {
            out.push({ from: from, to: two });
          }
        }
      }
      [-1, 1].forEach(function (side) {
        var cap = from + dir + side;
        if (!onBoard(cap) || Math.abs(file(cap) - file(from)) !== 1) return;
        var q = state.board[cap];
        if (q && colour(q) !== c) {
          if (rank(cap) === lastRank) out.push({ from: from, to: cap, promo: 'Q' });
          else out.push({ from: from, to: cap });
        } else if (!ancient && !q && cap === state.ep) {
          out.push({ from: from, to: cap, ep: true });
        }
      });
    } else if (t === 'N') {
      N_OFF.forEach(function (off) {
        var to = from + off;
        if (!onBoard(to)) return;
        var df = Math.abs(file(to) - file(from)), dr = Math.abs(rank(to) - rank(from));
        if ((df === 1 && dr === 2) || (df === 2 && dr === 1)) push(to);
      });
    } else if (t === 'R') {
      slide(R_DIR, false);
    } else if (t === 'B') {
      if (ancient) {
        B_DIR.forEach(function (st) {                       // exactly two squares, jumping
          var mid = from + st, to = from + 2 * st;
          if (!onBoard(to)) return;
          if (Math.abs(file(to) - file(from)) !== 2) return;
          push(to);
        });
      } else slide(B_DIR, false);
    } else if (t === 'Q') {
      if (ancient) slide(B_DIR, true);                       // minister: one step diagonally
      else slide(R_DIR.concat(B_DIR), false);
    } else if (t === 'K') {
      K_OFF.forEach(function (off) {
        var to = from + off;
        if (!onBoard(to)) return;
        if (Math.abs(file(to) - file(from)) > 1) return;
        push(to);
      });
      if (!ancient) {
        var rights = state.castling;
        if (c === 'w' && from === 60) {
          if (rights.wK && !state.board[61] && !state.board[62] && state.board[63] === 'wR' &&
              !attacked(state.board, 60, 'b') && !attacked(state.board, 61, 'b') && !attacked(state.board, 62, 'b')) {
            out.push({ from: 60, to: 62, castle: 'K' });
          }
          if (rights.wQ && !state.board[59] && !state.board[58] && !state.board[57] && state.board[56] === 'wR' &&
              !attacked(state.board, 60, 'b') && !attacked(state.board, 59, 'b') && !attacked(state.board, 58, 'b')) {
            out.push({ from: 60, to: 58, castle: 'Q' });
          }
        }
        if (c === 'b' && from === 4) {
          if (rights.bK && !state.board[5] && !state.board[6] && state.board[7] === 'bR' &&
              !attacked(state.board, 4, 'w') && !attacked(state.board, 5, 'w') && !attacked(state.board, 6, 'w')) {
            out.push({ from: 4, to: 6, castle: 'K' });
          }
          if (rights.bQ && !state.board[3] && !state.board[2] && !state.board[1] && state.board[0] === 'bR' &&
              !attacked(state.board, 4, 'w') && !attacked(state.board, 3, 'w') && !attacked(state.board, 2, 'w')) {
            out.push({ from: 4, to: 2, castle: 'Q' });
          }
        }
      }
    }
    return out;
  }

  function applyRaw(state, mv) {
    var s = clone(state);
    var p = s.board[mv.from];
    var c = colour(p), t = type(p);

    s.board[mv.from] = null;
    s.board[mv.to] = mv.promo ? c + mv.promo : p;

    if (mv.ep) s.board[mv.to + (c === 'w' ? 8 : -8)] = null;

    if (mv.castle === 'K') {
      if (c === 'w') { s.board[61] = 'wR'; s.board[63] = null; }
      else { s.board[5] = 'bR'; s.board[7] = null; }
    }
    if (mv.castle === 'Q') {
      if (c === 'w') { s.board[59] = 'wR'; s.board[56] = null; }
      else { s.board[3] = 'bR'; s.board[0] = null; }
    }

    // castling rights die when king or rook moves, or a rook is taken
    if (t === 'K') { s.castling[c + 'K'] = false; s.castling[c + 'Q'] = false; }
    if (t === 'R') {
      if (mv.from === 63) s.castling.wK = false;
      if (mv.from === 56) s.castling.wQ = false;
      if (mv.from === 7) s.castling.bK = false;
      if (mv.from === 0) s.castling.bQ = false;
    }
    if (mv.to === 63) s.castling.wK = false;
    if (mv.to === 56) s.castling.wQ = false;
    if (mv.to === 7) s.castling.bK = false;
    if (mv.to === 0) s.castling.bQ = false;

    s.ep = (t === 'P' && Math.abs(rank(mv.to) - rank(mv.from)) === 2) ? (mv.from + mv.to) / 2 : -1;
    s.halfmove = (t === 'P' || state.board[mv.to]) ? 0 : s.halfmove + 1;
    if (c === 'b') s.fullmove++;
    s.turn = other(c);
    s.last = { from: mv.from, to: mv.to };
    s.history.push({ from: mv.from, to: mv.to, piece: p, promo: mv.promo || null,
                     capture: state.board[mv.to] || null, castle: mv.castle || null, ep: !!mv.ep });
    s.keys = (s.keys || []).slice();
    s.keys.push(positionKey(s));
    return s;
  }

  /* the three draws that need no agreement */
  function materialDraw(s) {
    var pieces = [];
    for (var i = 0; i < 64; i++) if (s.board[i] && s.board[i][1] !== 'K') pieces.push(s.board[i][1]);
    if (pieces.length === 0) return true;                        // king against king
    if (pieces.length === 1 && (pieces[0] === 'B' || pieces[0] === 'N')) return true;
    return false;
  }

  function repetitions(s) {
    var key = positionKey(s), n = 0;
    for (var i = 0; i < (s.keys || []).length; i++) if (s.keys[i] === key) n++;
    return n;
  }

  function legalFrom(state, from) {
    var p = state.board[from];
    if (!p || colour(p) !== state.turn) return [];
    return pseudo(state, from).filter(function (mv) {
      var after = applyRaw(state, mv);
      return !inCheck(after, colour(p));
    });
  }

  function allLegal(state) {
    var out = [];
    for (var i = 0; i < 64; i++) {
      if (state.board[i] && colour(state.board[i]) === state.turn) {
        out = out.concat(legalFrom(state, i));
      }
    }
    return out;
  }

  function finish(s) {
    var moves = allLegal(s);
    if (moves.length === 0) {
      if (inCheck(s, s.turn)) { s.status = 'mate'; s.winner = other(s.turn); }
      else { s.status = 'stalemate'; s.winner = null; }
      return s;
    }
    // draws that end the game without agreement
    if (s.halfmove >= 100) { s.status = 'draw'; s.drawReason = 'fifty'; s.winner = null; return s; }
    if (repetitions(s) >= 3) { s.status = 'draw'; s.drawReason = 'repetition'; s.winner = null; return s; }
    if (materialDraw(s)) { s.status = 'draw'; s.drawReason = 'material'; s.winner = null; return s; }
    s.drawReason = null;
    if (inCheck(s, s.turn)) s.status = 'check'; else s.status = 'playing';
    return s;
  }

  /* Play a move. Returns { state, ok, error }. */
  function play(state, from, to, promo) {
    if (state.status === 'mate' || state.status === 'stalemate' || state.status === 'draw') {
      return { state: state, ok: false, error: 'The game is over.' };
    }
    var legal = legalFrom(state, from);
    var mv = null;
    for (var i = 0; i < legal.length; i++) {
      if (legal[i].to === to) { mv = legal[i]; break; }
    }
    if (!mv) return { state: state, ok: false, error: 'That move is not legal.' };

    var chosen = mv.promo ? (promo === 'R' || promo === 'B' || promo === 'N' ? promo : 'Q') : null;
    var next = applyRaw(state, { from: from, to: to, promo: chosen,
                                 ep: mv.ep, castle: mv.castle });
    next = finish(next);
    return { state: next, ok: true };
  }

  /* Every legal destination for a square — what the client highlights. */
  function targets(state, from) {
    return legalFrom(state, from).map(function (m) { return m.to; });
  }

  return {
    START: START, newGame: newGame, clone: clone, play: play, targets: targets,
    legalFrom: legalFrom, allLegal: allLegal, inCheck: inCheck, attacked: attacked,
    sq: sq, file: file, rank: rank, colour: colour, type: type, other: other,
    positionKey: positionKey, repetitions: repetitions, materialDraw: materialDraw,
    /* the position a draw offer is made in, for the client to show */
    isOver: function (s) { return s.status === 'mate' || s.status === 'stalemate' || s.status === 'draw'; },
    agreeDraw: function (s, by) {
      var n = clone(s);
      n.status = 'draw'; n.drawReason = 'agreed'; n.winner = null;
      n.history.push({ from: -1, to: -1, piece: 'agreed', by: by });
      return n;
    }
  };
});
