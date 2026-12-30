// Hybrid Multiplayer Client: WebSocket Relay (Node server) + PeerJS WebRTC P2P (GitHub Pages / Static)
const PEER_PREFIX = 'duomart-coop-v1-';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' }
];

function generateCode() {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

function isStaticHost() {
  const host = location.hostname || '';
  return host.endsWith('.github.io') || location.protocol === 'file:';
}

export class NetClient {
  constructor(handlers = {}) {
    this.handlers = handlers;
    this.transport = null; // 'ws' | 'p2p'
    this.ws = null;
    this.peer = null;
    this.conn = null;
    this.roomCode = null;
    this.role = null; // 'host' | 'guest'
    this.playerId = 0;
    this.peerConnected = false;
  }

  get isConnected() {
    if (this.transport === 'ws') return Boolean(this.ws && this.ws.readyState === WebSocket.OPEN);
    if (this.transport === 'p2p') return Boolean(this.peer && !this.peer.destroyed && this.peer.open);
    return false;
  }

  // ---------- WebSocket Transport (Node.js server) ----------
  _connectWs() {
    return new Promise((resolve, reject) => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.transport = 'ws';
        resolve();
        return;
      }
      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${location.host}/ws`);
      this.ws = ws;

      const timer = setTimeout(() => {
        ws.close();
        reject(new Error('WebSocket timeout'));
      }, 3500);

      ws.onopen = () => {
        clearTimeout(timer);
        this.transport = 'ws';
        resolve();
      };

      ws.onerror = () => {
        clearTimeout(timer);
        reject(new Error('WebSocket unavailable'));
      };

      ws.onmessage = (ev) => {
        let msg;
        try {
          msg = JSON.parse(ev.data);
        } catch {
          return;
        }
        this._handleMessage(msg);
      };

      ws.onclose = () => {
        if (this.transport === 'ws') {
          this.peerConnected = false;
          this.handlers.onClose?.();
        }
      };
    });
  }

  // ---------- PeerJS WebRTC P2P Transport (GitHub Pages / Static) ----------
  _cleanupPeer() {
    if (this.conn) {
      try { this.conn.close(); } catch {}
      this.conn = null;
    }
    if (this.peer) {
      try { this.peer.destroy(); } catch {}
      this.peer = null;
    }
  }

  _requirePeerLib() {
    if (typeof window.Peer !== 'function') {
      throw new Error('Modul P2P (PeerJS) belum termuat. Coba refresh halaman.');
    }
  }

  _createPeerRoom(attempt = 0) {
    this._requirePeerLib();
    this._cleanupPeer();
    this.transport = 'p2p';
    const code = generateCode();

    return new Promise((resolve, reject) => {
      let settled = false;
      const peer = new window.Peer(PEER_PREFIX + code, {
        debug: 0,
        config: { iceServers: ICE_SERVERS }
      });
      this.peer = peer;

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          this._cleanupPeer();
          reject(new Error('Gagal terhubung ke layanan P2P. Cek koneksi internet dan coba lagi.'));
        }
      }, 10000);

      peer.on('open', () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.roomCode = code;
        this.role = 'host';
        this.playerId = 0;
        this.peerConnected = false;
        this.handlers.onRoomCreated?.(code, 'p2p');
        resolve();
      });

      peer.on('connection', (conn) => {
        if (this.conn && this.peerConnected) {
          // Room full (2/2)
          conn.on('open', () => {
            try { conn.send({ type: 'error', message: `Ruangan "${code}" sudah penuh (2/2 pemain).` }); } catch {}
            setTimeout(() => { try { conn.close(); } catch {} }, 150);
          });
          return;
        }
        this._attachHostConn(conn, code);
      });

      peer.on('error', (err) => {
        if (!settled) {
          clearTimeout(timer);
          if (err && err.type === 'unavailable-id' && attempt < 5) {
            settled = true;
            this._cleanupPeer();
            this._createPeerRoom(attempt + 1).then(resolve).catch(reject);
            return;
          }
          settled = true;
          this._cleanupPeer();
          reject(new Error('Koneksi P2P bermasalah. Coba tekan Buat Ruangan lagi.'));
        } else if (err && err.type === 'network') {
          this.handlers.onError?.('Koneksi jaringan sempat terganggu.');
        }
      });

      peer.on('disconnected', () => {
        if (this.peer && !this.peer.destroyed) {
          try { this.peer.reconnect(); } catch {}
        }
      });
    });
  }

  _attachHostConn(conn, code) {
    this.conn = conn;
    conn.on('open', () => {
      this.peerConnected = true;
      try { conn.send({ type: 'room_joined', code, playerId: 1 }); } catch {}
      this.handlers.onPeerJoined?.(code);
    });
    conn.on('data', (data) => {
      if (data && typeof data === 'object') this._handleMessage(data);
    });
    conn.on('close', () => {
      if (this.conn === conn) {
        this.conn = null;
        this.peerConnected = false;
        this.handlers.onPeerLeft?.('guest_disconnected');
      }
    });
    conn.on('error', () => {
      if (this.conn === conn) {
        this.conn = null;
        this.peerConnected = false;
        this.handlers.onPeerLeft?.('guest_error');
      }
    });
  }

  _joinPeerRoom(rawCode) {
    this._requirePeerLib();
    this._cleanupPeer();
    this.transport = 'p2p';
    const code = String(rawCode || '').trim().toUpperCase();

    return new Promise((resolve, reject) => {
      let settled = false;
      const peer = new window.Peer(undefined, {
        debug: 0,
        config: { iceServers: ICE_SERVERS }
      });
      this.peer = peer;

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          this._cleanupPeer();
          reject(new Error(`Waktu habis saat mencari ruangan "${code}". Pastikan Host masih membuka ruangan.`));
        }
      }, 12000);

      peer.on('open', () => {
        const conn = peer.connect(PEER_PREFIX + code, { reliable: true });
        this.conn = conn;

        conn.on('open', () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          this.roomCode = code;
          this.role = 'guest';
          this.playerId = 1;
          this.peerConnected = true;
          this.handlers.onRoomJoined?.(code, 'p2p');
          resolve();
        });

        conn.on('data', (data) => {
          if (data && typeof data === 'object') {
            if (data.type === 'room_joined') return; // already notified on open
            this._handleMessage(data);
          }
        });

        conn.on('close', () => {
          if (this.conn === conn && this.peerConnected) {
            this.conn = null;
            this.peerConnected = false;
            this.handlers.onPeerLeft?.('host_disconnected');
          }
        });

        conn.on('error', () => {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            this._cleanupPeer();
            reject(new Error('Gagal tersambung ke Host. Coba ulangi atau pastikan pakai internet stabil.'));
          }
        });
      });

      peer.on('error', (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this._cleanupPeer();
        if (err && err.type === 'peer-unavailable') {
          reject(new Error(`Ruangan "${code}" tidak ditemukan.`));
        } else {
          reject(new Error('Gagal terhubung ke layanan P2P.'));
        }
      });
    });
  }

  // ---------- Unified Message Dispatch ----------
  _handleMessage(msg) {
    switch (msg.type) {
      case 'room_created':
        this.roomCode = msg.code;
        this.role = 'host';
        this.playerId = 0;
        this.peerConnected = false;
        this.handlers.onRoomCreated?.(msg.code, this.transport);
        break;
      case 'room_joined':
        this.roomCode = msg.code;
        this.role = 'guest';
        this.playerId = 1;
        this.peerConnected = true;
        this.handlers.onRoomJoined?.(msg.code, this.transport);
        break;
      case 'peer_joined':
        this.peerConnected = true;
        this.handlers.onPeerJoined?.(msg.code);
        break;
      case 'peer_left':
        this.peerConnected = false;
        this.handlers.onPeerLeft?.(msg.reason);
        break;
      case 'state':
        this.handlers.onState?.(msg.payload);
        break;
      case 'input':
        this.handlers.onInput?.(msg.payload);
        break;
      case 'event':
        this.handlers.onEvent?.(msg.payload, msg.from);
        break;
      case 'error':
        this.handlers.onError?.(msg.message);
        break;
      default:
        break;
    }
  }

  send(data) {
    if (this.transport === 'ws') {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify(data));
      }
    } else if (this.transport === 'p2p') {
      if (this.conn && this.conn.open) {
        try { this.conn.send(data); } catch {}
      }
    }
  }

  async createRoom() {
    if (!isStaticHost()) {
      try {
        await this._connectWs();
        this.send({ type: 'create_room' });
        return;
      } catch {
        // Fall back seamlessly to PeerJS P2P if no /ws server is available
      }
    }
    await this._createPeerRoom();
  }

  async joinRoom(code) {
    const clean = String(code || '').trim().toUpperCase();
    if (!isStaticHost()) {
      try {
        await this._connectWs();
        this.send({ type: 'join_room', code: clean });
        return;
      } catch {
        // Fall back seamlessly to PeerJS P2P
      }
    }
    await this._joinPeerRoom(clean);
  }

  leaveRoom() {
    if (this.transport === 'ws' && this.ws && this.ws.readyState === WebSocket.OPEN && this.roomCode) {
      this.send({ type: 'leave_room' });
    } else if (this.transport === 'p2p') {
      this._cleanupPeer();
    }
    this.roomCode = null;
    this.role = null;
    this.playerId = 0;
    this.peerConnected = false;
  }

  sendState(snapshot) {
    if (this.role === 'host' && this.peerConnected) {
      this.send({ type: 'state', payload: snapshot });
    }
  }

  sendInput(input) {
    if (this.role === 'guest' && this.peerConnected) {
      this.send({ type: 'input', payload: input });
    }
  }

  sendEvent(payload) {
    if (this.peerConnected) {
      this.send({ type: 'event', payload });
    }
  }
}
