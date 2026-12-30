// Lightweight WebSocket Room-Code Client for 2-player Online Co-op
export class NetClient {
  constructor(handlers = {}) {
    this.handlers = handlers;
    this.ws = null;
    this.roomCode = null;
    this.role = null; // 'host' | 'guest'
    this.playerId = 0;
    this.peerConnected = false;
  }

  get isConnected() {
    return this.ws && this.ws.readyState === WebSocket.OPEN;
  }

  connect() {
    return new Promise((resolve, reject) => {
      if (this.isConnected) {
        resolve();
        return;
      }
      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${location.host}/ws`;
      const ws = new WebSocket(url);
      this.ws = ws;

      const timer = setTimeout(() => {
        ws.close();
        reject(new Error('Koneksi server timeout.'));
      }, 6000);

      ws.onopen = () => {
        clearTimeout(timer);
        resolve();
      };

      ws.onerror = () => {
        clearTimeout(timer);
        reject(new Error('Gagal terhubung ke server multiplayer.'));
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
        this.peerConnected = false;
        this.handlers.onClose?.();
      };
    });
  }

  _handleMessage(msg) {
    switch (msg.type) {
      case 'room_created':
        this.roomCode = msg.code;
        this.role = 'host';
        this.playerId = 0;
        this.peerConnected = false;
        this.handlers.onRoomCreated?.(msg.code);
        break;
      case 'room_joined':
        this.roomCode = msg.code;
        this.role = 'guest';
        this.playerId = 1;
        this.peerConnected = true;
        this.handlers.onRoomJoined?.(msg.code);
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
    if (this.isConnected) {
      this.ws.send(JSON.stringify(data));
    }
  }

  async createRoom() {
    await this.connect();
    this.send({ type: 'create_room' });
  }

  async joinRoom(code) {
    await this.connect();
    this.send({ type: 'join_room', code: String(code || '').trim().toUpperCase() });
  }

  leaveRoom() {
    if (this.isConnected && this.roomCode) {
      this.send({ type: 'leave_room' });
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
