import { UPGRADES, getUpgradeCost, RUSH_START_REMAINING } from './config.js';
import { sfx } from './audio.js';
import { GameEngine } from './engine.js';
import { GameRenderer } from './renderer.js';
import { InputManager } from './input.js';
import { NetClient } from './net.js';

const SAVE_KEY = 'duomart_save_v1';

// Elements
const canvas = document.getElementById('gameCanvas');
const screenMenu = document.getElementById('screenMenu');
const screenHud = document.getElementById('screenHud');
const screenLobby = document.getElementById('screenLobby');
const screenSummary = document.getElementById('screenSummary');
const touchControls = document.getElementById('touchControls');
const rushBanner = document.getElementById('rushBanner');
const toastEl = document.getElementById('toast');

// HUD values
const hudDay = document.getElementById('hudDay');
const hudTimer = document.getElementById('hudTimer');
const hudMoney = document.getElementById('hudMoney');
const hudServed = document.getElementById('hudServed');
const hudCombo = document.getElementById('hudCombo');
const hudRoomPill = document.getElementById('hudRoomPill');
const actionBtn = document.getElementById('actionBtn');
const actionIcon = document.getElementById('actionIcon');
const actionLabel = document.getElementById('actionLabel');
const dashBtn = document.getElementById('dashBtn');
const muteBtn = document.getElementById('muteBtn');
const botToggleBtn = document.getElementById('botToggleBtn');
const installBtn = document.getElementById('installBtn');

// Lobby elements
const lobbyCodeWrap = document.getElementById('lobbyCodeWrap');
const lobbyCode = document.getElementById('lobbyCode');
const lobbyStatus = document.getElementById('lobbyStatus');
const lobbyStartBtn = document.getElementById('lobbyStartBtn');
const joinCodeInput = document.getElementById('joinCodeInput');

// Summary elements
const summaryTitle = document.getElementById('summaryTitle');
const summaryStars = document.getElementById('summaryStars');
const sumEarned = document.getElementById('sumEarned');
const sumServed = document.getElementById('sumServed');
const sumTips = document.getElementById('sumTips');
const sumLost = document.getElementById('sumLost');
const sumWallet = document.getElementById('sumWallet');
const upgradeGrid = document.getElementById('upgradeGrid');
const nextDayBtn = document.getElementById('nextDayBtn');

let localPlayerId = 0;
let remoteGuestInput = { mx: 0, my: 0, action: false, dash: false };
let netSyncTimer = 0;
let inputSyncTimer = 0;
let deferredInstallPrompt = null;
let toastTimer = null;

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
}

function loadLocalSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function persistLocalSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // ignore storage quota issues
  }
}

function showOverlay(target) {
  screenMenu.classList.toggle('hidden', target !== 'menu');
  screenLobby.classList.toggle('hidden', target !== 'lobby');
  screenSummary.classList.toggle('hidden', target !== 'summary');
  const playing = target === 'playing';
  screenHud.classList.toggle('hidden', !playing);
  touchControls.classList.toggle('hidden', !playing);
}

const renderer = new GameRenderer(canvas);
const input = new InputManager();
input.bindTouchControls({
  joyZone: document.getElementById('joyZone'),
  joyKnob: document.getElementById('joyKnob'),
  actionBtn,
  dashBtn
});

const engine = new GameEngine({
  onSfx: (name) => {
    if (typeof sfx[name] === 'function') sfx[name]();
  },
  onRushStart: () => {
    rushBanner.classList.remove('hidden');
    rushBanner.classList.add('show');
    setTimeout(() => {
      rushBanner.classList.remove('show');
      setTimeout(() => rushBanner.classList.add('hidden'), 320);
    }, 2200);
  },
  onDayEnd: (stats) => {
    persistLocalSave(engine.save);
    renderSummary(stats);
    showOverlay('summary');
  }
});

const existingSave = loadLocalSave();
if (existingSave) engine.loadSave(existingSave);

const net = new NetClient({
  onRoomCreated: (code, transport) => {
    localPlayerId = 0;
    lobbyCodeWrap.classList.remove('hidden');
    lobbyCode.textContent = code;
    const modeTag = transport === 'p2p' ? ' (Mode P2P langsung)' : '';
    lobbyStatus.textContent = `Menunggu teman bergabung... Kirim kode di atas!${modeTag}`;
    lobbyStartBtn.disabled = false;
    lobbyStartBtn.textContent = 'Mulai Sekarang (Bisa Tunggu / Solo)';
    hudRoomPill.classList.remove('hidden');
    hudRoomPill.textContent = `ROOM ${code}`;
  },
  onRoomJoined: (code, transport) => {
    localPlayerId = 1;
    lobbyCodeWrap.classList.remove('hidden');
    lobbyCode.textContent = code;
    const modeTag = transport === 'p2p' ? ' (P2P)' : '';
    lobbyStatus.textContent = `Terhubung${modeTag}! Menunggu Host memulai hari...`;
    lobbyStartBtn.disabled = true;
    lobbyStartBtn.textContent = 'Menunggu Host...';
    hudRoomPill.classList.remove('hidden');
    hudRoomPill.textContent = `ROOM ${code} (P2)`;
    showToast(`Berhasil gabung ke ${code}!`);
  },
  onPeerJoined: () => {
    lobbyStatus.textContent = 'Partner P2 sudah masuk! Siap buka toko?';
    lobbyStartBtn.textContent = 'Buka Toko Berdua!';
    showToast('Partner P2 bergabung!');
    sfx.upgrade();
  },
  onPeerLeft: () => {
    showToast('Partner terputus.');
    if (engine.mode === 'online_guest') {
      engine.mode = 'solo';
      localPlayerId = 0;
      hudRoomPill.classList.add('hidden');
      showOverlay('menu');
    } else if (engine.mode === 'online_host') {
      lobbyStatus.textContent = 'Partner keluar. Menunggu pemain baru...';
    }
  },
  onInput: (payload) => {
    remoteGuestInput = payload || { mx: 0, my: 0, action: false, dash: false };
  },
  onState: (snap) => {
    if (engine.mode === 'online_guest') {
      engine.applySnapshot(snap);
      if (snap.phase === 'playing' && screenHud.classList.contains('hidden')) {
        showOverlay('playing');
      }
    }
  },
  onEvent: (payload) => {
    if (!payload) return;
    if (payload.kind === 'start_day' && engine.mode === 'online_guest') {
      showOverlay('playing');
    } else if (payload.kind === 'emote') {
      engine.triggerEmote(payload.playerId, payload.emoji);
    } else if (payload.kind === 'buy_upgrade' && engine.mode === 'online_host') {
      if (engine.buyUpgrade(payload.upgradeId)) {
        persistLocalSave(engine.save);
        net.sendState(engine.getSnapshot());
        renderSummary(engine.dayStats);
      }
    }
  },
  onError: (msg) => {
    showToast(msg);
  }
});

// Render summary & upgrades
function renderSummary(stats) {
  summaryTitle.textContent = `Hari ${engine.save.day - 1} Selesai!`;
  summaryStars.textContent = '⭐'.repeat(stats.stars) + '☆'.repeat(3 - stats.stars);
  sumEarned.textContent = `$${stats.earned}`;
  sumServed.textContent = String(stats.served);
  sumTips.textContent = `$${stats.tips}`;
  sumLost.textContent = String(stats.lost);
  sumWallet.textContent = `$${engine.save.money}`;

  upgradeGrid.innerHTML = '';
  for (const up of UPGRADES) {
    const cost = getUpgradeCost(up, engine.save.upgrades);
    const owned = up.type === 'bool' && engine.save.upgrades[up.id];
    const lvl = up.type === 'level' ? (engine.save.upgrades[up.id] || 0) : 0;
    const maxed = owned || (up.type === 'level' && lvl >= up.max);
    const canBuy = !maxed && engine.save.money >= cost;

    const card = document.createElement('button');
    card.className = `upgrade-card ${maxed ? 'is-maxed' : canBuy ? 'can-buy' : 'is-locked'}`;
    card.disabled = maxed || !canBuy;
    card.innerHTML = `
      <div class="up-icon">${up.icon}</div>
      <div class="up-info">
        <div class="up-name">${up.name} ${up.type === 'level' ? `<span class="up-lvl">${lvl}/${up.max}</span>` : ''}</div>
        <div class="up-desc">${up.desc}</div>
      </div>
      <div class="up-price">${maxed ? '✓ AKTIF' : `$${cost}`}</div>
    `;
    card.addEventListener('click', () => {
      sfx.unlock();
      if (engine.mode === 'online_guest') {
        net.sendEvent({ kind: 'buy_upgrade', upgradeId: up.id });
        return;
      }
      if (engine.buyUpgrade(up.id)) {
        persistLocalSave(engine.save);
        renderSummary(engine.dayStats);
        if (engine.mode === 'online_host') net.sendState(engine.getSnapshot());
      }
    });
    upgradeGrid.appendChild(card);
  }

  if (engine.mode === 'online_guest') {
    nextDayBtn.textContent = 'Menunggu Host...';
    nextDayBtn.disabled = true;
  } else {
    nextDayBtn.textContent = `Buka Hari ${engine.save.day} ▶`;
    nextDayBtn.disabled = false;
  }
}

// UI Buttons
document.getElementById('btnPlaySolo').addEventListener('click', () => {
  sfx.unlock();
  sfx.pop();
  localPlayerId = 0;
  hudRoomPill.classList.add('hidden');
  botToggleBtn.classList.remove('hidden');
  engine.partnerBotEnabled = true;
  botToggleBtn.textContent = '🤖 Partner: ON';
  engine.startDay('solo');
  showOverlay('playing');
});

document.getElementById('btnPlayLocal').addEventListener('click', () => {
  sfx.unlock();
  sfx.pop();
  localPlayerId = 0;
  hudRoomPill.classList.add('hidden');
  botToggleBtn.classList.add('hidden');
  engine.startDay('local');
  showOverlay('playing');
  showToast('P1: WASD+Space | P2: Panah+Enter');
});

document.getElementById('btnOpenOnline').addEventListener('click', () => {
  sfx.unlock();
  sfx.pop();
  lobbyCodeWrap.classList.add('hidden');
  lobbyStartBtn.disabled = true;
  lobbyStartBtn.textContent = 'Mulai';
  lobbyStatus.textContent = 'Buat ruangan baru atau masukkan kode teman.';
  showOverlay('lobby');
});

document.getElementById('btnCreateRoom').addEventListener('click', async () => {
  sfx.unlock();
  try {
    lobbyStatus.textContent = 'Membuat ruangan...';
    await net.createRoom();
  } catch (err) {
    showToast(err.message);
    lobbyStatus.textContent = 'Gagal terhubung ke server.';
  }
});

document.getElementById('btnJoinRoom').addEventListener('click', async () => {
  sfx.unlock();
  const code = joinCodeInput.value.trim().toUpperCase();
  if (code.length < 3) {
    showToast('Masukkan kode ruangan 4 huruf.');
    return;
  }
  try {
    lobbyStatus.textContent = `Bergabung ke ${code}...`;
    await net.joinRoom(code);
  } catch (err) {
    showToast(err.message);
  }
});

document.getElementById('btnCopyCode').addEventListener('click', () => {
  const code = lobbyCode.textContent.trim();
  if (navigator.clipboard && code) {
    navigator.clipboard.writeText(code).catch(() => {});
    showToast(`Kode ${code} disalin!`);
  }
});

lobbyStartBtn.addEventListener('click', () => {
  sfx.unlock();
  if (net.role === 'host') {
    localPlayerId = 0;
    botToggleBtn.classList.add('hidden');
    engine.startDay('online_host');
    net.sendEvent({ kind: 'start_day' });
    net.sendState(engine.getSnapshot());
    showOverlay('playing');
  }
});

document.getElementById('btnLobbyBack').addEventListener('click', () => {
  net.leaveRoom();
  hudRoomPill.classList.add('hidden');
  showOverlay('menu');
});

document.getElementById('btnHome').addEventListener('click', () => {
  net.leaveRoom();
  hudRoomPill.classList.add('hidden');
  engine.phase = 'menu';
  showOverlay('menu');
});

nextDayBtn.addEventListener('click', () => {
  sfx.unlock();
  sfx.pop();
  if (engine.mode === 'online_host') {
    engine.startDay('online_host');
    net.sendEvent({ kind: 'start_day' });
    net.sendState(engine.getSnapshot());
  } else if (engine.mode === 'local') {
    engine.startDay('local');
  } else {
    engine.startDay('solo');
  }
  showOverlay('playing');
});

document.getElementById('btnSummaryMenu').addEventListener('click', () => {
  net.leaveRoom();
  hudRoomPill.classList.add('hidden');
  engine.phase = 'menu';
  showOverlay('menu');
});

muteBtn.addEventListener('click', () => {
  sfx.unlock();
  const muted = sfx.toggleMute();
  muteBtn.textContent = muted ? '🔇' : '🔊';
});

botToggleBtn.addEventListener('click', () => {
  engine.partnerBotEnabled = !engine.partnerBotEnabled;
  engine.players[1].active = engine.partnerBotEnabled;
  botToggleBtn.textContent = engine.partnerBotEnabled ? '🤖 Partner: ON' : '🤖 Partner: OFF';
});

// Quick Emote buttons for joyful co-op communication!
document.querySelectorAll('.emote-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    sfx.unlock();
    const emoji = btn.dataset.emote;
    engine.triggerEmote(localPlayerId, emoji);
    if (engine.mode === 'online_host' || engine.mode === 'online_guest') {
      net.sendEvent({ kind: 'emote', playerId: localPlayerId, emoji });
    }
  });
});

// Reset save button (optional fresh start)
document.getElementById('btnResetSave').addEventListener('click', () => {
  if (confirm('Ulang progres toko dari Hari 1?')) {
    engine.resetProgress();
    persistLocalSave(engine.save);
    updateMenuStats();
    showToast('Progres direset ke Hari 1.');
  }
});

function updateMenuStats() {
  const pill = document.getElementById('menuSaveInfo');
  pill.textContent = `Hari ${engine.save.day} • Kas $${engine.save.money}`;
}
updateMenuStats();

// PWA Install prompt + Service Worker registration
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  installBtn.classList.remove('hidden');
});

installBtn.addEventListener('click', async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  installBtn.classList.add('hidden');
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// First tap unlocks Web Audio on iOS/Android
window.addEventListener('pointerdown', () => sfx.unlock(), { once: true });
window.addEventListener('resize', () => renderer.resize());
window.addEventListener('orientationchange', () => setTimeout(() => renderer.resize(), 180));

// Main Loop
let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (engine.phase === 'playing') {
    if (engine.mode === 'online_guest') {
      inputSyncTimer += dt;
      if (inputSyncTimer >= 0.04) {
        inputSyncTimer = 0;
        net.sendInput(input.getPlayer1Input(true));
      }
      engine.update(dt, [{}, {}]); // Particles/floats stay smooth
    } else if (engine.mode === 'online_host') {
      const p1 = input.getPlayer1Input(true);
      engine.update(dt, [p1, remoteGuestInput]);
      netSyncTimer += dt;
      if (netSyncTimer >= 0.05) {
        netSyncTimer = 0;
        net.sendState(engine.getSnapshot());
      }
    } else if (engine.mode === 'local') {
      const p1 = input.getPlayer1Input(false);
      const p2 = input.getPlayer2KeyboardInput();
      engine.update(dt, [p1, p2]);
    } else {
      const p1 = input.getPlayer1Input(true);
      engine.update(dt, [p1, {}]);
    }

    // Update HUD
    hudDay.textContent = `Hari ${engine.save.day}`;
    const secs = Math.ceil(engine.timeLeft);
    const m = Math.floor(secs / 60);
    const s = String(secs % 60).padStart(2, '0');
    hudTimer.textContent = `${m}:${s}`;
    hudTimer.classList.toggle('is-rush', engine.timeLeft <= RUSH_START_REMAINING);
    hudMoney.textContent = `$${engine.save.money}`;
    hudServed.textContent = String(engine.dayStats.served);
    if (engine.combo >= 2) {
      hudCombo.classList.remove('hidden');
      hudCombo.textContent = `x${engine.combo} COMBO`;
    } else {
      hudCombo.classList.add('hidden');
    }

    // Update dynamic contextual Action button label & icon!
    const ctx = engine.getContextAction(engine.players[localPlayerId]);
    if (ctx) {
      actionIcon.textContent = ctx.icon;
      actionLabel.textContent = ctx.label;
      actionBtn.classList.add('is-active');
    } else {
      actionIcon.textContent = '✋';
      actionLabel.textContent = 'AKSI';
      actionBtn.classList.remove('is-active');
    }
  } else {
    engine.update(dt);
    updateMenuStats();
  }

  renderer.render(engine, localPlayerId);
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
