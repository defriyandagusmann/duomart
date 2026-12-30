import {
  WORLD_W,
  WORLD_H,
  DAY_DURATION,
  RUSH_START_REMAINING,
  WALL_BOUNDS,
  ENTRANCE,
  STATIONS,
  PLANTS,
  REGISTER_OPERATOR_SPOTS,
  REGISTER_QUEUE_SPOTS,
  ITEMS,
  ITEM_ORDER,
  CUSTOMER_PALETTES,
  UPGRADES,
  getUpgradeCost
} from './config.js';

const PLAYER_RADIUS = 20;
const CUSTOMER_RADIUS = 18;
const BASE_SPEED = 240;
const DASH_SPEED = 560;
const DASH_DURATION = 0.16;
const DASH_COOLDOWN = 0.85;

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function distToRect(px, py, rect) {
  const hw = rect.w / 2;
  const hh = rect.h / 2;
  const cx = clamp(px, rect.x - hw, rect.x + hw);
  const cy = clamp(py, rect.y - hh, rect.y + hh);
  return Math.hypot(px - cx, py - cy);
}

function resolveCircleRect(ent, radius, rect) {
  const hw = rect.w / 2;
  const hh = rect.h / 2;
  const cx = clamp(ent.x, rect.x - hw, rect.x + hw);
  const cy = clamp(ent.y, rect.y - hh, rect.y + hh);
  let dx = ent.x - cx;
  let dy = ent.y - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 >= radius * radius) return;

  if (d2 > 0.0001) {
    const d = Math.sqrt(d2);
    const push = radius - d;
    ent.x += (dx / d) * push;
    ent.y += (dy / d) * push;
  } else {
    // Center is inside rect — push out along shallowest axis
    const overlapX = hw + radius - Math.abs(ent.x - rect.x);
    const overlapY = hh + radius - Math.abs(ent.y - rect.y);
    if (overlapX < overlapY) {
      ent.x += ent.x < rect.x ? -overlapX : overlapX;
    } else {
      ent.y += ent.y < rect.y ? -overlapY : overlapY;
    }
  }
}

export function defaultSave() {
  return {
    day: 1,
    money: 40,
    totalEarned: 0,
    bestDayEarned: 0,
    upgrades: {
      sodaUnlocked: false,
      secondRegUnlocked: false,
      speedLvl: 0,
      scanLvl: 0,
      shelfCapLvl: 0,
      botUnlocked: false
    }
  };
}

export class GameEngine {
  constructor(callbacks = {}) {
    this.onSfx = callbacks.onSfx || (() => {});
    this.onDayEnd = callbacks.onDayEnd || (() => {});
    this.onRushStart = callbacks.onRushStart || (() => {});
    this.mode = 'solo'; // 'solo' | 'local' | 'online_host' | 'online_guest'
    this.partnerBotEnabled = true;

    this.save = defaultSave();
    this.phase = 'menu'; // 'menu' | 'playing' | 'summary'
    this.timeLeft = DAY_DURATION;
    this.elapsed = 0;
    this.rushTriggered = false;
    this.screenShake = 0;
    this.nextId = 1;

    this.dayStats = this._emptyDayStats();
    this.shelves = {};
    this.players = [this._createPlayer(0), this._createPlayer(1)];
    this.helperBot = null;
    this.customers = [];
    this.floorCrates = [];
    this.spills = [];
    this.particles = [];
    this.floats = [];
    this.combo = 0;
    this.comboTimer = 0;
    this.spawnTimer = 1.6;
    this.spillTimer = 14;
    this.regScanProgress = [0, 0];
    this.regScanActive = [false, false];
    this.regHighlight = [0, 0];

    this._initShelves();
    this._setupStarterCrates();
  }

  _emptyDayStats() {
    return {
      earned: 0,
      spent: 0,
      tips: 0,
      served: 0,
      lost: 0,
      spillsCleaned: 0,
      maxCombo: 0,
      stars: 1
    };
  }

  _createPlayer(id) {
    return {
      id,
      x: id === 0 ? 310 : 865,
      y: id === 0 ? 310 : 255,
      vx: 0,
      vy: 0,
      dirX: id === 0 ? 1 : -1,
      dirY: 0,
      walkPhase: 0,
      squash: 1,
      dashTimer: 0,
      dashCooldown: 0,
      dashDirX: 1,
      dashDirY: 0,
      slipTimer: 0,
      held: null, // null | { kind: 'crate', item: 'bread', count: 4 } | { kind: 'mop' }
      actionPrev: false,
      dashPrev: false,
      aiTimer: 0,
      aiTarget: null,
      emote: null,
      emoteTimer: 0,
      active: true
    };
  }

  _getMaxShelfCap() {
    return 6 + (this.save.upgrades.shelfCapLvl || 0) * 2;
  }

  _getCrateCap() {
    return 4 + (this.save.upgrades.shelfCapLvl || 0);
  }

  _getPlayerSpeed() {
    return BASE_SPEED + (this.save.upgrades.speedLvl || 0) * 28;
  }

  _getScanDuration() {
    return Math.max(0.24, 0.56 - (this.save.upgrades.scanLvl || 0) * 0.085);
  }

  _initShelves() {
    const cap = this._getMaxShelfCap();
    this.shelves = {};
    for (const itemId of ITEM_ORDER) {
      const startFill = itemId === 'soda' ? 4 : Math.min(cap, 4);
      this.shelves[itemId] = {
        item: itemId,
        count: startFill,
        max: cap,
        pulse: 0
      };
    }
  }

  _setupStarterCrates() {
    this.floorCrates = [];
    const cap = this._getCrateCap();
    // 3 starter free crates neatly lined on warehouse floor
    const spots = [
      { x: 228, y: 215, item: 'bread' },
      { x: 228, y: 310, item: 'milk' },
      { x: 228, y: 405, item: 'apple' }
    ];
    for (const s of spots) {
      this.floorCrates.push({
        id: this.nextId++,
        x: s.x,
        y: s.y,
        item: s.item,
        count: cap,
        bob: Math.random() * Math.PI * 2
      });
    }
  }

  loadSave(data) {
    if (!data || typeof data !== 'object') return;
    const base = defaultSave();
    this.save = {
      day: Number(data.day) || 1,
      money: Number.isFinite(Number(data.money)) ? Number(data.money) : base.money,
      totalEarned: Number(data.totalEarned) || 0,
      bestDayEarned: Number(data.bestDayEarned) || 0,
      upgrades: {
        ...base.upgrades,
        ...(data.upgrades || {})
      }
    };
  }

  resetProgress() {
    this.save = defaultSave();
    this._initShelves();
    this._setupStarterCrates();
  }

  startDay(mode = this.mode) {
    this.mode = mode;
    this.phase = 'playing';
    this.timeLeft = DAY_DURATION;
    this.elapsed = 0;
    this.rushTriggered = false;
    this.screenShake = 0;
    this.dayStats = this._emptyDayStats();
    this.combo = 0;
    this.comboTimer = 0;
    this.spawnTimer = 1.1;
    this.spillTimer = 15 + Math.random() * 6;
    this.customers = [];
    this.spills = [];
    this.particles = [];
    this.floats = [];
    this.regScanProgress = [0, 0];
    this.regScanActive = [false, false];
    this.regHighlight = [0, 0];

    this.players = [this._createPlayer(0), this._createPlayer(1)];
    if (this.mode === 'solo' && !this.partnerBotEnabled) {
      this.players[1].active = false;
    }

    if (this.save.upgrades.botUnlocked) {
      this.helperBot = {
        x: 310,
        y: 500,
        dirX: 1,
        dirY: 0,
        walkPhase: 0,
        held: null,
        taskTimer: 0,
        target: null
      };
    } else {
      this.helperBot = null;
    }

    this._initShelves();
    this._setupStarterCrates();
    // Spawn 1 welcoming customer right away so store feels alive!
    this._spawnCustomer();
  }

  buyUpgrade(upgradeId) {
    const up = UPGRADES.find((u) => u.id === upgradeId);
    if (!up) return false;
    const cost = getUpgradeCost(up, this.save.upgrades);
    if (up.type === 'bool' && this.save.upgrades[upgradeId]) return false;
    if (up.type === 'level' && (this.save.upgrades[upgradeId] || 0) >= up.max) return false;
    if (this.save.money < cost) return false;

    this.save.money -= cost;
    if (up.type === 'bool') {
      this.save.upgrades[upgradeId] = true;
    } else {
      this.save.upgrades[upgradeId] = (this.save.upgrades[upgradeId] || 0) + 1;
    }
    this._initShelves();
    this.onSfx('upgrade');
    return true;
  }

  triggerEmote(playerId, emoji) {
    const p = this.players[playerId];
    if (!p) return;
    p.emote = emoji;
    p.emoteTimer = 2.0;
    this.onSfx('pop');
  }

  _isStationUnlocked(st) {
    if (!st.lockedBy) return true;
    return Boolean(this.save.upgrades[st.lockedBy]);
  }

  _getUnlockedItems() {
    return ITEM_ORDER.filter((id) => id !== 'soda' || this.save.upgrades.sodaUnlocked);
  }

  _spawnFloat(x, y, text, color = '#fff9ed', scale = 1) {
    this.floats.push({ x, y, text, color, scale, life: 1.05, maxLife: 1.05 });
  }

  _spawnParticles(x, y, color, count = 8, speed = 110) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = speed * (0.45 + Math.random() * 0.75);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 35,
        r: 3.5 + Math.random() * 4.5,
        color,
        life: 0.42 + Math.random() * 0.28,
        maxLife: 0.7
      });
    }
  }

  getContextAction(player) {
    if (!player || !player.active) return null;

    // 1. Check nearby register if customer is waiting at head of queue
    for (const st of STATIONS) {
      if (st.kind !== 'register' || !this._isStationUnlocked(st)) continue;
      const opSpot = REGISTER_OPERATOR_SPOTS[st.regIndex];
      const nearOp = dist(player.x, player.y, opSpot.x, opSpot.y) < 74;
      if (nearOp && this._getFrontCustomer(st.regIndex)) {
        if (!player.held) {
          return { kind: 'scan', label: 'SCAN!', icon: '🧾', targetId: st.id, regIndex: st.regIndex };
        }
        return { kind: 'drop', label: 'TARUH', icon: '⬇️', targetId: 'floor' };
      }
    }

    // 2. Check nearby spill
    let nearestSpill = null;
    let bestSpillD = 68;
    for (const sp of this.spills) {
      const d = dist(player.x, player.y, sp.x, sp.y);
      if (d < bestSpillD) {
        bestSpillD = d;
        nearestSpill = sp;
      }
    }
    if (nearestSpill) {
      if (!player.held || player.held.kind === 'mop') {
        return { kind: 'mop', label: 'PEL!', icon: '🧹', targetId: nearestSpill.id };
      }
    }

    // 3. Find nearest station within reach
    let nearestSt = null;
    let bestStD = 62;
    for (const st of STATIONS) {
      if (!this._isStationUnlocked(st)) continue;
      const d = distToRect(player.x, player.y, st);
      if (d < bestStD) {
        bestStD = d;
        nearestSt = st;
      }
    }

    if (nearestSt) {
      if (nearestSt.kind === 'shelf') {
        const shelf = this.shelves[nearestSt.item];
        if (player.held && player.held.kind === 'crate' && player.held.item === nearestSt.item && shelf.count < shelf.max) {
          return { kind: 'restock', label: 'ISI RAK', icon: '⬆️', targetId: nearestSt.id };
        }
      } else if (nearestSt.kind === 'pallet') {
        if (!player.held) {
          const def = ITEMS[nearestSt.item];
          return { kind: 'take_pallet', label: `${def.name} -$${def.cost}`, icon: '📦', targetId: nearestSt.id };
        }
      } else if (nearestSt.kind === 'mop') {
        if (!player.held) {
          return { kind: 'take_mop', label: 'AMBIL PEL', icon: '🧹', targetId: nearestSt.id };
        }
        if (player.held.kind === 'mop') {
          return { kind: 'return_mop', label: 'SIMPAN', icon: '🧹', targetId: nearestSt.id };
        }
      } else if (nearestSt.kind === 'trash') {
        if (player.held && player.held.kind === 'crate') {
          return { kind: 'trash', label: 'BUANG', icon: '🗑️', targetId: nearestSt.id };
        }
      }
    }

    // 4. Nearby floor crate
    if (!player.held) {
      let nearestCrate = null;
      let bestCD = 58;
      for (const cr of this.floorCrates) {
        const d = dist(player.x, player.y, cr.x, cr.y);
        if (d < bestCD) {
          bestCD = d;
          nearestCrate = cr;
        }
      }
      if (nearestCrate) {
        return { kind: 'take_crate', label: `AMBIL`, icon: '📦', targetId: nearestCrate.id };
      }
    }

    // 5. Holding something? Can always drop cleanly onto floor
    if (player.held) {
      if (player.held.kind === 'mop') {
        return { kind: 'drop_mop', label: 'TARUH', icon: '⬇️', targetId: 'floor' };
      }
      return { kind: 'drop', label: 'TARUH', icon: '⬇️', targetId: 'floor' };
    }

    return null;
  }

  _getFrontCustomer(regIndex) {
    let best = null;
    for (const c of this.customers) {
      if (c.state === 'queue' && c.regIndex === regIndex && c.queueIdx === 0) {
        best = c;
        break;
      }
    }
    return best;
  }

  _getQueueCount(regIndex) {
    return this.customers.filter((c) => c.state === 'queue' && c.regIndex === regIndex).length;
  }

  _pickRegister() {
    if (!this.save.upgrades.secondRegUnlocked) return 0;
    const c0 = this._getQueueCount(0);
    const c1 = this._getQueueCount(1);
    return c1 < c0 ? 1 : 0;
  }

  _spawnCustomer() {
    const unlocked = this._getUnlockedItems();
    const isRush = this.timeLeft <= RUSH_START_REMAINING;
    const maxCustomers = (this.save.upgrades.secondRegUnlocked ? 9 : 6) + (isRush ? 2 : 0);
    if (this.customers.length >= maxCustomers) return;

    const itemCount = isRush
      ? 2 + Math.floor(Math.random() * 2)
      : 1 + Math.floor(Math.random() * (this.save.day >= 2 ? 3 : 2));

    const wantList = [];
    for (let i = 0; i < itemCount; i++) {
      wantList.push(unlocked[Math.floor(Math.random() * unlocked.length)]);
    }

    const palette = CUSTOMER_PALETTES[Math.floor(Math.random() * CUSTOMER_PALETTES.length)];
    const firstItem = wantList[0];
    const shelfSt = STATIONS.find((s) => s.kind === 'shelf' && s.item === firstItem);

    this.customers.push({
      id: this.nextId++,
      x: ENTRANCE.x + (Math.random() - 0.5) * 44,
      y: ENTRANCE.y + 38,
      dirX: 0,
      dirY: -1,
      walkPhase: Math.random() * 6,
      palette,
      wantList,
      basket: [],
      currentItem: firstItem,
      targetX: shelfSt ? shelfSt.x + (Math.random() - 0.5) * 60 : 600,
      targetY: shelfSt ? shelfSt.y + shelfSt.h / 2 + 28 : 300,
      state: 'shopping', // 'shopping' | 'queue' | 'leaving' | 'angry_leaving'
      regIndex: -1,
      queueIdx: 0,
      shopTimer: 0.75 + Math.random() * 0.4,
      patience: 1, // 0..1
      maxPatience: isRush ? 28 : 34,
      scanLeft: 0,
      bob: Math.random() * Math.PI * 2,
      happyBounce: 0
    });
  }

  _spawnSpill() {
    if (this.spills.length >= 3) return;
    const spots = [
      { x: 350 + Math.random() * 110, y: 315 + Math.random() * 60 },
      { x: 560 + Math.random() * 90, y: 325 + Math.random() * 60 },
      { x: 830 + Math.random() * 70, y: 330 + Math.random() * 90 },
      { x: 580 + Math.random() * 120, y: 540 + Math.random() * 55 }
    ];
    const pick = spots[Math.floor(Math.random() * spots.length)];
    const color = Math.random() < 0.5 ? '#80d8f7' : '#ffb36b';
    this.spills.push({
      id: this.nextId++,
      x: pick.x,
      y: pick.y,
      r: 26,
      progress: 0,
      color
    });
    this._spawnFloat(pick.x, pick.y - 24, 'Tumpah!', '#ff6b4a', 0.85);
  }

  _handleActionPress(player, dt) {
    const ctx = this.getContextAction(player);
    if (!ctx) return;

    if (ctx.kind === 'take_pallet') {
      const st = STATIONS.find((s) => s.id === ctx.targetId);
      const def = ITEMS[st.item];
      const cost = def.cost;
      const actualCost = Math.min(this.save.money, cost);
      this.save.money = Math.max(0, this.save.money - actualCost);
      this.dayStats.spent += actualCost;
      player.held = { kind: 'crate', item: st.item, count: this._getCrateCap() };
      player.squash = 1.24;
      this.onSfx('pop');
      this._spawnFloat(st.x, st.y - 36, actualCost > 0 ? `-$${actualCost}` : 'GRATIS!', '#ff8b60', 0.9);
      this._spawnParticles(player.x, player.y - 10, def.color, 6, 85);
      return;
    }

    if (ctx.kind === 'take_crate') {
      const idx = this.floorCrates.findIndex((c) => c.id === ctx.targetId);
      if (idx !== -1) {
        const cr = this.floorCrates.splice(idx, 1)[0];
        player.held = { kind: 'crate', item: cr.item, count: cr.count };
        player.squash = 1.2;
        this.onSfx('pop');
      }
      return;
    }

    if (ctx.kind === 'restock') {
      const st = STATIONS.find((s) => s.id === ctx.targetId);
      const shelf = this.shelves[st.item];
      const space = shelf.max - shelf.count;
      const give = Math.min(space, player.held.count);
      if (give > 0) {
        shelf.count += give;
        shelf.pulse = 1.0;
        player.held.count -= give;
        player.squash = 1.22;
        this.onSfx('restock');
        this._spawnParticles(st.x, st.y - 12, ITEMS[st.item].color, 8, 95);
        this._spawnFloat(st.x, st.y - 42, `+${give} ${ITEMS[st.item].name}`, '#3ec7a7', 0.95);
        if (player.held.count <= 0) {
          player.held = null;
        }
      }
      return;
    }

    if (ctx.kind === 'take_mop') {
      player.held = { kind: 'mop' };
      player.squash = 1.18;
      this.onSfx('pop');
      return;
    }

    if (ctx.kind === 'return_mop' || ctx.kind === 'drop_mop') {
      player.held = null;
      this.onSfx('drop');
      return;
    }

    if (ctx.kind === 'trash') {
      player.held = null;
      player.squash = 0.85;
      this.onSfx('drop');
      this._spawnParticles(player.x, player.y, '#8d8d8d', 6, 70);
      return;
    }

    if (ctx.kind === 'drop') {
      if (player.held && player.held.kind === 'crate') {
        const dropX = clamp(player.x + player.dirX * 30, WALL_BOUNDS.left + 26, WALL_BOUNDS.right - 26);
        const dropY = clamp(player.y + player.dirY * 30, WALL_BOUNDS.top + 26, WALL_BOUNDS.bottom - 26);
        this.floorCrates.push({
          id: this.nextId++,
          x: dropX,
          y: dropY,
          item: player.held.item,
          count: player.held.count,
          bob: 0
        });
        player.held = null;
        player.squash = 0.86;
        this.onSfx('drop');
      }
      return;
    }

    if (ctx.kind === 'mop') {
      this._scrubSpill(ctx.targetId, player, player.held && player.held.kind === 'mop' ? 0.55 : 0.28);
      return;
    }

    if (ctx.kind === 'scan') {
      // Initial tap gives a crisp progress bump; holding keeps scanning!
      this._advanceScan(ctx.regIndex, dt + 0.14);
    }
  }

  _scrubSpill(spillId, player, amount) {
    const idx = this.spills.findIndex((s) => s.id === spillId);
    if (idx === -1) return;
    const sp = this.spills[idx];
    sp.progress += amount;
    this.onSfx('mop');
    this._spawnParticles(sp.x, sp.y, '#ffffff', 4, 65);
    if (sp.progress >= 1) {
      this.spills.splice(idx, 1);
      this.dayStats.spillsCleaned += 1;
      const bonus = 5;
      this.save.money += bonus;
      this.dayStats.earned += bonus;
      this.dayStats.tips += bonus;
      this._spawnFloat(sp.x, sp.y - 22, `+$${bonus} Bersih!`, '#3ec7a7', 0.95);
      this._spawnParticles(sp.x, sp.y, '#7be3f6', 10, 120);
    }
  }

  _advanceScan(regIndex, dt) {
    const c = this._getFrontCustomer(regIndex);
    if (!c) {
      this.regScanProgress[regIndex] = 0;
      return;
    }
    this.regScanActive[regIndex] = true;
    this.regHighlight[regIndex] = 0.25;
    const scanDur = this._getScanDuration();
    this.regScanProgress[regIndex] += dt / scanDur;

    if (this.regScanProgress[regIndex] >= 1) {
      this.regScanProgress[regIndex] = 0;
      const scannedItem = c.basket.shift();
      this.onSfx('beep');
      const regSt = STATIONS.find((s) => s.kind === 'register' && s.regIndex === regIndex);
      if (scannedItem) {
        this._spawnParticles(regSt.x, regSt.y - 20, ITEMS[scannedItem].color, 5, 75);
      }

      if (c.basket.length <= 0) {
        // Complete checkout!
        const itemsVal = c.wantList.reduce((acc, id) => acc + ITEMS[id].price, 0);
        this.combo += 1;
        this.comboTimer = 11;
        if (this.combo > this.dayStats.maxCombo) this.dayStats.maxCombo = this.combo;

        const rushBonus = this.timeLeft <= RUSH_START_REMAINING ? Math.round(itemsVal * 0.25) : 0;
        const speedTip = c.patience > 0.5 ? Math.round(itemsVal * 0.2) : 0;
        const comboBonus = this.combo >= 3 ? Math.min(18, (this.combo - 2) * 3) : 0;
        const total = itemsVal + rushBonus + speedTip + comboBonus;

        this.save.money += total;
        this.save.totalEarned += total;
        this.dayStats.earned += total;
        this.dayStats.tips += rushBonus + speedTip + comboBonus;
        this.dayStats.served += 1;

        c.state = 'leaving';
        c.targetX = ENTRANCE.x;
        c.targetY = ENTRANCE.y + 52;
        c.happyBounce = 1.0;

        this._reindexQueue(regIndex);
        this.onSfx('cash');
        this.screenShake = Math.max(this.screenShake, 0.14);
        this._spawnParticles(regSt.x, regSt.y - 24, '#ffd452', 14, 150);
        const label = this.combo >= 3 ? `+$${total}  x${this.combo}!` : `+$${total}`;
        this._spawnFloat(regSt.x, regSt.y - 48, label, '#ffd452', this.combo >= 3 ? 1.25 : 1.08);
      }
    }
  }

  _reindexQueue(regIndex) {
    const q = this.customers
      .filter((c) => c.state === 'queue' && c.regIndex === regIndex)
      .sort((a, b) => a.queueIdx - b.queueIdx);
    const spots = REGISTER_QUEUE_SPOTS[regIndex];
    q.forEach((c, idx) => {
      c.queueIdx = idx;
      const sp = spots[Math.min(idx, spots.length - 1)];
      c.targetX = sp.x;
      c.targetY = sp.y;
    });
  }

  _computeAiInput(player, dt) {
    // Cozy helpful AI partner for Solo mode!
    const input = { mx: 0, my: 0, action: false, dash: false };
    player.aiTimer -= dt;

    // Determine best helpful task
    let tx = 860;
    let ty = 225;
    let wantAction = false;

    const front0 = this._getFrontCustomer(0);
    const front1 = this.save.upgrades.secondRegUnlocked ? this._getFrontCustomer(1) : null;
    const p0NearReg = dist(this.players[0].x, this.players[0].y, REGISTER_OPERATOR_SPOTS[0].x, REGISTER_OPERATOR_SPOTS[0].y) < 110;

    // 1. If holding crate, bring to matching shelf
    if (player.held && player.held.kind === 'crate') {
      const shelf = STATIONS.find((s) => s.kind === 'shelf' && s.item === player.held.item);
      if (shelf) {
        tx = shelf.x;
        ty = shelf.y + shelf.h / 2 + 24;
        if (this.shelves[shelf.item].count >= this.shelves[shelf.item].max) {
          // Drop crate near delivery pad if shelf full
          tx = 260;
          ty = 260;
          if (dist(player.x, player.y, tx, ty) < 40) wantAction = true;
        } else if (distToRect(player.x, player.y, shelf) < 52) {
          wantAction = true;
        }
      }
    } else if (player.held && player.held.kind === 'mop') {
      // Clean spills if any
      if (this.spills.length > 0) {
        const sp = this.spills[0];
        tx = sp.x;
        ty = sp.y;
        if (dist(player.x, player.y, sp.x, sp.y) < 52) wantAction = true;
      } else {
        tx = 256;
        ty = 550;
        if (dist(player.x, player.y, 256, 586) < 62) wantAction = true;
      }
    } else {
      // Empty hands — prioritize low shelf, spill, or waiting register if P1 is busy
      const unlocked = this._getUnlockedItems();
      let lowItem = null;
      let lowCount = 999;
      for (const id of unlocked) {
        if (this.shelves[id].count < lowCount) {
          lowCount = this.shelves[id].count;
          lowItem = id;
        }
      }

      if (front1 && front1.patience < 0.85) {
        tx = REGISTER_OPERATOR_SPOTS[1].x;
        ty = REGISTER_OPERATOR_SPOTS[1].y;
        if (dist(player.x, player.y, tx, ty) < 54) wantAction = true;
      } else if (front0 && !p0NearReg && front0.patience < 0.8) {
        tx = REGISTER_OPERATOR_SPOTS[0].x;
        ty = REGISTER_OPERATOR_SPOTS[0].y;
        if (dist(player.x, player.y, tx, ty) < 54) wantAction = true;
      } else if (this.spills.length > 0) {
        tx = this.spills[0].x;
        ty = this.spills[0].y;
        if (dist(player.x, player.y, tx, ty) < 50) wantAction = true;
      } else if (lowItem && lowCount <= 3) {
        // Check floor crate first
        const floorCr = this.floorCrates.find((c) => c.item === lowItem);
        if (floorCr) {
          tx = floorCr.x;
          ty = floorCr.y;
          if (dist(player.x, player.y, tx, ty) < 46) wantAction = true;
        } else {
          const pal = STATIONS.find((s) => s.kind === 'pallet' && s.item === lowItem);
          tx = pal.x + pal.w / 2 + 28;
          ty = pal.y;
          if (distToRect(player.x, player.y, pal) < 52) wantAction = true;
        }
      } else if (front0 && !p0NearReg) {
        tx = REGISTER_OPERATOR_SPOTS[0].x;
        ty = REGISTER_OPERATOR_SPOTS[0].y;
        if (dist(player.x, player.y, tx, ty) < 54) wantAction = true;
      } else {
        tx = 860;
        ty = 260;
      }
    }

    const dx = tx - player.x;
    const dy = ty - player.y;
    const d = Math.hypot(dx, dy);
    if (d > 18) {
      input.mx = (dx / d) * 0.72; // Relaxed partner speed so player stays the hero!
      input.my = (dy / d) * 0.72;
    }
    input.action = wantAction;
    return input;
  }

  _updatePlayer(player, input, dt) {
    if (!player.active) return;

    player.squash += (1 - player.squash) * Math.min(1, dt * 12);
    if (player.emoteTimer > 0) {
      player.emoteTimer = Math.max(0, player.emoteTimer - dt);
      if (player.emoteTimer <= 0) player.emote = null;
    }
    if (player.dashCooldown > 0) player.dashCooldown = Math.max(0, player.dashCooldown - dt);
    if (player.slipTimer > 0) player.slipTimer = Math.max(0, player.slipTimer - dt);

    let mx = clamp(input.mx || 0, -1, 1);
    let my = clamp(input.my || 0, -1, 1);
    const mag = Math.hypot(mx, my);
    if (mag > 1) {
      mx /= mag;
      my /= mag;
    }
    if (mag > 0.12) {
      player.dirX = mx / mag;
      player.dirY = my / mag;
    }

    // Dash trigger
    const dashJust = Boolean(input.dash) && !player.dashPrev;
    player.dashPrev = Boolean(input.dash);
    if (dashJust && player.dashCooldown <= 0 && player.slipTimer <= 0) {
      player.dashTimer = DASH_DURATION;
      player.dashCooldown = DASH_COOLDOWN;
      player.dashDirX = mag > 0.12 ? mx / mag : player.dirX;
      player.dashDirY = mag > 0.12 ? my / mag : player.dirY;
      player.squash = 1.28;
      this.onSfx('dash');
      this._spawnParticles(player.x, player.y + 14, '#fff4de', 6, 70);
    }

    // Check if walking on a spill
    let onSpill = false;
    for (const sp of this.spills) {
      if (dist(player.x, player.y + 12, sp.x, sp.y) < sp.r + 8) {
        onSpill = true;
        break;
      }
    }

    const baseSpd = this._getPlayerSpeed();
    const carryMult = player.held && player.held.kind === 'crate' ? 0.9 : 1.0;
    const spillMult = onSpill && !(player.held && player.held.kind === 'mop') ? 0.56 : 1.0;

    if (onSpill && player.dashTimer > 0 && player.slipTimer <= 0 && !(player.held && player.held.kind === 'mop')) {
      player.slipTimer = 0.45;
      player.dashTimer = 0;
      this.onSfx('slip');
      this._spawnFloat(player.x, player.y - 34, 'Licin!', '#6ec4f2', 0.9);
    }

    if (player.dashTimer > 0) {
      player.dashTimer = Math.max(0, player.dashTimer - dt);
      player.vx = player.dashDirX * DASH_SPEED;
      player.vy = player.dashDirY * DASH_SPEED;
    } else if (player.slipTimer > 0) {
      player.vx *= 0.9;
      player.vy *= 0.9;
    } else {
      player.vx = mx * baseSpd * carryMult * spillMult;
      player.vy = my * baseSpd * carryMult * spillMult;
    }

    player.x += player.vx * dt;
    player.y += player.vy * dt;

    if (Math.hypot(player.vx, player.vy) > 25) {
      player.walkPhase += dt * (player.dashTimer > 0 ? 18 : 11.5);
    }

    // Collisions with walls
    player.x = clamp(player.x, WALL_BOUNDS.left + PLAYER_RADIUS, WALL_BOUNDS.right - PLAYER_RADIUS);
    player.y = clamp(player.y, WALL_BOUNDS.top + PLAYER_RADIUS, WALL_BOUNDS.bottom - PLAYER_RADIUS);

    // Collisions with stations
    for (const st of STATIONS) {
      resolveCircleRect(player, PLAYER_RADIUS, st);
    }

    // Collisions with plants
    for (const pl of PLANTS) {
      const d = dist(player.x, player.y, pl.x, pl.y);
      const minD = PLAYER_RADIUS + pl.r;
      if (d < minD && d > 0.001) {
        player.x += ((player.x - pl.x) / d) * (minD - d);
        player.y += ((player.y - pl.y) / d) * (minD - d);
      }
    }

    // Action button (press edge OR hold for scan/mop)
    const actionDown = Boolean(input.action);
    const actionJust = actionDown && !player.actionPrev;
    player.actionPrev = actionDown;

    if (actionJust) {
      this._handleActionPress(player, dt);
    } else if (actionDown) {
      const ctx = this.getContextAction(player);
      if (ctx && ctx.kind === 'scan') {
        this._advanceScan(ctx.regIndex, dt);
      } else if (ctx && ctx.kind === 'mop') {
        const rate = player.held && player.held.kind === 'mop' ? 1.55 : 0.7;
        this._scrubSpill(ctx.targetId, player, rate * dt);
      }
    }
  }

  _updateHelperBot(dt) {
    const bot = this.helperBot;
    if (!bot) return;
    let tx = 310;
    let ty = 490;

    if (bot.held && bot.held.kind === 'crate') {
      const sh = STATIONS.find((s) => s.kind === 'shelf' && s.item === bot.held.item);
      tx = sh.x;
      ty = sh.y + sh.h / 2 + 24;
      if (distToRect(bot.x, bot.y, sh) < 46) {
        const shelf = this.shelves[sh.item];
        const give = Math.min(shelf.max - shelf.count, bot.held.count);
        if (give > 0) {
          shelf.count += give;
          shelf.pulse = 1;
          this._spawnParticles(sh.x, sh.y - 12, ITEMS[sh.item].color, 5, 70);
        }
        bot.held = null;
      }
    } else {
      const unlocked = this._getUnlockedItems();
      const needy = unlocked
        .map((id) => ({ id, count: this.shelves[id].count, max: this.shelves[id].max }))
        .sort((a, b) => a.count / a.max - b.count / b.max)[0];

      if (this.spills.length > 0) {
        const sp = this.spills[0];
        tx = sp.x;
        ty = sp.y;
        if (dist(bot.x, bot.y, sp.x, sp.y) < 34) {
          sp.progress += dt * 0.9;
          if (sp.progress >= 1) {
            this.spills.shift();
            this._spawnParticles(sp.x, sp.y, '#7be3f6', 8, 90);
          }
        }
      } else if (needy && needy.count < needy.max - 1) {
        const pal = STATIONS.find((s) => s.kind === 'pallet' && s.item === needy.id);
        tx = pal.x + pal.w / 2 + 22;
        ty = pal.y;
        if (distToRect(bot.x, bot.y, pal) < 44) {
          bot.held = { kind: 'crate', item: needy.id, count: 3 };
        }
      }
    }

    const dx = tx - bot.x;
    const dy = ty - bot.y;
    const d = Math.hypot(dx, dy);
    if (d > 10) {
      const spd = 155;
      bot.x += (dx / d) * spd * dt;
      bot.y += (dy / d) * spd * dt;
      bot.dirX = dx / d;
      bot.dirY = dy / d;
      bot.walkPhase += dt * 10;
    }
  }

  _updateCustomers(dt) {
    const toRemove = [];
    for (const c of this.customers) {
      c.bob += dt * 4.5;
      if (c.happyBounce > 0) c.happyBounce = Math.max(0, c.happyBounce - dt * 2.5);

      const dx = c.targetX - c.x;
      const dy = c.targetY - c.y;
      const d = Math.hypot(dx, dy);
      const speed = c.state === 'angry_leaving' ? 195 : c.state === 'leaving' ? 165 : 132;

      if (d > 6) {
        c.x += (dx / d) * speed * dt;
        c.y += (dy / d) * speed * dt;
        c.dirX = dx / d;
        c.dirY = dy / d;
        c.walkPhase += dt * 9;
      }

      if (c.state === 'shopping' && d <= 14) {
        c.shopTimer -= dt;
        if (c.shopTimer <= 0) {
          const shelf = this.shelves[c.currentItem];
          if (shelf && shelf.count > 0) {
            shelf.count -= 1;
            shelf.pulse = 0.7;
            c.basket.push(c.currentItem);
            const nextIdx = c.basket.length;
            if (nextIdx < c.wantList.length) {
              c.currentItem = c.wantList[nextIdx];
              const nextSt = STATIONS.find((s) => s.kind === 'shelf' && s.item === c.currentItem);
              c.targetX = nextSt.x + (Math.random() - 0.5) * 60;
              c.targetY = nextSt.y + nextSt.h / 2 + 28;
              c.shopTimer = 0.6 + Math.random() * 0.35;
            } else {
              // Go queue at register!
              const regIdx = this._pickRegister();
              const qIdx = this._getQueueCount(regIdx);
              c.state = 'queue';
              c.regIndex = regIdx;
              c.queueIdx = qIdx;
              const spots = REGISTER_QUEUE_SPOTS[regIdx];
              const sp = spots[Math.min(qIdx, spots.length - 1)];
              c.targetX = sp.x;
              c.targetY = sp.y;
              c.patience = 1;
            }
          } else {
            // Shelf empty! Lose patience gently while waiting
            c.patience -= dt / 12;
            c.shopTimer = 0.35;
            if (c.patience <= 0) {
              this._customerLeaveAngry(c);
            }
          }
        }
      } else if (c.state === 'queue') {
        const drainMult = c.queueIdx === 0 ? 1.0 : 0.72;
        c.patience -= (dt / c.maxPatience) * drainMult;
        if (c.patience <= 0) {
          this._customerLeaveAngry(c);
        }
      } else if ((c.state === 'leaving' || c.state === 'angry_leaving') && d <= 16) {
        toRemove.push(c.id);
      }
    }

    if (toRemove.length > 0) {
      this.customers = this.customers.filter((c) => !toRemove.includes(c.id));
    }
  }

  _customerLeaveAngry(c) {
    const oldReg = c.regIndex;
    c.state = 'angry_leaving';
    c.regIndex = -1;
    c.targetX = ENTRANCE.x;
    c.targetY = ENTRANCE.y + 52;
    this.dayStats.lost += 1;
    this.combo = 0;
    this.comboTimer = 0;
    if (oldReg >= 0) this._reindexQueue(oldReg);
    this.onSfx('angry');
    this.screenShake = Math.max(this.screenShake, 0.22);
    this._spawnFloat(c.x, c.y - 40, 'Pergi :(', '#ff5e4d', 1.0);
  }

  update(dt, inputs = [{ mx: 0, my: 0, action: false, dash: false }, { mx: 0, my: 0, action: false, dash: false }]) {
    const safeDt = Math.min(dt, 0.05);
    this.elapsed += safeDt;

    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - safeDt * 1.4);

    // Animate particles & floats in all phases
    this.particles = this.particles.filter((p) => {
      p.life -= safeDt;
      p.x += p.vx * safeDt;
      p.y += p.vy * safeDt;
      p.vy += 260 * safeDt;
      return p.life > 0;
    });
    this.floats = this.floats.filter((f) => {
      f.life -= safeDt;
      f.y -= 42 * safeDt;
      return f.life > 0;
    });

    for (const id of ITEM_ORDER) {
      if (this.shelves[id].pulse > 0) this.shelves[id].pulse = Math.max(0, this.shelves[id].pulse - safeDt * 3);
    }
    this.regHighlight[0] = Math.max(0, this.regHighlight[0] - safeDt);
    this.regHighlight[1] = Math.max(0, this.regHighlight[1] - safeDt);

    if (this.phase !== 'playing') return;

    this.timeLeft = Math.max(0, this.timeLeft - safeDt);
    if (!this.rushTriggered && this.timeLeft <= RUSH_START_REMAINING) {
      this.rushTriggered = true;
      this.screenShake = 0.28;
      this.onSfx('rushBell');
      this.onRushStart();
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= safeDt;
      if (this.comboTimer <= 0) this.combo = 0;
    }

    // Reset scan active flags
    this.regScanActive = [false, false];

    // Update players
    this._updatePlayer(this.players[0], inputs[0] || {}, safeDt);
    if (this.mode === 'solo' && this.partnerBotEnabled) {
      const aiInput = this._computeAiInput(this.players[1], safeDt);
      this._updatePlayer(this.players[1], aiInput, safeDt);
    } else if (this.mode !== 'solo') {
      this._updatePlayer(this.players[1], inputs[1] || {}, safeDt);
    }

    this._updateHelperBot(safeDt);

    // Spawn customers
    this.spawnTimer -= safeDt;
    if (this.spawnTimer <= 0) {
      this._spawnCustomer();
      const isRush = this.timeLeft <= RUSH_START_REMAINING;
      const baseInterval = Math.max(3.1, 6.2 - (this.save.day - 1) * 0.35);
      this.spawnTimer = isRush ? baseInterval * 0.56 : baseInterval;
    }

    // Periodic gentle spill
    this.spillTimer -= safeDt;
    if (this.spillTimer <= 0) {
      this._spawnSpill();
      this.spillTimer = this.timeLeft <= RUSH_START_REMAINING ? 13 : 20;
    }

    this._updateCustomers(safeDt);

    // Softly bump players apart so they feel physical & cute
    if (this.players[0].active && this.players[1].active) {
      const dx = this.players[1].x - this.players[0].x;
      const dy = this.players[1].y - this.players[0].y;
      const d = Math.hypot(dx, dy);
      const minD = PLAYER_RADIUS * 1.85;
      if (d < minD && d > 0.001) {
        const push = (minD - d) * 0.5;
        this.players[0].x -= (dx / d) * push;
        this.players[0].y -= (dy / d) * push;
        this.players[1].x += (dx / d) * push;
        this.players[1].y += (dy / d) * push;
      }
    }

    // End of day?
    if (this.timeLeft <= 0) {
      this.phase = 'summary';
      const target1 = 55 + (this.save.day - 1) * 20;
      const target2 = 105 + (this.save.day - 1) * 32;
      const target3 = 165 + (this.save.day - 1) * 45;
      let stars = 1;
      if (this.dayStats.earned >= target3 && this.dayStats.lost <= 1) stars = 3;
      else if (this.dayStats.earned >= target2) stars = 2;
      else if (this.dayStats.earned >= target1) stars = 1;
      this.dayStats.stars = stars;
      if (this.dayStats.earned > this.save.bestDayEarned) {
        this.save.bestDayEarned = this.dayStats.earned;
      }
      this.save.day += 1;
      this.onSfx('dayEnd');
      this.onDayEnd(this.dayStats);
    }
  }

  // Compact snapshot for Online WebSocket sync
  getSnapshot() {
    return {
      phase: this.phase,
      timeLeft: Number(this.timeLeft.toFixed(2)),
      rushTriggered: this.rushTriggered,
      combo: this.combo,
      save: this.save,
      dayStats: this.dayStats,
      shelves: this.shelves,
      regScanProgress: this.regScanProgress,
      players: this.players.map((p) => ({
        id: p.id,
        x: Math.round(p.x * 10) / 10,
        y: Math.round(p.y * 10) / 10,
        dirX: Math.round(p.dirX * 100) / 100,
        dirY: Math.round(p.dirY * 100) / 100,
        walkPhase: Number(p.walkPhase.toFixed(2)),
        squash: Number(p.squash.toFixed(2)),
        held: p.held,
        emote: p.emote,
        emoteTimer: Number(p.emoteTimer.toFixed(2)),
        dashTimer: Number(p.dashTimer.toFixed(2)),
        slipTimer: Number(p.slipTimer.toFixed(2)),
        active: p.active
      })),
      helperBot: this.helperBot
        ? {
            x: Math.round(this.helperBot.x),
            y: Math.round(this.helperBot.y),
            dirX: this.helperBot.dirX,
            dirY: this.helperBot.dirY,
            walkPhase: Number(this.helperBot.walkPhase.toFixed(2)),
            held: this.helperBot.held
          }
        : null,
      customers: this.customers.map((c) => ({
        id: c.id,
        x: Math.round(c.x * 10) / 10,
        y: Math.round(c.y * 10) / 10,
        dirX: c.dirX,
        dirY: c.dirY,
        walkPhase: Number(c.walkPhase.toFixed(2)),
        palette: c.palette,
        wantList: c.wantList,
        basket: c.basket,
        currentItem: c.currentItem,
        state: c.state,
        regIndex: c.regIndex,
        queueIdx: c.queueIdx,
        patience: Number(c.patience.toFixed(2)),
        happyBounce: Number(c.happyBounce.toFixed(2))
      })),
      floorCrates: this.floorCrates.map((cr) => ({
        id: cr.id,
        x: Math.round(cr.x),
        y: Math.round(cr.y),
        item: cr.item,
        count: cr.count
      })),
      spills: this.spills.map((sp) => ({
        id: sp.id,
        x: Math.round(sp.x),
        y: Math.round(sp.y),
        r: sp.r,
        progress: Number(sp.progress.toFixed(2)),
        color: sp.color
      }))
    };
  }

  applySnapshot(snap) {
    if (!snap) return;
    const prevPhase = this.phase;
    const prevEarned = this.dayStats.earned;
    const prevRush = this.rushTriggered;

    this.phase = snap.phase;
    this.timeLeft = snap.timeLeft;
    this.rushTriggered = snap.rushTriggered;
    this.combo = snap.combo;
    this.save = snap.save;
    this.dayStats = snap.dayStats;
    this.shelves = snap.shelves;
    this.regScanProgress = snap.regScanProgress;
    this.helperBot = snap.helperBot;
    this.floorCrates = snap.floorCrates;
    this.spills = snap.spills;

    // Trigger tasteful client-side sound/vfx feedback on state transitions
    if (snap.rushTriggered && !prevRush) {
      this.onSfx('rushBell');
      this.onRushStart();
    }
    if (snap.dayStats.earned > prevEarned) {
      this.onSfx('cash');
    }
    if (snap.phase === 'summary' && prevPhase === 'playing') {
      this.onSfx('dayEnd');
      this.onDayEnd(snap.dayStats);
    }

    // Smooth interpolate players & customers
    snap.players.forEach((sp, i) => {
      const p = this.players[i];
      if (!p) return;
      p.x += (sp.x - p.x) * 0.55;
      p.y += (sp.y - p.y) * 0.55;
      p.dirX = sp.dirX;
      p.dirY = sp.dirY;
      p.walkPhase = sp.walkPhase;
      p.squash = sp.squash;
      p.held = sp.held;
      p.emote = sp.emote;
      p.emoteTimer = sp.emoteTimer;
      p.dashTimer = sp.dashTimer;
      p.slipTimer = sp.slipTimer;
      p.active = sp.active;
    });

    this.customers = snap.customers;
  }
}
