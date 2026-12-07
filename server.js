'use strict';
/* Vaikunthapali — online rooms server. Node 18+, no dependencies. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const VKP = require('./public/board.js');
const chessroom = require('./chessroom.js');
const ludoroom = require('./ludoroom.js');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const MAX_PLAYERS = 4;
const ROOM_TTL = 1000 * 60 * 60 * 6; // 6 hours idle

const rooms = new Map();

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json'
};

function code4() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 4; i++) out += A[crypto.randomInt(0, A.length)];
  return rooms.has(out) ? code4() : out;
}

function newRoom() {
  const code = code4();
  const room = {
    code, players: [], game: null, host: null, listeners: new Set(),
    created: Date.now(), lastActive: Date.now()
  };
  rooms.set(code, room);
  return room;
}

function maybeBotRoll(room) {
  if (!room.bot) return;
  const g = room.game;
  if (!g || !g.started || g.winner) return;
  const cur = g.players[g.turn];
  if (!cur || cur.id !== 'computer') return;
  if (room.botRolling) return;
  room.botRolling = true;
  setTimeout(() => {
    try {
      const g2 = room.game;
      if (!g2 || g2.winner || !g2.players[g2.turn] || g2.players[g2.turn].id !== 'computer') {
        room.botRolling = false;
        return;
      }
      let value, faces = null;
      if (g2.throwType === 'die') {
        value = crypto.randomInt(1, 7);
      } else {
        faces = [];
        for (let i = 0; i < 6; i++) faces.push(crypto.randomInt(0, 2));
        value = VKP.shellValue(faces);
      }
      const out = VKP.playRoll(g2, value);
      room.game = out.extraRoll ? out.state : VKP.advanceTurn(out.state);
      room.game.lastFaces = faces;
      room.lastActive = Date.now();
    } catch (e) { /* never take the room down */ }
    room.botRolling = false;
    broadcast(room);
    maybeBotRoll(room);
  }, 1100);
}

function sanitise(room) {
  const game = room.game ? Object.assign({}, room.game, {
    players: room.game.players.map(p => ({
      id: p.id, name: p.name, colour: p.colour, pos: p.pos,
      returning: p.returning, dir: p.dir, merit: p.merit, rolls: p.rolls, done: p.done
    }))
  }) : null;
  return {
    code: room.code,
    host: room.host,
    maxPlayers: MAX_PLAYERS,
    players: room.players.map(p => ({ id: p.id, name: p.name, colour: p.colour })),
    game: game
  };
}

function broadcast(room) {
  const payload = 'data: ' + JSON.stringify(sanitise(room)) + '\n\n';
  for (const res of room.listeners) {
    try { res.write(payload); } catch (e) { room.listeners.delete(res); }
  }
}

function json(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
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

function findPlayer(room, token) {
  return room.players.find(p => p.token === token);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  const p = url.pathname;

  // chaturanga lives in its own module
  if (p.startsWith('/api/c/')) return chessroom(req, res, p, url);
  if (p.startsWith('/api/l/')) return ludoroom(req, res, p, url);

  if (p.startsWith('/api/')) {
    try {
      if (p === '/api/create' && req.method === 'POST') {
        const body = await readBody(req);
        const room = newRoom();
        room.throwType = body.throwType === 'die' ? 'die' : 'shells';
        const player = {
          id: crypto.randomUUID(), name: cleanName(body.name), token: crypto.randomBytes(16).toString('hex'),
          colour: VKP.COLOURS[0]
        };
        room.players.push(player);
        room.host = player.id;
        if (body.vsBot) {
          room.bot = true;
          room.players.push({ id: 'computer', name: 'Computer',
                              token: crypto.randomBytes(16).toString('hex'),
                              colour: VKP.COLOURS[1] });
        }
        return json(res, 200, { code: room.code, id: player.id, token: player.token, state: sanitise(room) });
      }

      if (p === '/api/join' && req.method === 'POST') {
        const body = await readBody(req);
        const room = rooms.get(String(body.code || '').toUpperCase().trim());
        if (!room) return json(res, 404, { error: 'No room with that code.' });
        if (room.bot) return json(res, 409, { error: 'That room is against the computer.' });
        if (room.players.length >= MAX_PLAYERS) return json(res, 409, { error: 'That room is full (4 players).' });
        if (room.game && room.game.started) return json(res, 409, { error: 'That game has already started.' });
        const player = {
          id: crypto.randomUUID(), name: cleanName(body.name), token: crypto.randomBytes(16).toString('hex'),
          colour: VKP.COLOURS[room.players.length % VKP.COLOURS.length]
        };
        room.players.push(player);
        room.lastActive = Date.now();
        if (!room.game) room.game = VKP.newGame(room.players, { throwType: room.throwType });
        else room.game.players.push({ id: player.id, name: player.name, token: player.token, colour: player.colour,
          pos: 0, returning: false, dir: -1, merit: false, rolls: 0, done: false });
        broadcast(room);
        return json(res, 200, { code: room.code, id: player.id, token: player.token, state: sanitise(room) });
      }

      if (p === '/api/state' && req.method === 'GET') {
        const room = rooms.get(String(url.searchParams.get('code') || '').toUpperCase());
        if (!room) return json(res, 404, { error: 'Room not found.' });
        return json(res, 200, sanitise(room));
      }

      if (p === '/api/events' && req.method === 'GET') {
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

      if (p === '/api/start' && req.method === 'POST') {
        const body = await readBody(req);
        const room = rooms.get(String(body.code || '').toUpperCase());
        if (!room) return json(res, 404, { error: 'Room not found.' });
        const me = findPlayer(room, body.token);
        if (!me) return json(res, 403, { error: 'You are not in this room.' });
        if (me.id !== room.host) return json(res, 403, { error: 'Only the host can start.' });
        if (room.players.length < 2) return json(res, 409, { error: 'At least two players are needed.' });
        room.game = VKP.newGame(room.players, { throwType: room.throwType });
        room.game.started = true;
        room.game.log.push({ seq: 0, by: null, e: { k: 'open' } });
        room.lastActive = Date.now();
        broadcast(room);
        maybeBotRoll(room);
        return json(res, 200, sanitise(room));
      }

      if (p === '/api/roll' && req.method === 'POST') {
        const body = await readBody(req);
        const room = rooms.get(String(body.code || '').toUpperCase());
        if (!room) return json(res, 404, { error: 'Room not found.' });
        const me = findPlayer(room, body.token);
        if (!me) return json(res, 403, { error: 'You are not in this room.' });
        const g = room.game;
        if (!g || !g.started) return json(res, 409, { error: 'The game has not started.' });
        if (g.winner) return json(res, 409, { error: 'The game is over.' });
        if (g.players[g.turn].id !== me.id) return json(res, 409, { error: 'Not your turn.' });

        let value, faces = null;
        if (g.throwType === 'die') {
          value = crypto.randomInt(1, 7);
        } else {
          faces = [];
          for (let i = 0; i < 6; i++) faces.push(crypto.randomInt(0, 2));
          value = VKP.shellValue(faces);
        }
        const out = VKP.playRoll(g, value);
        room.game = out.extraRoll ? out.state : VKP.advanceTurn(out.state);
        room.game.lastFaces = faces;
        room.lastActive = Date.now();
        broadcast(room);
        maybeBotRoll(room);
        return json(res, 200, Object.assign({ roll: value, faces: faces, extraRoll: out.extraRoll }, sanitise(room)));
      }

      if (p === '/api/restart' && req.method === 'POST') {
        const body = await readBody(req);
        const room = rooms.get(String(body.code || '').toUpperCase());
        if (!room) return json(res, 404, { error: 'Room not found.' });
        const me = findPlayer(room, body.token);
        if (!me) return json(res, 403, { error: 'You are not in this room.' });
        if (me.id !== room.host) return json(res, 403, { error: 'Only the host can restart.' });
        room.game = VKP.newGame(room.players, { throwType: room.throwType });
        room.game.started = room.players.length >= 2;
        room.lastActive = Date.now();
        broadcast(room);
        return json(res, 200, sanitise(room));
      }

      return json(res, 404, { error: 'Unknown endpoint.' });
    } catch (err) {
      return json(res, 400, { error: err.message || 'Bad request' });
    }
  }

  // static
  let file = p;
  if (file.endsWith('/')) file += 'index.html';
  file = path.normalize(file).replace(/^(\.\.[/\\])+/, '');
  const full = path.join(PUBLIC, file);
  if (!full.startsWith(PUBLIC)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(full, (err, buf) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(full).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    res.end(buf);
  });
});

// housekeeping
setInterval(() => {
  const now = Date.now();
  for (const gameRooms of [rooms, chessroom.rooms, ludoroom.rooms]) {
    for (const [code, room] of gameRooms) {
      if (now - room.lastActive > ROOM_TTL && room.listeners.size === 0) gameRooms.delete(code);
    }
  }
}, 60000).unref();

if (require.main === module) {
  server.listen(PORT, () => console.log('Vaikunthapali on http://localhost:' + PORT));
}

module.exports = { server, rooms, PORT };
