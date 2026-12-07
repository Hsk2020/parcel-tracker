'use strict';
/* Ludo rooms — same shape as the chess rooms, mounted by server.js on /api/l/ . */
const crypto = require('crypto');
const LUDO = require('./public/ludo.js');

const MAX = 4;
const rooms = new Map();
const BOT_ID = 'computer';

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
    code: room.code, kind: 'ludo', host: room.host, maxPlayers: MAX,
    seats: room.seats, bot: !!room.bot, started: !!room.started,
    players: room.players.map(p => ({ id: p.id, name: p.name, colour: p.colour })),
    game: room.game, lastDice: room.lastDice || null
  };
}
function broadcast(room) {
  const payload = 'data: ' + JSON.stringify(sanitise(room)) + '\n\n';
  for (const res of room.listeners) {
    try { res.write(payload); } catch (e) { room.listeners.delete(res); }
  }
}
function findPlayer(room, token) { return room.players.find(p => p.token === token); }

/* the computer: take a token if it can, else bring one out, else run the furthest home */
function botPick(room) {
  const g = room.game;
  const ms = LUDO.moves(g);
  if (!ms.length) return null;
  const score = m => (m.capture.length * 100) + (m.to === LUDO.HOME ? 60 : 0) +
                    (m.from === 0 ? 40 : 0) + m.to * 0.1;
  ms.sort((a, b) => score(b) - score(a));
  return ms[0].token;
}

function maybeBot(room) {
  if (!room.bot || !room.started || !room.game || room.game.status === 'over') return;
  const g = room.game;
  const seat = g.seats[g.turn];
  const botColour = room.players.find(p => p.id === BOT_ID) ? room.botColour : null;
  if (seat !== botColour) return;
  if (room.botBusy) return;
  room.botBusy = true;

  setTimeout(() => {
    try {
      if (room.game !== g || g.status === 'over' || g.seats[g.turn] !== botColour) { room.botBusy = false; return; }
      if (!g.dice) {
        LUDO.roll(g, crypto.randomInt(1, 7));
        room.lastDice = g.dice;
        broadcast(room);
        setTimeout(() => {
          try {
            if (room.game !== g || g.seats[g.turn] !== botColour) { room.botBusy = false; return; }
            const pick = botPick(room);
            if (pick === null) LUDO.pass(g); else LUDO.play(g, pick);
            room.lastDice = null;
          } catch (e) {}
          room.botBusy = false;
          broadcast(room);
          maybeBot(room);
        }, 600);
        return;
      }
    } catch (e) { /* never take the room down */ }
    room.botBusy = false;
    broadcast(room);
    maybeBot(room);
  }, 700);
}

module.exports = async function handleLudo(req, res, p, url) {
  try {
    if (p === '/api/l/create' && req.method === 'POST') {
      const body = await readBody(req);
      const seatsWanted = Number(body.seats) === 2 ? 2 : 4;
      const room = {
        code: code4(), players: [], game: null, host: null, listeners: new Set(),
        seats: seatsWanted, started: false, lastDice: null,
        created: Date.now(), lastActive: Date.now()
      };
      const colours = seatsWanted === 2 ? ['red', 'yellow'] : ['red', 'green', 'yellow', 'blue'];
      room.colours = colours;

      const player = {
        id: crypto.randomUUID(), name: cleanName(body.name),
        token: crypto.randomBytes(16).toString('hex'), colour: colours[0]
      };
      room.players.push(player);
      room.host = player.id;

      if (body.vsBot) {
        room.bot = true;
        room.botColour = colours[1];
        room.players.push({
          id: BOT_ID, name: 'Computer', token: crypto.randomBytes(16).toString('hex'),
          colour: colours[1]
        });
      }
      rooms.set(room.code, room);
      return json(res, 200, { code: room.code, id: player.id, token: player.token, state: sanitise(room) });
    }

    if (p === '/api/l/join' && req.method === 'POST') {
      const body = await readBody(req);
      const room = rooms.get(String(body.code || '').toUpperCase().trim());
      if (!room) return json(res, 404, { error: 'No room with that code.' });
      if (room.bot) return json(res, 409, { error: 'That room is against the computer.' });
      if (room.started) return json(res, 409, { error: 'That game has already started.' });
      if (room.players.length >= room.seats) return json(res, 409, { error: 'That room is full.' });
      const taken = room.players.map(p => p.colour);
      const colour = room.colours.find(c => taken.indexOf(c) === -1);
      const player = {
        id: crypto.randomUUID(), name: cleanName(body.name),
        token: crypto.randomBytes(16).toString('hex'), colour: colour
      };
      room.players.push(player);
      room.lastActive = Date.now();
      broadcast(room);
      return json(res, 200, { code: room.code, id: player.id, token: player.token, state: sanitise(room) });
    }

    if (p === '/api/l/state' && req.method === 'GET') {
      const room = rooms.get(String(url.searchParams.get('code') || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'Room not found.' });
      return json(res, 200, sanitise(room));
    }

    if (p === '/api/l/events' && req.method === 'GET') {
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

    if (p === '/api/l/start' && req.method === 'POST') {
      const body = await readBody(req);
      const room = rooms.get(String(body.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'Room not found.' });
      const me = findPlayer(room, body.token);
      if (!me) return json(res, 403, { error: 'You are not in this room.' });
      if (me.id !== room.host) return json(res, 403, { error: 'Only the host can start.' });
      if (room.players.length < 2) return json(res, 409, { error: 'Two players are needed.' });
      room.game = LUDO.newGame(room.players.map(p => p.colour));
      room.started = true;
      room.lastActive = Date.now();
      broadcast(room);
      maybeBot(room);
      return json(res, 200, sanitise(room));
    }

    if (p === '/api/l/roll' && req.method === 'POST') {
      const body = await readBody(req);
      const room = rooms.get(String(body.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'Room not found.' });
      const me = findPlayer(room, body.token);
      if (!me) return json(res, 403, { error: 'You are not in this room.' });
      const g = room.game;
      if (!g || g.status === 'over') return json(res, 409, { error: 'The game is not running.' });
      if (g.seats[g.turn] !== me.colour) return json(res, 409, { error: 'Not your turn.' });
      if (g.dice) return json(res, 409, { error: 'Play the token first.' });

      const value = crypto.randomInt(1, 7);
      LUDO.roll(g, value);
      room.lastDice = value;
      room.lastActive = Date.now();

      // three sixes forfeits the turn; otherwise the player must choose a token
      if (LUDO.threeSixes(g)) {
        g.dice = null;
        g.sixes = 0;
        LUDO.next(g);
        room.lastDice = null;
      } else if (!LUDO.moves(g).length) {
        LUDO.pass(g);
        room.lastDice = null;
      }
      broadcast(room);
      maybeBot(room);
      return json(res, 200, sanitise(room));
    }

    if (p === '/api/l/move' && req.method === 'POST') {
      const body = await readBody(req);
      const room = rooms.get(String(body.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'Room not found.' });
      const me = findPlayer(room, body.token);
      if (!me) return json(res, 403, { error: 'You are not in this room.' });
      const g = room.game;
      if (!g || g.status === 'over') return json(res, 409, { error: 'The game is not running.' });
      if (g.seats[g.turn] !== me.colour) return json(res, 409, { error: 'Not your turn.' });
      if (!g.dice) return json(res, 409, { error: 'Throw first.' });
      // note: body.token is the session token; the piece is body.piece
      const piece = Number(body.piece);
      if (!Number.isInteger(piece) || piece < 0 || piece > 3) return json(res, 400, { error: 'Bad token.' });

      const out = LUDO.play(g, piece);
      if (!out.ok) return json(res, 409, { error: out.error });
      room.lastDice = null;
      room.lastActive = Date.now();
      broadcast(room);
      maybeBot(room);
      return json(res, 200, sanitise(room));
    }

    if (p === '/api/l/restart' && req.method === 'POST') {
      const body = await readBody(req);
      const room = rooms.get(String(body.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'Room not found.' });
      const me = findPlayer(room, body.token);
      if (!me) return json(res, 403, { error: 'You are not in this room.' });
      if (me.id !== room.host) return json(res, 403, { error: 'Only the host can restart.' });
      room.game = LUDO.newGame(room.players.map(p => p.colour));
      room.lastDice = null;
      room.lastActive = Date.now();
      broadcast(room);
      maybeBot(room);
      return json(res, 200, sanitise(room));
    }

    return json(res, 404, { error: 'Unknown ludo endpoint.' });
  } catch (err) {
    return json(res, 400, { error: err.message || 'Bad request' });
  }
};

module.exports.rooms = rooms;
