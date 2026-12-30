const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg'
};

// Static HTTP server + health endpoint
const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size, uptime: Math.floor(process.uptime()) }));
    return;
  }

  let filePath = path.join(PUBLIC_DIR, urlPath === '/' ? 'index.html' : urlPath);
  // Prevent directory traversal
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(resolved, (err, stat) => {
    if (err || !stat.isFile()) {
      // Fallback to index.html for SPA routes
      const indexFile = path.join(PUBLIC_DIR, 'index.html');
      fs.readFile(indexFile, (e2, content) => {
        if (e2) {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(content);
      });
      return;
    }

    const ext = path.extname(resolved).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const headers = { 'Content-Type': contentType };

    // Disable aggressive caching for sw.js and html during rapid development
    if (urlPath === '/sw.js' || ext === '.html') {
      headers['Cache-Control'] = 'no-cache';
    } else {
      headers['Cache-Control'] = 'public, max-age=3600';
    }

    res.writeHead(200, headers);
    fs.createReadStream(resolved).pipe(res);
  });
});

// Room-code WebSocket relay for 2-player online co-op
const rooms = new Map();
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode() {
  for (let attempt = 0; attempt < 100; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return Math.random().toString(36).slice(2, 6).toUpperCase();
}

function safeSend(ws, data) {
  if (ws && ws.readyState === 1) {
    ws.send(JSON.stringify(data));
  }
}

function removeFromRoom(ws) {
  const code = ws.roomCode;
  if (!code) return;
  const room = rooms.get(code);
  ws.roomCode = null;
  ws.role = null;
  if (!room) return;

  if (room.host === ws) {
    safeSend(room.guest, { type: 'peer_left', reason: 'host_disconnected' });
    rooms.delete(code);
  } else if (room.guest === ws) {
    room.guest = null;
    safeSend(room.host, { type: 'peer_left', reason: 'guest_disconnected' });
  }
}

const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.roomCode = null;
  ws.role = null;

  ws.on('pong', () => {
    ws.isAlive = true;
  });

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    switch (msg.type) {
      case 'create_room': {
        removeFromRoom(ws);
        const code = generateRoomCode();
        rooms.set(code, { host: ws, guest: null, createdAt: Date.now() });
        ws.roomCode = code;
        ws.role = 'host';
        safeSend(ws, { type: 'room_created', code, playerId: 0 });
        break;
      }

      case 'join_room': {
        const code = String(msg.code || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          safeSend(ws, { type: 'error', message: `Ruangan "${code}" tidak ditemukan.` });
          return;
        }
        if (room.guest && room.guest !== ws) {
          safeSend(ws, { type: 'error', message: `Ruangan "${code}" sudah penuh (2/2 pemain).` });
          return;
        }
        removeFromRoom(ws);
        room.guest = ws;
        ws.roomCode = code;
        ws.role = 'guest';
        safeSend(ws, { type: 'room_joined', code, playerId: 1 });
        safeSend(room.host, { type: 'peer_joined', code });
        break;
      }

      case 'leave_room': {
        removeFromRoom(ws);
        safeSend(ws, { type: 'room_left' });
        break;
      }

      case 'state': {
        const room = rooms.get(ws.roomCode);
        if (room && room.host === ws && room.guest) {
          safeSend(room.guest, { type: 'state', payload: msg.payload });
        }
        break;
      }

      case 'input': {
        const room = rooms.get(ws.roomCode);
        if (room && room.guest === ws && room.host) {
          safeSend(room.host, { type: 'input', payload: msg.payload });
        }
        break;
      }

      case 'event': {
        const room = rooms.get(ws.roomCode);
        if (!room) return;
        const target = room.host === ws ? room.guest : room.host;
        safeSend(target, { type: 'event', payload: msg.payload, from: ws.role });
        break;
      }

      default:
        break;
    }
  });

  ws.on('close', () => {
    removeFromRoom(ws);
  });

  ws.on('error', () => {
    removeFromRoom(ws);
  });
});

// Heartbeat to detect dropped mobile connections
const heartbeat = setInterval(() => {
  wss.clients.forEach((ws) => {
    if (!ws.isAlive) {
      removeFromRoom(ws);
      return ws.terminate();
    }
    ws.isAlive = false;
    ws.ping();
  });
}, 25000);

wss.on('close', () => clearInterval(heartbeat));

server.listen(PORT, '0.0.0.0', () => {
  console.log(`DuoMart server running at http://localhost:${PORT}`);
});
