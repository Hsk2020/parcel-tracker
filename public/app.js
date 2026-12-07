/* Vaikunthapali client */
(function () {
  'use strict';
  var V = window.VKP;
  var SVGNS = 'http://www.w3.org/2000/svg';
  var TOP = 70, CELL = 100, COLS = 12, ROWS = 11, BAND = 64;

  var me = null, room = null, selected = null, lastSeen = -1, es = null;
  var board = null;

  var el = function (id) { return document.getElementById(id); };
  var svg = el('board');

  /* ---------- language ---------- */
  var I18N = window.I18N;
  var lang = 'te';
  var SPECIAL = {
    te: ['పాతాళం', 'స్వర్గధామం'], hi: ['पाताल', 'स्वर्गधाम'],
    ta: ['பாதாளம்', 'சொர்க்கதாமம்'], kn: ['ಪಾತಾಳ', 'ಸ್ವರ್ಗಧಾಮ'],
    ml: ['പാതാളം', 'സ്വർഗധാമം'], en: ['Patala', 'Svargadhama']
  };

  function s(key) {
    var t = I18N.STR[lang] || I18N.STR.en;
    return (t[key] !== undefined ? t[key] : I18N.STR.en[key]) || key;
  }
  function localName(n) {
    if (lang === 'en') return V.square(n).en;
    var arr = I18N.NAMES[lang];
    return arr && arr[n - 1] ? arr[n - 1] : V.square(n).te;
  }
  function nm(n) {
    if (n === 0) return SPECIAL[lang][0];
    if (n === V.SVARGHA) return SPECIAL[lang][1];
    return n + ' ' + localName(n);
  }
  function logText(entry) {
    var e = entry.e || { k: 'plain', text: entry.text || '' };
    if (e.k === 'plain') return e.text || '';
    var T = I18N.LOG[lang] || I18N.LOG.en;
    var tpl = T[e.k] !== undefined ? T[e.k] : I18N.LOG.en[e.k];
    if (!tpl) return '';
    var who = '';
    if (entry.by && room && room.game) {
      var p = room.game.players.filter(function (x) { return x.id === entry.by; })[0];
      who = p ? p.name : '';
    }
    return tpl.replace('{who}', who)
      .replace('{v}', e.v != null ? e.v : '')
      .replace('{n}', e.n != null ? nm(e.n) : '')
      .replace('{from}', e.from != null ? nm(e.from) : '')
      .replace('{to}', e.to != null ? nm(e.to) : '');
  }

  function applyI18n() {
    var nodes = document.querySelectorAll('[data-i18n]');
    var table = I18N.STR[lang] || I18N.STR.en;
    for (var i = 0; i < nodes.length; i++) {
      var k = nodes[i].getAttribute('data-i18n');
      nodes[i].textContent = table[k] !== undefined ? table[k] : (I18N.STR.en[k] || k);
    }
    var blocks = document.querySelectorAll('[data-lang-block]');
    for (var j = 0; j < blocks.length; j++) {
      blocks[j].hidden = blocks[j].getAttribute('data-lang-block') !== (lang === 'te' ? 'te' : 'en');
    }
    var sel = document.getElementById('langSel');
    if (sel) sel.value = lang;
    document.documentElement.setAttribute('lang', lang === 'en' ? 'en' : lang);
  }

  /* ---------- geometry ---------- */
  function cellXY(n) {
    var k = V.TOTAL - n;
    var row = Math.floor(k / COLS), i = k % COLS;
    var col = (row % 2 === 0) ? i : (COLS - 1 - i);
    return { x: col * CELL, y: TOP + row * CELL, col: col, row: row };
  }
  function centre(n) { var c = cellXY(n); return { x: c.x + CELL / 2, y: c.y + CELL / 2 }; }
  function tokenXY(n, slot) {
    if (n === 0) return { x: 300 + slot * 46, y: 1208 };
    if (n === V.SVARGHA) return { x: 600 + slot * 46, y: 32 };
    var c = centre(n);
    if (slot === 0) return c;
    var a = (slot * 90) * Math.PI / 180;
    return { x: c.x + Math.cos(a) * 20, y: c.y + Math.sin(a) * 20 };
  }

  /* ---------- kinds ---------- */
  var VICE = [3,4,5,6,7,8,9,21,22,26,27,31,34,43,44,48,49,53,55,61,62,69,73,75,81,82,84,92,93,94,95,98,99,106,121];
  var VIRTUE = [13,14,15,16,17,18,19,20,23,24,25,28,29,30,32,33,35,36,37,38,39,40,41,42,45,46,47,50,51,52,54,56,57,58,59,60,63,64,65,68,70,71,72,74,76,77,78,79,80,85,86,87,96,97,100];
  var LOKA = [83,88,89,90,91,101,102,104,105,107,108,109,110,111,112,113,114,115,116,117,118,119,120,122,123,124,125,126,127,128,129,130,131,132];
  var FILL = { virtue: '#dfeccf', vice: '#f0cdc1', loka: '#d9d7f2', ladder: '#f7e3a3', snake: '#eeb3a3', neutral: '#f7efdc', virat: '#2b2a6b' };
  var ART = window.BOARD_ART || {};
  var ART_ON = !!(ART.src && String(ART.src).trim());

  function fillOf(kind) {
    var hex = FILL[kind];
    if (!ART_ON) return hex;
    var alpha = ART.cellAlpha === undefined ? 0.55 : Number(ART.cellAlpha);
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + alpha + ')';
  }

  function kindOf(n) {
    if (n === V.VIRAT) return 'virat';
    if (Object.prototype.hasOwnProperty.call(V.LADDERS, n)) return 'ladder';
    if (Object.prototype.hasOwnProperty.call(V.SNAKES, n)) return 'snake';
    if (LOKA.indexOf(n) >= 0) return 'loka';
    if (VICE.indexOf(n) >= 0) return 'vice';
    if (VIRTUE.indexOf(n) >= 0) return 'virtue';
    return 'neutral';
  }

  /* ---------- cowrie shells ---------- */
  var shellFaces = null;
  function shellSVG(up) {
    var teeth = '';
    if (up) {
      for (var y = 12; y <= 44; y += 4) teeth += '<line x1="17" y1="' + y + '" x2="23" y2="' + y + '"/>';
      return '<svg viewBox="0 0 40 56" class="shell up" aria-hidden="true">' +
        '<ellipse cx="20" cy="28" rx="15.5" ry="23.5" fill="#e9d8c0" stroke="#8a5a30" stroke-width="1.5"/>' +
        '<path d="M20 8 Q26.5 28 20 48 Q13.5 28 20 8 Z" fill="#5b3418"/>' +
        '<g stroke="#e9d8c0" stroke-width="1.3">' + teeth + '</g></svg>';
    }
    return '<svg viewBox="0 0 40 56" class="shell down" aria-hidden="true">' +
      '<ellipse cx="20" cy="28" rx="15.5" ry="23.5" fill="#b8825a" stroke="#8a5a30" stroke-width="1.5"/>' +
      '<g fill="#8a5a30" opacity=".45"><circle cx="14" cy="20" r="2.4"/><circle cx="25" cy="25" r="2"/>' +
      '<circle cx="16" cy="33" r="1.8"/><circle cx="25" cy="38" r="2.2"/><circle cx="19" cy="43" r="1.5"/></g></svg>';
  }
  function renderShells(faces) {
    var box = el('shells');
    if (!box) return;
    box.innerHTML = faces.map(function (f) { return shellSVG(f === 1); }).join('');
  }

  /* ---------- board ---------- */
  function mk(tag, attrs, parent) {
    var e = document.createElementNS(SVGNS, tag);
    for (var k in attrs) if (attrs.hasOwnProperty(k)) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  function wrapTo(text, max, maxLines) {
    var words = String(text).split(' '), lines = [], cur = '';
    words.forEach(function (w) {
      if ((cur + ' ' + w).trim().length > max && cur) { lines.push(cur); cur = w; }
      else cur = (cur + ' ' + w).trim();
    });
    if (cur) lines.push(cur);
    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines);
      lines[maxLines - 1] = lines[maxLines - 1].slice(0, max - 1) + '…';
    }
    return lines;
  }

  function wrap(text, max) {
    var words = text.split(' '), lines = [], cur = '';
    words.forEach(function (w) {
      if ((cur + ' ' + w).trim().length > max && cur) { lines.push(cur); cur = w; }
      else cur = (cur + ' ' + w).trim();
    });
    if (cur) lines.push(cur);
    return lines.slice(0, 2);
  }

  // Keep the artwork and the names tied to the same square number in every language.
  function firstRowCell(cell, labels, xy, sq, fill) {
    mk('image', {
      x: xy.x + 18, y: xy.y + 2, width: 64, height: 61,
      href: '/vaikunthapali/art/square-' + sq.n + '.webp',
      'pointer-events': 'none', 'aria-hidden': 'true'
    }, cell);

    var band = mk('g', { class: 'row-caption' }, labels);
    mk('rect', { x: xy.x + 2, y: xy.y + 64, width: 96, height: 34, fill: fill }, band);
    function caption(text, y, size, weight) {
      var label = mk('text', {
        x: xy.x + 50, y: xy.y + y, 'text-anchor': 'middle',
        'font-size': size, 'font-weight': weight, fill: '#302518'
      }, band);
      label.textContent = text;
      if (label.getComputedTextLength() > 90) {
        label.setAttribute('textLength', 90);
        label.setAttribute('lengthAdjust', 'spacingAndGlyphs');
      }
    }
    caption(localName(sq.n), 78, 12, 700);
    caption(lang === 'en' ? sq.te : sq.en, 93, 10, 500);
  }

  function buildBoard() {
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    var defs = mk('defs', {}, svg);
    var grad = mk('linearGradient', { id: 'svarga', x1: '0', y1: '0', x2: '1', y2: '0' }, defs);
    mk('stop', { offset: '0', 'stop-color': '#3b3a86' }, grad);
    mk('stop', { offset: '1', 'stop-color': '#6b4f9e' }, grad);

    // your own board picture, sitting behind the squares
    if (ART_ON) {
      mk('image', {
        href: ART.src, x: 0, y: TOP, width: 1200, height: ROWS * CELL,
        preserveAspectRatio: 'xMidYMid slice',
        opacity: ART.opacity === undefined ? 0.55 : Number(ART.opacity)
      }, svg);
    }

    mk('rect', { x: 0, y: 0, width: 1200, height: BAND, fill: 'url(#svarga)' }, svg);
    var t1 = mk('text', { x: 20, y: 40, fill: '#f0c94b', 'font-size': 22, 'font-weight': 700 }, svg);
    t1.textContent = s('svargam');

    mk('rect', { x: 0, y: TOP + ROWS * CELL + 6, width: 1200, height: 64, fill: '#3b2a1f' }, svg);
    var t2 = mk('text', { x: 20, y: TOP + ROWS * CELL + 44, fill: '#e6c9a8', 'font-size': 20 }, svg);
    t2.textContent = s('patala');

    var cells = {};
    var rowLabels = mk('g', { 'pointer-events': 'none', 'aria-hidden': 'true' }, svg);
    V.SQUARES.forEach(function (sq) {
      var n = sq.n, c = cellXY(n), k = kindOf(n);
      var g = mk('g', { class: 'cell', 'data-n': n }, svg);
      var rect = mk('rect', { x: c.x + 1, y: c.y + 1, width: CELL - 2, height: CELL - 2, fill: fillOf(k) }, g);
      if (k === 'virat') { rect.setAttribute('stroke', '#c9a227'); rect.setAttribute('stroke-width', '4'); }
      var dark = (k === 'virat');
      var num = mk('text', { x: c.x + 7, y: c.y + 17, class: 'num', fill: dark ? '#f0c94b' : '#4a3a2a' }, g);
      num.textContent = n;

      var ink = dark ? '#fdf6e0' : '#241c15';
      if (n <= COLS && !ART_ON) {
        firstRowCell(g, rowLabels, c, sq, FILL[k]);
      } else if (lang === 'en') {
        var elines = wrapTo(V.square(n).en, 13, 3);
        var longest = Math.max.apply(null, elines.map(function (l) { return l.length; }));
        var efs = Math.min(11.5, Math.max(6.6, 84 / (0.62 * longest)));
        var ys = elines.length === 1 ? [50] : elines.length === 2 ? [42, 56] : [37, 49, 61];
        elines.forEach(function (line, i) {
          var t = mk('text', { x: c.x + CELL / 2, y: c.y + ys[i], class: 'te', 'text-anchor': 'middle',
            'font-size': efs.toFixed(1), fill: ink }, g);
          t.textContent = line;
        });
        var tl = V.square(n).te;
        var tsz = tl.length > 11 ? 7 : (tl.length > 8 ? 8 : 9);
        var tt = mk('text', { x: c.x + CELL / 2, y: c.y + 78, class: 'te', 'text-anchor': 'middle',
          'font-size': tsz, fill: dark ? '#d9d7f2' : '#8a6a1f', opacity: '0.9' }, g);
        tt.textContent = tl;
      } else {
        var primary = localName(n);
        var parts = primary.indexOf(' ') > 0
          ? [primary.slice(0, primary.indexOf(' ')), primary.slice(primary.indexOf(' ') + 1)]
          : [primary];
        var longest = Math.max.apply(null, parts.map(function (l) { return l.length; }));
        var size = longest > 11 ? 9.5 : longest > 8 ? 11 : 12.5;
        parts.forEach(function (line, i) {
          var y = parts.length === 1 ? c.y + 47 : (i === 0 ? c.y + 42 : c.y + 58);
          var t = mk('text', { x: c.x + CELL / 2, y: y, class: 'te', 'text-anchor': 'middle',
            'font-size': size, fill: ink }, g);
          t.textContent = line;
        });
        var gloss = V.square(n).en;
        var en = mk('text', { x: c.x + CELL / 2, y: c.y + 84, class: 'en', 'text-anchor': 'middle',
          fill: dark ? '#d9d7f2' : '#6b5b48' }, g);
        en.textContent = gloss.length > 17 ? gloss.slice(0, 16) + '…' : gloss;
      }

      g.addEventListener('click', function () { peek(n); });
      cells[n] = g;
    });

    var ladders = mk('g', { opacity: '0.95', 'pointer-events': 'none' }, svg);
    Object.keys(V.LADDERS).forEach(function (from) {
      var to = V.LADDERS[from];
      var a = centre(+from), b = centre(to);
      var dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
      var nx = -dy / len * 9, ny = dx / len * 9;
      mk('line', { x1: a.x + nx, y1: a.y + ny, x2: b.x + nx, y2: b.y + ny, stroke: '#8a6a1f', 'stroke-width': 4 }, ladders);
      mk('line', { x1: a.x - nx, y1: a.y - ny, x2: b.x - nx, y2: b.y - ny, stroke: '#8a6a1f', 'stroke-width': 4 }, ladders);
      var steps = Math.max(3, Math.round(len / 26));
      for (var st = 1; st < steps; st++) {
        var t = st / steps;
        var px = a.x + dx * t, py = a.y + dy * t;
        mk('line', { x1: px + nx, y1: py + ny, x2: px - nx, y2: py - ny, stroke: '#a5812c', 'stroke-width': 3 }, ladders);
      }
    });

    var snakes = mk('g', { opacity: '0.9', 'pointer-events': 'none' }, svg);
    Object.keys(V.SNAKES).forEach(function (from) {
      var to = V.SNAKES[from];
      var a = centre(+from);
      var bFull = to === 0 ? { x: 640, y: TOP + ROWS * CELL + 34 } : centre(to);
      // stop short of the destination cell, so the tail never sits on its number and name
      var fdx = bFull.x - a.x, fdy = bFull.y - a.y, flen = Math.hypot(fdx, fdy) || 1;
      var cut = Math.min(36, flen * 0.45);
      var b = { x: bFull.x - (fdx / flen) * cut, y: bFull.y - (fdy / flen) * cut };
      var dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
      var nx = -dy / len, ny = dx / len;
      var off = Math.min(60, len * 0.2);
      var c1 = { x: a.x + dx * 0.3 + nx * off, y: a.y + dy * 0.3 + ny * off };
      var c2 = { x: a.x + dx * 0.7 - nx * off * 0.8, y: a.y + dy * 0.7 - ny * off * 0.8 };
      var d = 'M' + a.x + ',' + a.y + ' C' + c1.x + ',' + c1.y + ' ' + c2.x + ',' + c2.y + ' ' + b.x + ',' + b.y;
      mk('path', { d: d, fill: 'none', stroke: '#5b1f0e', 'stroke-width': 11, 'stroke-linecap': 'round' }, snakes);
      mk('path', { d: d, fill: 'none', stroke: '#a9542b', 'stroke-width': 5, 'stroke-linecap': 'round' }, snakes);
      mk('circle', { cx: a.x, cy: a.y, r: 11, fill: '#5b1f0e' }, snakes);
      mk('circle', { cx: a.x - 3.5, cy: a.y - 3, r: 2.2, fill: '#f7e3a3' }, snakes);
      mk('circle', { cx: a.x + 3.5, cy: a.y - 3, r: 2.2, fill: '#f7e3a3' }, snakes);
    });

    svg.appendChild(rowLabels);
    mk('g', { id: 'tokens', 'pointer-events': 'none' }, svg);
    board = { cells: cells, tokens: el('tokens') };
    if (selected && cells[selected]) cells[selected].classList.add('sel');
    return board;
  }

  function peek(n) {
    if (selected && board.cells[selected]) board.cells[selected].classList.remove('sel');
    selected = n;
    if (board.cells[n]) board.cells[n].classList.add('sel');
    var sq = V.square(n);
    var bits = [nm(n)];
    if (V.LADDERS[n]) bits.push((lang === 'te' ? 'నిచ్చెన: ' : 'ladder to ') + nm(V.LADDERS[n]));
    if (Object.prototype.hasOwnProperty.call(V.SNAKES, n)) bits.push((lang === 'te' ? 'పాము: ' : 'snake to ') + nm(V.SNAKES[n]));
    if (n === V.VIRAT) bits.push(lang === 'te' ? 'ఇక్కడ సరిగ్గా నిలిస్తే ఆట పూర్తి' : 'land here exactly to finish');
    if (n === 121) bits.push(lang === 'te' ? 'చివరి పాము — అహంకారం' : 'the last snake — arrogance at the gate');
    var note = document.querySelector('.tapnote');
    if (note) note.textContent = bits.join(' · ');
  }

  /* ---------- render ---------- */
  function render(r) {
    room = r;
    var g = r.game;
    el('roomchip').hidden = false;
    el('roomcode').textContent = r.code;

    var pl = el('players');
    pl.innerHTML = '';
    r.players.forEach(function (p) {
      var gp = g ? g.players.filter(function (x) { return x.id === p.id; })[0] : null;
      var isTurn = g && g.started && !g.winner && g.players[g.turn].id === p.id;
      var row = document.createElement('div');
      row.className = 'prow' + (isTurn ? ' turn' : '');
      var dot = document.createElement('span');
      dot.className = 'pdot'; dot.style.background = p.colour;
      var name = document.createElement('span');
      name.className = 'pname'; name.textContent = p.name;
      row.appendChild(dot); row.appendChild(name);
      if (r.host === p.id) {
        var tag = document.createElement('span'); tag.className = 'ptag'; tag.textContent = s('host');
        row.appendChild(tag);
      }
      if (gp) {
        var w = document.createElement('span');
        w.className = 'pwhere';
        var where;
        if (g.winner === p.id) where = '<b>' + s('darshan') + '</b>' + s('complete');
        else if (gp.returning) where = '<b>' + gp.pos + '</b>' + s('returning');
        else if (gp.pos === 0) where = '<b>—</b>' + s('inPatala');
        else where = '<b>' + gp.pos + '</b>' + (lang === 'en' ? V.square(gp.pos).en : V.square(gp.pos).te);
        w.innerHTML = where;
        row.appendChild(w);
      }
      pl.appendChild(row);
    });

    if (g) drawTokens(g);

    var prevSeen = lastSeen;
    var fresh = [];
    var log = el('log');
    log.innerHTML = '';
    (g ? g.log.slice(-40) : []).forEach(function (entry) {
      var li = document.createElement('li');
      var text = logText(entry);
      li.innerHTML = text.replace(/^([^ ]+)/, '<em>$1</em>');
      if (entry.seq > prevSeen) { li.className = 'new'; fresh.push(entry); }
      log.appendChild(li);
    });
    if (g && g.log.length) {
      lastSeen = g.log[g.log.length - 1].seq;
      log.scrollTop = log.scrollHeight;
    }
    if (prevSeen >= 0 && fresh.length && window.SFX) {
      var kinds = {};
      fresh.forEach(function (en) { if (en.e && en.e.k) kinds[en.e.k] = true; });
      if (kinds.win) SFX.win();
      else if (kinds.snake) SFX.snake();
      else if (kinds.ladder) SFX.ladder();
      else if (kinds.noStep) SFX.thud();
      else if (kinds.throw) SFX.land();
    }

    var myTurn = !!(g && g.started && !g.winner && g.players[g.turn].id === me.id);
    var isShells = !g || g.throwType !== 'die';
    el('shells').style.display = isShells ? 'flex' : 'none';
    el('gavvu').style.display = isShells ? 'none' : 'grid';
    if (isShells) {
      var key = g && g.lastFaces ? g.lastFaces.join('') : '000000';
      if (key !== shellFaces) { shellFaces = key; renderShells(g && g.lastFaces ? g.lastFaces : [0,0,0,0,0,0]); }
    } else if (g && g.lastRoll) {
      el('gavvu').textContent = g.lastRoll;
    }

    var rollBtn = el('rollBtn');
    rollBtn.disabled = !myTurn;
    el('rolllbl').textContent = !g || !g.started ? s('notStarted')
      : (g.winner ? s('gameOver') : (myTurn ? s(isShells ? 'throwShells' : 'throwDie') : s('waiting')));

    var hint = el('turnhint');
    if (!g || !g.started) hint.textContent = r.players.length < 2 ? s('waitJoin') : s('everyoneIn');
    else if (g.winner) {
      var win = g.players.filter(function (x) { return x.id === g.winner; })[0];
      hint.textContent = win.name + s('hasDarshan');
    } else {
      hint.textContent = myTurn ? s('yourThrow') : s('waitFor') + g.players[g.turn].name;
    }

    var isHost = r.host === me.id;
    el('startBtn').hidden = !(isHost && (!g || !g.started) && r.players.length >= 2);
    el('againBtn').hidden = !(isHost && g && g.winner);
    el('lobby').hidden = true;
  }

  function drawTokens(g) {
    var layer = el('tokens');
    if (!layer) return;
    while (layer.firstChild) layer.removeChild(layer.firstChild);
    var counts = {};
    g.players.forEach(function (p) { counts[p.pos] = (counts[p.pos] || 0); });
    g.players.forEach(function (p) {
      var slot = counts[p.pos]++;
      var xy = tokenXY(p.pos, slot);
      var grp = mk('g', { class: 'tok', transform: 'translate(' + xy.x + ',' + xy.y + ')' }, layer);
      mk('circle', { r: 15, fill: p.colour }, grp);
      var t = mk('text', { 'text-anchor': 'middle', y: 4.5 }, grp);
      t.textContent = p.name.slice(0, 1).toUpperCase();
    });
  }

  /* ---------- api ---------- */
  function api(path, body) {
    return fetch(path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {})
    }).then(function (r) {
      return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'Request failed'); return j; });
    }).catch(function (err) {
      if (err instanceof TypeError || !navigator.onLine) throw new Error(s('offline'));
      throw err;
    });
  }

  function saveSession(sess) {
    me = sess;
    try { localStorage.setItem('vkp.session', JSON.stringify(sess)); } catch (e) {}
  }

  function connect(code) {
    if (es) es.close();
    es = new EventSource('/api/events?code=' + encodeURIComponent(code));
    es.onmessage = function (ev) {
      try { render(JSON.parse(ev.data)); } catch (e) { console.error(e); }
    };
  }

  function lobbyErr(msg) { el('lobbyErr').textContent = msg || ''; }

  /* arriving from a room link: put Join room CODE first, tuck Create away */
  function showInvite(code) {
    el('lobbyTitle').textContent = 'Join room ' + code;
    el('lobbySub').textContent = s('invited');
    el('codeInput').value = code;
    el('joinBtn').textContent = 'Join room ' + code;
    el('createBlock').hidden = true;
    var or = el('orCreate');
    or.innerHTML = '<span>' + (lang === 'te' ? 'లేదా మీ సొంత గది' : 'or start your own game') + '</span>';
    or.style.cursor = 'pointer';
    or.addEventListener('click', function () {
      el('createBlock').hidden = false;
      or.hidden = true;
      el('lobbyTitle').textContent = s('lobbyTitle');
      el('joinBtn').textContent = s('join');
    });
  }

  function createRoom() {
    var name = el('nameInput').value.trim() || 'Guest';
    lobbyErr('');
    var picked = document.querySelector('input[name="tt"]:checked');
    var throwType = picked ? picked.value : 'shells';
    var botBox = el('vsBot');
    var vsBot = !!(botBox && botBox.checked);
    api('/api/create', { name: name, throwType: throwType, vsBot: vsBot }).then(function (res) {
      saveSession({ code: res.code, id: res.id, token: res.token, name: name });
      history.replaceState(null, '', '?room=' + res.code);
      connect(res.code);
      render(res.state);
    }).catch(function (e) { lobbyErr(e.message); });
  }

  function joinRoom() {
    var name = el('nameInput').value.trim() || 'Guest';
    var code = el('codeInput').value.trim().toUpperCase();
    if (code.length !== 4) return lobbyErr(lang === 'te' ? 'గది కోడ్ నాలుగు అక్షరాలు.' : 'A room code is four letters.');
    lobbyErr('');
    api('/api/join', { code: code, name: name }).then(function (res) {
      saveSession({ code: res.code, id: res.id, token: res.token, name: name });
      history.replaceState(null, '', '?room=' + res.code);
      connect(res.code);
      render(res.state);
    }).catch(function (e) { lobbyErr(e.message); });
  }

  function roll() {
    if (!me) return;
    var shells = el('shells'), gavvu = el('gavvu');
    try {
      if (window.SFX) {
        SFX.unlock();
        if (room && room.game && room.game.throwType === 'die') SFX.dice(); else SFX.shake();
      }
    } catch (e) {}
    el('rollBtn').disabled = true;
    shells.classList.remove('shake'); void shells.offsetWidth; shells.classList.add('shake');
    gavvu.classList.remove('spin'); void gavvu.offsetWidth; gavvu.classList.add('spin');
    api('/api/roll', { code: me.code, token: me.token }).then(function (res) {
      if (res.faces) { shellFaces = res.faces.join(''); renderShells(res.faces); }
      else { gavvu.textContent = res.roll; }
      render(res);
    }).catch(function (e) {
      el('turnhint').textContent = e.message;
      gavvu.textContent = '–';
    });
  }

  /* ---------- language switch ---------- */
  function setLang(next, remember) {
    lang = I18N.STR[next] ? next : 'te';
    if (remember) { try { localStorage.setItem('vkp.lang', lang); } catch (e) {} }
    applyI18n();
    buildBoard();
    if (room) render(room);
  }

  /* ---------- installable app ---------- */
  var deferredPrompt = null;
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/sw.js').catch(function () { /* http or old browser */ });
    });
  }
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    var b = el('installBtn');
    if (b) b.hidden = false;
  });
  window.addEventListener('appinstalled', function () {
    var b = el('installBtn');
    if (b) b.hidden = true;
    deferredPrompt = null;
  });
  var installBtn = el('installBtn');
  if (installBtn) {
    installBtn.addEventListener('click', function () {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(function () {
        deferredPrompt = null;
        installBtn.hidden = true;
      });
    });
  }

  /* ---------- boot ---------- */
  var params = new URLSearchParams(location.search);
  var savedLang = null;
  try { savedLang = localStorage.getItem('vkp.lang'); } catch (e) {}
  lang = I18N.STR[params.get('lang')] ? params.get('lang') : (I18N.STR[savedLang] ? savedLang : 'en');

  buildBoard();
  applyI18n();
  el('turnhint').textContent = s('begin');
  el('rolllbl').textContent = s('notStarted');

  el('createBtn').addEventListener('click', createRoom);
  el('joinBtn').addEventListener('click', joinRoom);
  el('rollBtn').addEventListener('click', roll);
  el('aboutBtn').addEventListener('click', function () { el('about').hidden = false; });
  el('closeAbout').addEventListener('click', function () { el('about').hidden = true; });
  el('shareBtn').addEventListener('click', function () {
    var link = location.origin + location.pathname + '?room=' + (me ? me.code : '');
    var done = function () {
      el('shareBtn').textContent = s('copied');
      setTimeout(function () { el('shareBtn').textContent = s('copyLink'); }, 1600);
    };
    if (navigator.clipboard) navigator.clipboard.writeText(link).then(done, function () { prompt('Share this link', link); });
    else prompt('Share this link', link);
  });
  el('startBtn').addEventListener('click', function () {
    api('/api/start', { code: me.code, token: me.token }).then(render).catch(function (e) { el('turnhint').textContent = e.message; });
  });
  el('againBtn').addEventListener('click', function () {
    api('/api/restart', { code: me.code, token: me.token }).then(render).catch(function (e) { el('turnhint').textContent = e.message; });
  });
  var soundBtn = el('soundBtn');
  if (soundBtn && window.SFX) {
    function paintSound() {
      var off = SFX.isMuted();
      soundBtn.setAttribute('aria-pressed', off ? 'false' : 'true');
      soundBtn.setAttribute('title', off ? (I18N.STR[lang] || I18N.STR.en).soundOff || 'Sound off'
                                          : (I18N.STR[lang] || I18N.STR.en).soundOn || 'Sound on');
    }
    soundBtn.addEventListener('click', function () {
      SFX.unlock();
      SFX.toggle();
      paintSound();
      if (!SFX.isMuted()) SFX.land();
    });
    paintSound();
  }

  var langSel = el('langSel');
  if (langSel) {
    I18N.LANGS.forEach(function (l) {
      var o = document.createElement('option');
      o.value = l.code; o.textContent = l.label;
      langSel.appendChild(o);
    });
    langSel.value = lang;
    langSel.addEventListener('change', function () { setLang(langSel.value, true); });
  }

  var roomParam = (params.get('room') || '').toUpperCase();
  var saved = null;
  try { saved = JSON.parse(localStorage.getItem('vkp.session') || 'null'); } catch (e) {}

  if (roomParam) el('codeInput').value = roomParam;

  if (saved && saved.code && saved.token && (!roomParam || roomParam === saved.code)) {
    fetch('/api/state?code=' + encodeURIComponent(saved.code)).then(function (r) {
      if (!r.ok) throw new Error(r.status === 404 ? 'gone' : 'unavailable');
      return r.json();
    }).then(function (state) {
      var still = state.players.some(function (p) { return p.id === saved.id; });
      if (!still) throw new Error('gone');
      me = saved;
      el('lobby').hidden = true;
      history.replaceState(null, '', '?room=' + saved.code);
      connect(saved.code);
      render(state);
    }).catch(function (err) {
      if (err.message === 'gone') {
        try { localStorage.removeItem('vkp.session'); } catch (e) {}
      } else {
        el('lobbyErr').textContent = 'Reconnect and refresh to resume your room.';
      }
      el('lobby').hidden = false;
    });
  } else {
    el('lobby').hidden = false;
    if (roomParam) showInvite(roomParam);
  }
})();
