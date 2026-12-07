/* Chaturanga client: board, pieces, rooms. */
(function () {
  'use strict';
  var C = window.CHESS;
  var el = function (id) { return document.getElementById(id); };

  var me = null, room = null, es = null, selected = -1, legal = [], pending = null;
  var lang = 'te';

  var STR = {
    en: {
      yourTurn: 'Your move.', theirTurn: 'Waiting for ', check: 'Check.', mate: 'Checkmate.',
      stalemate: 'Stalemate — a draw.', won: ' wins.', white: 'White', black: 'Black',
      start: 'Start the game', wait: 'Waiting for an opponent.', host: 'host', you: 'you',
      move: 'Move', newGame: 'Play again', promote: 'Promote to', notStarted: 'Not started',
      draw: 'Draw.', drawAgreed: 'Draw agreed — both sides accepted.',
      drawRepetition: 'Draw — the same position three times.',
      drawFifty: 'Draw — fifty moves without a capture.',
      drawMaterial: 'Draw — not enough pieces left to mate.',
      offerBtn: 'Offer a draw', acceptBtn: 'Accept draw', declineBtn: 'Decline',
      offeredBy: ' offers a draw.', youOffered: 'You offered a draw — waiting for the answer.',
      undo: 'Undo', tookW: 'White took', tookB: 'Black took'
    },
    te: {
      yourTurn: 'మీ ఎత్తు.', theirTurn: 'వేచి ఉంది: ', check: 'శహా!', mate: 'చెక్‌మేట్!',
      stalemate: 'స్తంభన — ఆట డ్రా.', won: ' గెలిచారు.', white: 'తెలుపు', black: 'నలుపు',
      start: 'ఆట ప్రారంభించు', wait: 'ప్రత్యర్థి కోసం వేచి ఉంది.', host: 'యజమాని', you: 'మీరు',
      move: 'ఎత్తు', newGame: 'మళ్ళీ ఆడు', promote: 'ఎన్నుకోండి', notStarted: 'ఇంకా మొదలవలేదు',
      draw: 'డ్రా.', drawAgreed: 'డ్రా అంగీకరించబడింది.',
      drawRepetition: 'డ్రా — అదే స్థితి మూడుసార్లు.',
      drawFifty: 'డ్రా — యాభై ఎత్తుల వరకు కోత లేదు.',
      drawMaterial: 'డ్రా — గెలవడానికి సరిపడా ముక్కలు లేవు.',
      offerBtn: 'డ్రా ఆఫర్', acceptBtn: 'అంగీకరించు', declineBtn: 'తిరస్కరించు',
      offeredBy: ' డ్రా ఆఫర్ చేశారు.', youOffered: 'మీరు డ్రా ఆఫర్ చేశారు — సమాధానం కోసం వేచి ఉంది.',
      undo: 'వెనక్కి', tookW: 'తెలుపు తీసుకున్నవి', tookB: 'నలుపు తీసుకున్నవి'
    }
  };
  function t(k) { return (STR[lang] && STR[lang][k]) || STR.en[k]; }

  /* ---------- the pieces ---------- */
  function pieceSVG(code) {
    var side = code[0], t2 = code[1];
    var fill = side === 'w' ? '#f7efdc' : '#2b2a6b';
    var stroke = side === 'w' ? '#4a3a2a' : '#12122e';
    var body = '';
    if (t2 === 'P') body = '<circle cx="50" cy="34" r="12"/><path d="M38 78 Q40 56 50 50 Q60 56 62 78 Z"/><rect x="34" y="78" width="32" height="9" rx="3"/>';
    if (t2 === 'R') body = '<path d="M30 26 h9 v9 h7 v-9 h8 v9 h7 v-9 h9 v17 h-7 v34 h7 v12 h-40 v-12 h7 v-34 h-7 Z"/>';
    if (t2 === 'N') body = '<path d="M36 86 h34 v-9 q-4 -20 -14 -27 l4 -11 -9 3 -4 -8 -6 9 q-14 6 -15 22 l7 -3 4 8 q-5 6 -5 16 Z"/>';
    if (t2 === 'B') body = '<path d="M50 20 q13 10 13 24 q0 10 -5 16 q11 6 11 18 h-38 q0 -12 11 -18 q-5 -6 -5 -16 q0 -14 13 -24 Z"/><circle cx="50" cy="16" r="4"/>';
    if (t2 === 'Q') body = '<path d="M28 84 h44 v-9 h-6 l3 -32 -9 12 -6 -18 -6 18 -9 -12 3 32 h-6 Z"/><circle cx="28" cy="38" r="5"/><circle cx="50" cy="26" r="5"/><circle cx="72" cy="38" r="5"/>';
    if (t2 === 'K') body = '<path d="M30 86 h40 v-9 h-6 l2 -30 h-10 v-9 h-12 v9 h-10 l2 30 h-6 Z"/><path d="M50 12 v14 M43 19 h14"/>';
    return '<svg viewBox="0 0 100 100" class="pc"><g fill="' + fill + '" stroke="' + stroke +
           '" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">' + body + '</g></svg>';
  }

  /* ---------- board ---------- */
  function buildBoard() {
    var box = el('cboard');
    box.innerHTML = '';
    for (var i = 0; i < 64; i++) {
      var d = document.createElement('div');
      d.className = 'sq ' + ((C.file(i) + C.rank(i)) % 2 ? 'dark' : 'light');
      d.setAttribute('data-i', i);
      d.setAttribute('role', 'gridcell');
      box.appendChild(d);
    }
    box.addEventListener('click', onClick);
  }

  function paint(game) {
    var cells = el('cboard').children;
    for (var i = 0; i < 64; i++) {
      var cell = cells[i];
      cell.className = 'sq ' + ((C.file(i) + C.rank(i)) % 2 ? 'dark' : 'light');
      cell.innerHTML = '';
      if (game) {
        if (game.last && (game.last.from === i || game.last.to === i)) cell.className += ' last';
        if (selected === i) cell.className += ' sel';
        if (legal.indexOf(i) >= 0) cell.className += ' can';
        var p = game.board[i];
        if (p) cell.innerHTML = pieceSVG(p);
      }
    }
    // coordinates on the edges
    for (var j = 0; j < 8; j++) {
      cells[j].setAttribute('data-file', 'abcdefgh'[j]);
      cells[j * 8].setAttribute('data-rank', String(8 - j));
    }
  }

  function mySide() {
    if (!room || !me) return null;
    var p = room.players.filter(function (x) { return x.id === me.id; })[0];
    return p ? p.side : null;
  }

  /* pieces each side has taken, from the move list */
  var WORTH = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 };
  function captured(g) {
    var byWhite = [], byBlack = [], w = 0, b = 0;
    (g && g.history ? g.history : []).forEach(function (h) {
      if (!h.capture) return;
      var v = WORTH[h.capture[1]] || 0;
      if (h.piece[0] === 'w') { byWhite.push(h.capture); w += v; }
      else { byBlack.push(h.capture); b += v; }
    });
    return { byWhite: byWhite, byBlack: byBlack, w: w, b: b };
  }

  function paintTrays(g) {
    var c = captured(g);
    el('trayWLabel').textContent = t('tookW');
    el('trayBLabel').textContent = t('tookB');
    el('trayW').innerHTML = c.byWhite.map(function (p) { return pieceSVG(p); }).join('');
    el('trayB').innerHTML = c.byBlack.map(function (p) { return pieceSVG(p); }).join('');
    var diff = c.w - c.b;
    el('trayWAdv').textContent = diff > 0 ? '+' + diff : '';
    el('trayBAdv').textContent = diff < 0 ? '+' + (-diff) : '';
  }

  function canUndo(g, r) {
    if (!g || !g.started || C.isOver(g)) return false;
    var moves = (g.history || []).filter(function (h) { return h.piece !== 'agreed'; });
    if (!moves.length) return false;
    var lastColour = moves[moves.length - 1].piece[0];
    if (r.bot) return mySide() === 'w' && g.turn === 'w' && moves.length >= 2;
    return mySide() === lastColour;
  }

  function onClick(e) {
    var cell = e.target.closest ? e.target.closest('.sq') : null;
    if (!cell || !room || !room.game || !room.game.started) return;
    var g = room.game;
    var i = Number(cell.getAttribute('data-i'));
    var side = mySide();
    if (g.status === 'mate' || g.status === 'stalemate' || g.status === 'draw') return;
    if (g.turn !== side) return;

    if (selected >= 0 && legal.indexOf(i) >= 0) {
      var moves = C.legalFrom(g, selected).filter(function (m) { return m.to === i; });
      if (moves.length && moves[0].promo) {
        pending = { from: selected, to: i };
        el('promoBar').hidden = false;
        return;
      }
      sendMove(selected, i, null);
      return;
    }
    if (g.board[i] && g.board[i][0] === side) {
      selected = i;
      legal = C.targets(g, i);
    } else {
      selected = -1; legal = [];
    }
    paint(g);
  }

  function sendMove(from, to, promo) {
    selected = -1; legal = []; pending = null;
    el('promoBar').hidden = true;
    api('/api/c/move', { code: me.code, token: me.token, from: from, to: to, promo: promo })
      .then(render)
      .catch(function (err) { el('chint').textContent = err.message; paint(room.game); });
  }

  /* ---------- render ---------- */
  function render(r) {
    room = r;
    var g = r.game;
    el('roomchip').hidden = false;
    el('roomcode').textContent = r.code;
    el('variantTag').textContent = r.variant === 'ancient' ? 'చతురంగం · ancient' : 'chess · modern';

    var pl = el('cplayers');
    pl.innerHTML = '';
    r.players.forEach(function (p) {
      var row = document.createElement('div');
      row.className = 'prow' + (g && g.started && !g.winner && g.turn === p.side ? ' turn' : '');
      var dot = document.createElement('span');
      dot.className = 'pdot';
      dot.style.background = p.side === 'w' ? '#f7efdc' : '#2b2a6b';
      dot.style.boxShadow = 'inset 0 0 0 1px #8a7a63';
      var nm = document.createElement('span');
      nm.className = 'pname';
      nm.textContent = p.name + (me && p.id === me.id ? ' (' + t('you') + ')' : '');
      row.appendChild(dot); row.appendChild(nm);
      if (r.host === p.id) {
        var tag = document.createElement('span'); tag.className = 'ptag'; tag.textContent = t('host');
        row.appendChild(tag);
      }
      var w = document.createElement('span');
      w.className = 'pwhere';
      w.innerHTML = '<b>' + (p.side === 'w' ? t('white') : t('black')) + '</b>';
      row.appendChild(w);
      pl.appendChild(row);
    });

    paint(g);
    paintTrays(g);

    var log = el('clog');
    log.innerHTML = '';
    if (g) {
      g.history.slice(-40).forEach(function (h, idx) {
        var li = document.createElement('li');
        var num = Math.floor((g.history.length - Math.min(40, g.history.length) + idx) / 2) + 1;
        li.textContent = (idx % 2 === 0 ? num + '. ' : '') + (h.piece[1]) + ' ' +
          C.sq(h.from) + '→' + C.sq(h.to) + (h.capture ? ' ×' : '');
        log.appendChild(li);
      });
      log.scrollTop = log.scrollHeight;
    }

    var st = el('cstatus'), sub = el('csub');
    el('chint').textContent = (g && g.started) ? 'Click a piece, then its square.' : 'Create or join a room to begin.';
    if (!g || !g.started) {
      st.textContent = t('notStarted');
      sub.textContent = r.players.length < 2 ? t('wait') : 'Everyone in? The host can start.';
    } else if (g.status === 'mate') {
      var w = r.players.filter(function (p) { return p.side === g.winner; })[0];
      st.textContent = t('mate');
      sub.textContent = (w ? w.name : '') + t('won');
    } else if (g.status === 'stalemate') {
      st.textContent = t('stalemate');
      sub.textContent = '';
    } else if (g.status === 'draw') {
      st.textContent = t('draw');
      sub.textContent = g.drawReason === 'repetition' ? t('drawRepetition')
        : g.drawReason === 'fifty' ? t('drawFifty')
        : g.drawReason === 'material' ? t('drawMaterial')
        : t('drawAgreed');
    } else if (g.turn === mySide()) {
      st.textContent = g.status === 'check' ? t('check') : t('yourTurn');
      sub.textContent = g.status === 'check' ? 'Move out of check.' : '';
    } else {
      var opp = r.players.filter(function (p) { return p.side === g.turn; })[0];
      st.textContent = t('theirTurn') + (opp ? opp.name : '');
      sub.textContent = g.status === 'check' ? t('check') : '';
    }

    var isHost = me && r.host === me.id;
    el('startBtn').hidden = !(isHost && (!g || !g.started) && r.players.length >= 2);
    el('againBtn').hidden = !(isHost && g && (g.status === 'mate' || g.status === 'stalemate' || g.status === 'draw'));
    el('undoBtn').hidden = !canUndo(g, r);

    // draw offers
    var live = g && g.started && !C.isOver(g);
    var mine = r.offer && me && r.offer.by === me.id;
    el('offerBtn').hidden = !(live && !r.offer);
    el('acceptBtn').hidden = !(r.offer && !mine);
    el('declineBtn').hidden = !(r.offer && !mine);
    if (r.offer) {
      if (mine) sub.textContent = t('youOffered');
      else {
        var who = r.players.filter(function (p) { return p.id === r.offer.by; })[0];
        sub.textContent = (who ? who.name : '') + t('offeredBy');
      }
    }
    el('lobby').hidden = true;
  }

  /* ---------- api ---------- */
  function api(path, body) {
    return fetch(path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {})
    }).then(function (r) {
      return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'Request failed'); return j; });
    });
  }

  function connect(code) {
    if (es) es.close();
    es = new EventSource('/api/c/events?code=' + encodeURIComponent(code));
    es.onmessage = function (ev) {
      try { render(JSON.parse(ev.data)); } catch (e) { console.error(e); }
    };
  }

  function save(s) { me = s; try { localStorage.setItem('hsk.chess', JSON.stringify(s)); } catch (e) {} }

  function createRoom() {
    var name = el('nameInput').value.trim() || 'Guest';
    var picked = document.querySelector('input[name="vt"]:checked');
    var bot = el('vsBot') && el('vsBot').checked;
    api('/api/c/create', { name: name, variant: picked ? picked.value : 'modern', vsBot: bot }).then(function (res) {
      save({ code: res.code, id: res.id, token: res.token, name: name });
      history.replaceState(null, '', '?room=' + res.code);
      connect(res.code);
      render(res.state);
    }).catch(function (e) { el('lobbyErr').textContent = e.message; });
  }

  function joinRoom() {
    var name = el('nameInput').value.trim() || 'Guest';
    var code = el('codeInput').value.trim().toUpperCase();
    if (code.length !== 4) { el('lobbyErr').textContent = 'A room code is four letters.'; return; }
    api('/api/c/join', { code: code, name: name }).then(function (res) {
      save({ code: res.code, id: res.id, token: res.token, name: name });
      history.replaceState(null, '', '?room=' + res.code);
      connect(res.code);
      render(res.state);
    }).catch(function (e) { el('lobbyErr').textContent = e.message; });
  }

  /* ---------- boot ---------- */
  buildBoard();
  paint(null);
  el('chint').textContent = lang === 'te' ? 'గది సృష్టించండి లేదా చేరండి.' : 'Create or join a room to begin.';

  var sel = el('langSel');
  if (sel && window.I18N) {
    I18N.LANGS.forEach(function (l) {
      var o = document.createElement('option');
      o.value = l.code; o.textContent = l.label;
      sel.appendChild(o);
    });
    var saved = null;
    try { saved = localStorage.getItem('vkp.lang'); } catch (e) {}
    lang = (saved === 'te') ? 'te' : 'en';
    sel.value = (saved && I18N.STR[saved]) ? saved : 'en';
    sel.addEventListener('change', function () {
      try { localStorage.setItem('vkp.lang', sel.value); } catch (e) {}
      lang = sel.value === 'te' ? 'te' : 'en';
      if (room) render(room);
    });
  }

  el('createBtn').addEventListener('click', createRoom);
  el('joinBtn').addEventListener('click', joinRoom);
  el('aboutBtn').addEventListener('click', function () { el('about').hidden = false; });
  el('closeAbout').addEventListener('click', function () { el('about').hidden = true; });
  el('startBtn').addEventListener('click', function () {
    api('/api/c/start', { code: me.code, token: me.token }).then(render)
      .catch(function (e) { el('chint').textContent = e.message; });
  });
  el('againBtn').addEventListener('click', function () {
    api('/api/c/restart', { code: me.code, token: me.token }).then(render)
      .catch(function (e) { el('chint').textContent = e.message; });
  });
  el('undoBtn').addEventListener('click', function () {
    api('/api/c/undo', { code: me.code, token: me.token }).then(function (res) {
      selected = -1; legal = []; pending = null;
      el('promoBar').hidden = true;
      render(res);
    }).catch(function (e) { el('chint').textContent = e.message; });
  });
  el('offerBtn').addEventListener('click', function () {
    api('/api/c/offer', { code: me.code, token: me.token }).then(render)
      .catch(function (e) { el('chint').textContent = e.message; });
  });
  el('acceptBtn').addEventListener('click', function () {
    api('/api/c/accept', { code: me.code, token: me.token }).then(render)
      .catch(function (e) { el('chint').textContent = e.message; });
  });
  el('declineBtn').addEventListener('click', function () {
    api('/api/c/decline', { code: me.code, token: me.token }).then(render)
      .catch(function (e) { el('chint').textContent = e.message; });
  });
  el('shareBtn').addEventListener('click', function () {
    var link = location.origin + '/chaturanga/?room=' + (me ? me.code : '');
    if (navigator.clipboard) navigator.clipboard.writeText(link).then(function () {
      el('shareBtn').textContent = 'Copied';
      setTimeout(function () { el('shareBtn').textContent = 'Copy link'; }, 1500);
    }, function () { prompt('Share this link', link); });
    else prompt('Share this link', link);
  });
  Array.prototype.forEach.call(document.querySelectorAll('#promoBar button'), function (b) {
    b.addEventListener('click', function () {
      if (!pending) return;
      sendMove(pending.from, pending.to, b.getAttribute('data-p'));
    });
  });

  var params = new URLSearchParams(location.search);
  var roomParam = (params.get('room') || '').toUpperCase();
  if (roomParam) {
    el('codeInput').value = roomParam;
    el('joinBtn').textContent = 'Join room ' + roomParam;
    el('createBlock').hidden = true;
    var or = el('orCreate');
    or.style.cursor = 'pointer';
    or.addEventListener('click', function () {
      el('createBlock').hidden = false;
      or.hidden = true;
      el('joinBtn').textContent = 'Join';
    });
  }

  var session = null;
  try { session = JSON.parse(localStorage.getItem('hsk.chess') || 'null'); } catch (e) {}

  if (session && session.code && (!roomParam || roomParam === session.code)) {
    fetch('/api/c/state?code=' + encodeURIComponent(session.code)).then(function (r) {
      if (!r.ok) throw new Error(r.status === 404 ? 'gone' : 'unavailable');
      return r.json();
    }).then(function (state) {
      if (!state.players.some(function (p) { return p.id === session.id; })) throw new Error('gone');
      me = session;
      el('lobby').hidden = true;
      history.replaceState(null, '', '?room=' + session.code);
      connect(session.code);
      render(state);
    }).catch(function (err) {
      if (err.message === 'gone') {
        try { localStorage.removeItem('hsk.chess'); } catch (e) {}
      } else {
        el('lobbyErr').textContent = 'Reconnect and refresh to resume your room.';
      }
      el('lobby').hidden = false;
    });
  } else {
    el('lobby').hidden = false;
  }

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').catch(function () {});
    });
  }
})();
