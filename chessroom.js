'use strict';
/* Chaturanga rooms — kept in their own module so the Vaikunthapali server is untouched.
   Mounted by server.js on any path starting with /api/c/ . */
const crypto = require('crypto');
const CHESS = require('./public/chess.js');
const BOT = require('./public/chessbot.js');
const BOT_ID = 'computer';
const BOT_DEPTH = 3;

function maybeBotMove(room) {
  const g = room.game;
  if (!room.bot || !g || !g.started) return;
  if (g.status === 'mate' || g.status === 'stalemate' || g.status === 'draw') return;
  if (g.turn !== 'b') return;                     // the computer always plays black
  if (room.botThinking) return;
  room.botThinking = true;
  setTimeout(() => {
    try {
      const g2 = room.game;
      if (!g2 || g2.turn !== 'b' || g2.status === 'mate' || g2.status === 'stalemate' || g2.status === 'draw') {
        room.botThinking = false;
        return;
      }
      const mv = BOT.bestMove(g2, { depth: BOT_DEPTH });
      if (mv) {
        const out = CHESS.play(g2, mv.from, mv.to, mv.promo);
        if (out.ok) {
          room.stack = room.stack || [];
          room.stack.push(JSON.parse(JSON.stringify(g2)));   // so a take-back can undo it
          if (room.stack.length > 400) room.stack.shift();
          out.state.started = true;
          room.game = out.state;
          room.lastActive = Date.now();
        }
      }
    } catch (e) {
      /* a broken search must never take the room down */
    }
    room.botThinking = false;
    broadcast(room);
  }, 420);
}

const COLOURS = ['#f6edd8', '#2b2a6b'];   // white pieces, black pieces (names in the UI)
const MAX = 2;
const rooms = new Map();

/* the computer answers a draw offer: it takes one when it is losing badly */
function maybeBotDraw(room) {
  if (!room.bot || !room.offer) return;
  setTimeout(() => {
    try {
      const g = room.game;
      if (!room.offer || !g || CHESS.isOver(g)) return;
      const score = BOT.evaluate(g, 'b');          // from the computer's side
      if (score <= -250) {
        const done = CHESS.agreeDraw(g, room.offer.by);
        done.started = true;
        room.game = done;
        room.offer = null;
      } else {
        room.offer = null;                         // declined, silently
      }
      room.lastActive = Date.now();
    } catch (e) { /* never take the room down */ }
    broadcast(room);
  }, 700);
}

function json(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', c => { data += c; if (data.length > 1e5) reject(new Error('too large')); });
    req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}

function cleanName(n) {
  return String(n || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 18) || 'Guest';
}

function code4() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 4; i++) out += A[crypto.randomInt(0, A.length)];
  return rooms.has(out) ? code4() : out;
}

function sanitise(room) {
  return {
    code: room.code,
    kind: 'chess',
    host: room.host,
    maxPlayers: MAX,
    variant: room.variant,
    bot: !!room.bot,
    offer: room.offer || null,
    players: room.players.map(p => ({ id: p.id, name: p.name, side: p.side })),
    game: room.game
  };
}

function broadcast(room) {
  const payload = 'data: ' + JSON.stringify(sanitise(room)) + '\n\n';
  for (const res of room.listeners) {
    try { res.write(payload); } catch (e) { room.listeners.delete(res); }
  }
}

function findPlayer(room, token) {
  return room.players.find(p => p.token === token);
}

module.exports = async function handleChess(req, res, p, url) {
  try {
    if (p === '/api/c/create' && req.method === 'POST') {
      const body = await readBody(req);
      const room = {
        code: code4(),
        players: [], game: null, host: null, listeners: new Set(),
        variant: body.variant === 'ancient' ? 'ancient' : 'modern',
        created: Date.now(), lastActive: Date.now()
      };
      const player = {
        id: crypto.randomUUID(), name: cleanName(body.name), token: crypto.randomBytes(16).toString('hex'),
        side: 'w'
      };
      room.players.push(player);
      room.host = player.id;
      if (body.vsBot) {
        room.bot = true;
        room.players.push({ id: BOT_ID, name: 'Computer',
                            token: crypto.randomBytes(16).toString('hex'), side: 'b' });
      }
      rooms.set(room.code, room);
      room.stack = [];
      return json(res, 200, { code: room.code, id: player.id, token: player.token, state: sanitise(room) });
    }

    if (p === '/api/c/join' && req.method === 'POST') {
      const body = await readBody(req);
      const room = rooms.get(String(body.code || '').toUpperCase().trim());
      if (!room) return json(res, 404, { error: 'No room with that code.' });
      if (room.bot) return json(res, 409, { error: 'That room is against the computer.' });
      if (room.players.length >= MAX) return json(res, 409, { error: 'That room is full.' });
      if (room.game && room.game.started) return json(res, 409, { error: 'That game has already started.' });
      const player = {
        id: crypto.randomUUID(), name: cleanName(body.name), token: crypto.randomBytes(16).toString('hex'),
        side: 'b'
      };
      room.players.push(player);
      room.lastActive = Date.now();
      broadcast(room);
      return json(res, 200, { code: room.code, id: player.id, token: player.token, state: sanitise(room) });
    }

    if (p === '/api/c/state' && req.method === 'GET') {
      const room = rooms.get(String(url.searchParams.get('code') || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'Room not found.' });
      return json(res, 200, sanitise(room));
    }

    if (p === '/api/c/events' && req.method === 'GET') {
      const room = rooms.get(String(url.searchParams.get('code') || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'Room not found.' });
      res.writeHead(200, {
        'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store',
        Connection: 'keep-alive', 'X-Accel-Buffering': 'no'
      });
      res.write('retry: 2000\n\n');
      res.write('data: ' + JSON.stringify(sanitise(room)) + '\n\n');
      room.listeners.add(res);
      const beat = setInterval(() => { try { res.write(': beat\n\n'); } catch (e) {} }, 25000);
      req.on('close', () => { clearInterval(beat); room.listeners.delete(res); });
      return;
    }

    if (p === '/api/c/start' && req.method === 'POST') {
      const body = await readBody(req);
      const room = rooms.get(String(body.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'Room not found.' });
      const me = findPlayer(room, body.token);
      if (!me) return json(res, 403, { error: 'You are not in this room.' });
      if (me.id !== room.host) return json(res, 403, { error: 'Only the host can start.' });
      if (room.players.length < 2) return json(res, 409, { error: 'Two players are needed.' });
      room.game = CHESS.newGame(room.variant);
      room.game.started = true;
      room.stack = [];
      room.lastActive = Date.now();
      broadcast(room);
      maybeBotMove(room);
      return json(res, 200, sanitise(room));
    }

    if (p === '/api/c/move' && req.method === 'POST') {
      const body = await readBody(req);
      const room = rooms.get(String(body.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'Room not found.' });
      const me = findPlayer(room, body.token);
      if (!me) return json(res, 403, { error: 'You are not in this room.' });
      const g = room.game;
      if (!g || !g.started) return json(res, 409, { error: 'The game has not started.' });
      if (g.status === 'mate' || g.status === 'stalemate') return json(res, 409, { error: 'The game is over.' });
      if (g.turn !== me.side) return json(res, 409, { error: 'Not your turn.' });

      const from = Number(body.from), to = Number(body.to);
      if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || from > 63 || to < 0 || to > 63) {
        return json(res, 400, { error: 'Bad square.' });
      }
      const out = CHESS.play(g, from, to, body.promo);
      if (!out.ok) return json(res, 409, { error: out.error });
      room.stack = room.stack || [];
      room.stack.push(JSON.parse(JSON.stringify(g)));      // for take-back
      if (room.stack.length > 400) room.stack.shift();
      out.state.started = true;              // play() returns a clone; keep the room flag
      room.game = out.state;
      room.lastActive = Date.now();
      room.offer = null;                     // a move withdraws any pending offer
      broadcast(room);
      maybeBotMove(room);
      return json(res, 200, sanitise(room));
    }

    /* ---- draw by agreement: offer, accept, decline ---- */
    if (p === '/api/c/offer' && req.method === 'POST') {
      const body = await readBody(req);
      const room = rooms.get(String(body.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'Room not found.' });
      const me = findPlayer(room, body.token);
      if (!me) return json(res, 403, { error: 'You are not in this room.' });
      const g = room.game;
      if (!g || !g.started || CHESS.isOver(g)) return json(res, 409, { error: 'The game is not running.' });
      room.offer = { by: me.id, side: me.side };
      room.lastActive = Date.now();
      broadcast(room);
      if (room.bot) maybeBotDraw(room);
      return json(res, 200, sanitise(room));
    }

    if (p === '/api/c/accept' && req.method === 'POST') {
      const body = await readBody(req);
      const room = rooms.get(String(body.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'Room not found.' });
      const me = findPlayer(room, body.token);
      if (!me) return json(res, 403, { error: 'You are not in this room.' });
      if (!room.offer) return json(res, 409, { error: 'Nobody has offered a draw.' });
      if (room.offer.by === me.id) return json(res, 409, { error: 'You offered it — wait for the other side.' });
      const g = room.game;
      if (!g || CHESS.isOver(g)) return json(res, 409, { error: 'The game is not running.' });
      const done = CHESS.agreeDraw(g, room.offer.by);
      done.started = true;
      room.game = done;
      room.offer = null;
      room.lastActive = Date.now();
      broadcast(room);
      return json(res, 200, sanitise(room));
    }

    if (p === '/api/c/decline' && req.method === 'POST') {
      const body = await readBody(req);
      const room = rooms.get(String(body.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'Room not found.' });
      const me = findPlayer(room, body.token);
      if (!me) return json(res, 403, { error: 'You are not in this room.' });
      if (!room.offer) return json(res, 409, { error: 'Nobody has offered a draw.' });
      if (room.offer.by === me.id) return json(res, 409, { error: 'You offered it — you cannot decline your own offer.' });
      room.offer = null;
      room.lastActive = Date.now();
      broadcast(room);
      return json(res, 200, sanitise(room));
    }

    /* ---- take-back ---- */
    if (p === '/api/c/undo' && req.method === 'POST') {
      const body = await readBody(req);
      const room = rooms.get(String(body.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'Room not found.' });
      const me = findPlayer(room, body.token);
      if (!me) return json(res, 403, { error: 'You are not in this room.' });
      const g = room.game;
      if (!g || !g.started) return json(res, 409, { error: 'The game has not started.' });
      if (CHESS.isOver(g)) return json(res, 409, { error: 'The game is over — start a new one.' });
      const stack = room.stack || [];
      if (!stack.length) return json(res, 409, { error: 'There is no move to take back.' });

      const moves = (g.history || []).filter(h => h.piece !== 'agreed');
      const lastColour = moves.length ? moves[moves.length - 1].piece[0] : null;

      if (room.bot) {
        // the computer answers at once, so take back its reply and your own move
        if (me.side !== 'w') return json(res, 403, { error: 'Only the human player can take back.' });
        if (g.turn !== 'w') return json(res, 409, { error: 'Wait for the computer to move first.' });
        if (stack.length < 2) return json(res, 409, { error: 'There is no move to take back.' });
        room.stack.pop();
        room.game = room.stack.pop();
      } else {
        if (me.side !== lastColour) return json(res, 403, { error: 'Only the player who moved can take it back.' });
        room.game = room.stack.pop();
      }
      room.game.started = true;
      room.offer = null;
      room.lastActive = Date.now();
      broadcast(room);
      return json(res, 200, sanitise(room));
    }

    if (p === '/api/c/restart' && req.method === 'POST') {
      const body = await readBody(req);
      const room = rooms.get(String(body.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'Room not found.' });
      const me = findPlayer(room, body.token);
      if (!me) return json(res, 403, { error: 'You are not in this room.' });
      if (me.id !== room.host) return json(res, 403, { error: 'Only the host can restart.' });
      room.game = CHESS.newGame(room.variant);
      room.game.started = room.players.length >= 2;
      room.stack = [];
      room.lastActive = Date.now();
      broadcast(room);
      maybeBotMove(room);
      return json(res, 200, sanitise(room));
    }

    return json(res, 404, { error: 'Unknown chess endpoint.' });
  } catch (err) {
    return json(res, 400, { error: err.message || 'Bad request' });
  }
};

module.exports.rooms = rooms;
