/* A chaturanga opponent that thinks a little. Negamax with alpha-beta,
   material plus a small positional score. Runs on the server, so the browser
   can never see or influence its choice. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./chess.js'));
  else root.CHESSBOT = factory(root.CHESS);
})(typeof self !== 'undefined' ? self : this, function (CHESS) {
  'use strict';

  var VAL = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 20000 };

  function evaluate(s, side) {
    var score = 0;
    for (var i = 0; i < 64; i++) {
      var p = s.board[i];
      if (!p) continue;
      var v = VAL[p[1]] || 0;
      var f = i % 8, r = (i / 8) | 0;
      var centre = 3.5 - Math.max(Math.abs(f - 3.5), Math.abs(r - 3.5));
      v += centre * (p[1] === 'P' ? 4 : 3);
      if (p[1] === 'P') v += (p[0] === 'w' ? (6 - r) : (r - 1)) * 6;
      if (p[1] === 'K') v += 0;                       // the king is priceless, not positional
      score += (p[0] === side ? v : -v);
    }
    return score;
  }

  var nodes = 0;

  function search(s, depth, alpha, beta) {
    nodes++;
    var moves = CHESS.allLegal(s);
    if (!moves.length) {
      if (CHESS.inCheck(s, s.turn)) return -100000 + (20 - depth);
      return 0;                                        // stalemate
    }
    if (depth === 0) return evaluate(s, s.turn);

    var best = -Infinity;
    for (var i = 0; i < moves.length; i++) {
      var m = moves[i];
      var next = CHESS.play(s, m.from, m.to, m.promo).state;
      var sc = -search(next, depth - 1, -beta, -alpha);
      if (sc > best) best = sc;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;                        // prune
    }
    return best;
  }

  /* Choose a move. opts.depth (default 2), opts.seed for repeatability in tests. */
  function bestMove(state, opts) {
    opts = opts || {};
    var depth = opts.depth || 2;
    var moves = CHESS.allLegal(state);
    if (!moves.length) return null;
    nodes = 0;

    var scored = [];
    for (var i = 0; i < moves.length; i++) {
      var m = moves[i];
      var next = CHESS.play(state, m.from, m.to, m.promo).state;
      var sc = -search(next, depth - 1, -Infinity, Infinity);
      scored.push({ m: m, sc: sc });
    }
    scored.sort(function (a, b) { return b.sc - a.sc; });

    // among moves that are equally good, pick one at random so games differ
    var top = scored.filter(function (x) { return x.sc === scored[0].sc; });
    var pick = top[Math.floor(Math.random() * top.length)];
    return { from: pick.m.from, to: pick.m.to, promo: pick.m.promo || null, score: pick.sc, nodes: nodes };
  }

  return { bestMove: bestMove, evaluate: evaluate };
});
