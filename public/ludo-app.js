/* Ludo client: a 15x15 board drawn from the engine's own geometry. */
(function () {
  'use strict';
  var L = window.LUDO;
  var el = function (id) { return document.getElementById(id); };

  var me = null, room = null, es = null, legalTokens = [];
  var lang = 'en';

  var STR = {
    en: {
      yourTurn: 'Your turn.', choose: 'Choose a token.', throwIt: 'Throw', wait: 'Waiting for ',
      notStarted: 'Not started', won: ' wins.', over: 'Game over.', host: 'host', you: 'you',
      throwFirst: 'Throw the dice.', noMove: 'No token can move — the turn passes.',
      two: '2 players', four: '4 players', start: 'Start the game', again: 'Play again'
    },
    te: {
      yourTurn: 'మీ వంతు.', choose: 'టోకెన్ ఎంచుకోండి.', throwIt: 'వేయి', wait: 'వేచి ఉంది: ',
      notStarted: 'ఇంకా మొదలవలేదు', won: ' గెలిచారు.', over: 'ఆట ముగిసింది.', host: 'యజమాని', you: 'మీరు',
      throwFirst: 'పాచిక వేయండి.', noMove: 'ఏ టోకెన్ కదలదు — వంతు మారింది.',
      two: '2 మంది', four: '4 మంది', start: 'ఆట ప్రారంభించు', again: 'మళ్ళీ ఆడు'
    }
  };
  function t(k) { return (STR[lang] && STR[lang][k]) || STR.en[k]; }

  var COLOUR_HEX = { red: '#c2410c', green: '#1f6b3a', yellow: '#c9a227', blue: '#2b2a6b' };
  var COLOUR_SOFT = { red: '#f6d8c9', green: '#d6ead9', yellow: '#f6e9bf', blue: '#d5d4ef' };

  /* ---------- board ---------- */
  function buildBoard() {
    var box = el('lboard');
    box.innerHTML = '';
    var ringAt = {};                                   // "row,col" -> ring index
    L.PATH.forEach(function (c, i) { ringAt[c[0] + ',' + c[1]] = i; });

    var homeAt = {};
    Object.keys(L.HOME_CELLS).forEach(function (colour) {
      L.HOME_CELLS[colour].forEach(function (c) { homeAt[c[0] + ',' + c[1]] = colour; });
    });

    var yardAt = {};
    Object.keys(L.YARD).forEach(function (colour) {
      L.YARD[colour].forEach(function (c) { yardAt[c[0] + ',' + c[1]] = colour; });
    });

    for (var r = 0; r < 15; r++) {
      for (var c = 0; c < 15; c++) {
        var cell = document.createElement('div');
        cell.className = 'lcell';
        var key = r + ',' + c;
        var ringIdx = ringAt[key];

        if (r >= 6 && r <= 8 && c >= 6 && c <= 8) {
          cell.className += ' centre';
        } else if (ringIdx !== undefined) {
          cell.className += ' ring';
          var owner = null;
          Object.keys(L.START).forEach(function (col) { if (L.START[col] === ringIdx) owner = col; });
          if (owner) { cell.className += ' start ' + owner; }
          if (L.SAFE.indexOf(ringIdx) !== -1) cell.className += ' safe';
        } else if (homeAt[key]) {
          cell.className += ' home ' + homeAt[key];
        } else if (yardAt[key]) {
          cell.className += ' yard ' + yardAt[key];
        } else {
          cell.className += ' blank';
        }
        box.appendChild(cell);
      }
    }

    // the four yards as large tinted blocks
    var yards = [
      { colour: 'red', r: 0, c: 0 }, { colour: 'green', r: 0, c: 9 },
      { colour: 'yellow', r: 9, c: 9 }, { colour: 'blue', r: 9, c: 0 }
    ];
    yards.forEach(function (y) {
      var d = document.createElement('div');
      d.className = 'lblock ' + y.colour;
      d.style.left = (y.c / 15 * 100) + '%';
      d.style.top = (y.r / 15 * 100) + '%';
      d.style.width = (6 / 15 * 100) + '%';
      d.style.height = (6 / 15 * 100) + '%';
      el('lboard').appendChild(d);
    });

    var tokens = document.createElement('div');
    tokens.className = 'ltokens';
    tokens.id = 'ltokens';
    el('lboard').appendChild(tokens);
  }

  function cellPos(row, col) { return { x: (col + 0.5) / 15 * 100, y: (row + 0.5) / 15 * 100 }; }

  function tokenPos(colour, step, index) {
    if (step === 0) {
      var y = L.YARD[colour][index];
      return cellPos(y[0], y[1]);
    }
    if (step >= 1 && step <= 51) {
      var p = L.PATH[L.absSquare(colour, step)];
      return cellPos(p[0], p[1]);
    }
    if (step >= 52 && step <= 56) {
      var h = L.HOME_CELLS[colour][step - 52];
      return cellPos(h[0], h[1]);
    }
    var centre = { x: 50, y: 50 };
    centre.x += (index - 1.5) * 2.4;
    centre.y += (index % 2 ? 1.6 : -1.6);
    return centre;
  }

  function paint(game, r) {
    var layer = el('ltokens');
    if (!layer) return;
    layer.innerHTML = '';
    if (!game) return;
    var mine = myColour(r);

    game.seats.forEach(function (colour) {
      game.tokens[colour].forEach(function (step, i) {
        var pos = tokenPos(colour, step, i);
        var d = document.createElement('div');
        d.className = 'ltok' + (colour === mine ? ' mine' : '') +
          (legalTokens.indexOf(i) !== -1 && colour === mine ? ' can' : '');
        d.style.left = pos.x + '%';
        d.style.top = pos.y + '%';
        d.style.background = COLOUR_HEX[colour];
        d.title = colour + ' token ' + (i + 1);
        if (colour === mine && legalTokens.indexOf(i) !== -1) {
          d.addEventListener('click', function () { move(i); });
        }
        layer.appendChild(d);
      });
    });
  }

  function myColour(r) {
    if (!r || !me) return null;
    var p = r.players.filter(function (x) { return x.id === me.id; })[0];
    return p ? p.colour : null;
  }

  /* ---------- render ---------- */
  function render(r) {
    room = r;
    var g = r.game;
    el('roomchip').hidden = false;
    el('roomcode').textContent = r.code;
    el('seatTag').textContent = r.seats === 2 ? t('two') : t('four');

    var pl = el('lplayers');
    pl.innerHTML = '';
    r.players.forEach(function (p) {
      var row = document.createElement('div');
      row.className = 'prow' + (g && g.status !== 'over' && g.seats[g.turn] === p.colour ? ' turn' : '');
      var dot = document.createElement('span');
      dot.className = 'pdot';
      dot.style.background = COLOUR_HEX[p.colour];
      var nm = document.createElement('span');
      nm.className = 'pname';
      nm.textContent = p.name + (me && p.id === me.id ? ' (' + t('you') + ')' : '');
      row.appendChild(dot); row.appendChild(nm);
      if (r.host === p.id) {
        var tag = document.createElement('span'); tag.className = 'ptag'; tag.textContent = t('host');
        row.appendChild(tag);
      }
      var home = document.createElement('span');
      home.className = 'pwhere';
      if (g && g.tokens[p.colour]) {
        var done = g.tokens[p.colour].filter(function (s) { return s === L.HOME; }).length;
        home.innerHTML = '<b>' + done + ' / 4</b>home';
      }
      row.appendChild(home);
      pl.appendChild(row);
    });

    var mine = myColour(r);
    var myTurn = g && g.status !== 'over' && g.seats[g.turn] === mine;

    legalTokens = [];
    if (myTurn && g.dice) {
      L.moves(g).forEach(function (m) { if (legalTokens.indexOf(m.token) === -1) legalTokens.push(m.token); });
    }
    paint(g, r);

    var dice = el('diceBtn');
    dice.disabled = !myTurn || (!!g.dice && legalTokens.length > 0);
    el('pip').textContent = g && g.dice ? g.dice : '–';
    el('dlbl').textContent = myTurn
      ? (g.dice ? t('choose') : t('throwIt'))
      : (g && g.dice ? 'thrown' : t('throwIt'));

    el('lhint').textContent = g && g.status !== 'over'
      ? 'Throw the dice, then tap one of your tokens.'
      : 'Create or join a room to begin.';
    var st = el('lstatus'), sub = el('lsub');
    if (!g) {
      st.textContent = t('notStarted');
      sub.textContent = r.players.length < r.seats ? 'Waiting for players.' : 'Everyone in? The host can start.';
    } else if (g.status === 'over') {
      var w = r.players.filter(function (p) { return p.colour === g.winner; })[0];
      st.textContent = t('over');
      sub.textContent = (w ? w.name : '') + t('won');
    } else if (myTurn) {
      st.textContent = g.dice ? t('choose') : t('yourTurn');
      sub.textContent = g.dice ? '' : t('throwFirst');
    } else {
      var who = r.players.filter(function (p) { return p.colour === g.seats[g.turn]; })[0];
      st.textContent = t('wait') + (who ? who.name : '');
      sub.textContent = '';
    }

    var log = el('llog');
    log.innerHTML = '';
    if (g) {
      (g.log || []).slice(-30).forEach(function (h) {
        var li = document.createElement('li');
        li.textContent = h.colour + ' ' + h.dice + (h.captured ? ' ×' + h.captured : '') +
          ' · ' + (h.from === 0 ? 'out' : h.from) + '→' + h.to;
        log.appendChild(li);
      });
      log.scrollTop = log.scrollHeight;
    }

    var isHost = me && r.host === me.id;
    el('startBtn').hidden = !(isHost && !r.started && r.players.length >= 2);
    el('againBtn').hidden = !(isHost && g && g.status === 'over');
    el('lobby').hidden = true;
  }

  /* ---------- api ---------- */
  function api(path, body) {
    return fetch(path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {})
    }).then(function (r) {
      return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'Request failed'); return j; });
    });
  }

  function connect(code) {
    if (es) es.close();
    es = new EventSource('/api/l/events?code=' + encodeURIComponent(code));
    es.onmessage = function (ev) {
      try { render(JSON.parse(ev.data)); } catch (e) { console.error(e); }
    };
  }

  function save(s) { me = s; try { localStorage.setItem('hsk.ludo', JSON.stringify(s)); } catch (e) {} }

  function throwDice() {
    if (!me) return;
    el('diceBtn').disabled = true;
    api('/api/l/roll', { code: me.code, token: me.token }).then(render)
      .catch(function (e) { el('lhint').textContent = e.message; });
  }

  function move(piece) {
    api('/api/l/move', { code: me.code, token: me.token, piece: piece })
      .then(render)
      .catch(function (e) { el('lhint').textContent = e.message; });
  }

  function createRoom() {
    var name = el('nameInput').value.trim() || 'Guest';
    var seats = document.querySelector('input[name="seats"]:checked').value;
    var bot = el('vsBot').checked;
    api('/api/l/create', { name: name, seats: Number(seats), vsBot: bot }).then(function (res) {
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
    api('/api/l/join', { code: code, name: name }).then(function (res) {
      save({ code: res.code, id: res.id, token: res.token, name: name });
      history.replaceState(null, '', '?room=' + res.code);
      connect(res.code);
      render(res.state);
    }).catch(function (e) { el('lobbyErr').textContent = e.message; });
  }

  /* ---------- boot ---------- */
  buildBoard();
  paint(null, null);

  var sel = el('langSel');
  if (sel && window.I18N) {
    I18N.LANGS.forEach(function (l) {
      var o = document.createElement('option');
      o.value = l.code; o.textContent = l.label;
      sel.appendChild(o);
    });
    var savedLang = null;
    try { savedLang = localStorage.getItem('vkp.lang'); } catch (e) {}
    lang = (savedLang === 'te') ? 'te' : 'en';
    sel.value = (savedLang && I18N.STR[savedLang]) ? savedLang : 'en';
    sel.addEventListener('change', function () {
      try { localStorage.setItem('vkp.lang', sel.value); } catch (e) {}
      lang = sel.value === 'te' ? 'te' : 'en';
      if (room) render(room);
    });
  }

  el('createBtn').addEventListener('click', createRoom);
  el('joinBtn').addEventListener('click', joinRoom);
  el('diceBtn').addEventListener('click', throwDice);
  el('aboutBtn').addEventListener('click', function () { el('about').hidden = false; });
  el('closeAbout').addEventListener('click', function () { el('about').hidden = true; });
  el('startBtn').addEventListener('click', function () {
    api('/api/l/start', { code: me.code, token: me.token }).then(render)
      .catch(function (e) { el('lhint').textContent = e.message; });
  });
  el('againBtn').addEventListener('click', function () {
    api('/api/l/restart', { code: me.code, token: me.token }).then(render)
      .catch(function (e) { el('lhint').textContent = e.message; });
  });
  el('shareBtn').addEventListener('click', function () {
    var link = location.origin + '/ludo/?room=' + (me ? me.code : '');
    if (navigator.clipboard) navigator.clipboard.writeText(link).then(function () {
      el('shareBtn').textContent = 'Copied';
      setTimeout(function () { el('shareBtn').textContent = 'Copy link'; }, 1500);
    }, function () { prompt('Share this link', link); });
    else prompt('Share this link', link);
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
  try { session = JSON.parse(localStorage.getItem('hsk.ludo') || 'null'); } catch (e) {}

  if (session && session.code && (!roomParam || roomParam === session.code)) {
    fetch('/api/l/state?code=' + encodeURIComponent(session.code)).then(function (r) {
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
        try { localStorage.removeItem('hsk.ludo'); } catch (e) {}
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
