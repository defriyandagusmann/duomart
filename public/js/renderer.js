import {
  WORLD_W,
  WORLD_H,
  COLORS,
  WALL_BOUNDS,
  ENTRANCE,
  STATIONS,
  PLANTS,
  REGISTER_OPERATOR_SPOTS,
  REGISTER_QUEUE_SPOTS,
  ITEMS,
  PLAYER_SKINS,
  RUSH_START_REMAINING
} from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = 1;
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.resize();
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const w = Math.max(320, rect.width);
    const h = Math.max(200, rect.height);
    this.canvas.width = Math.floor(w * this.dpr);
    this.canvas.height = Math.floor(h * this.dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;

    // Fit 16:9 world crisply inside viewport (cover slightly or contain seamlessly)
    const sx = w / WORLD_W;
    const sy = h / WORLD_H;
    this.scale = Math.min(sx, sy);
    this.offsetX = (w - WORLD_W * this.scale) * 0.5;
    this.offsetY = (h - WORLD_H * this.scale) * 0.5;
  }

  _drawItemIcon(ctx, itemId, x, y, s = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = COLORS.outline;

    if (itemId === 'bread') {
      // Golden chunky baguette/croissant loaf
      ctx.fillStyle = '#e89d3e';
      ctx.beginPath();
      ctx.ellipse(0, 1, 13, 8.5, -0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffd996';
      ctx.beginPath();
      ctx.ellipse(-2, -1.5, 7, 3.5, -0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#9e5d1e';
      ctx.lineWidth = 1.8;
      for (const ox of [-5, 0, 5]) {
        ctx.beginPath();
        ctx.moveTo(ox - 2, -4);
        ctx.lineTo(ox + 2, 1);
        ctx.stroke();
      }
    } else if (itemId === 'milk') {
      // Cute gable-top milk carton
      ctx.fillStyle = '#ffffff';
      roundRect(ctx, -9, -8, 18, 20, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#6ec4f2';
      ctx.fillRect(-8, -1, 16, 8);
      ctx.fillStyle = '#4daee3';
      ctx.beginPath();
      ctx.moveTo(-9, -8);
      ctx.lineTo(0, -14);
      ctx.lineTo(9, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 3, 2.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (itemId === 'apple') {
      // Glossy red apple with green leaf
      ctx.fillStyle = '#eb5244';
      ctx.beginPath();
      ctx.arc(-3.5, 2, 7.5, 0, Math.PI * 2);
      ctx.arc(3.5, 2, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Erase seam inside
      ctx.fillStyle = '#eb5244';
      ctx.beginPath();
      ctx.ellipse(0, 2, 7, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Shine
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.ellipse(-4.5, -1, 2.5, 4, -0.3, 0, Math.PI * 2);
      ctx.fill();
      // Stem & leaf
      ctx.strokeStyle = COLORS.outline;
      ctx.beginPath();
      ctx.moveTo(0, -5);
      ctx.lineTo(1, -10);
      ctx.stroke();
      ctx.fillStyle = '#63b84d';
      ctx.beginPath();
      ctx.ellipse(5, -8.5, 5, 2.8, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (itemId === 'soda') {
      // Mint soda can with golden star band
      ctx.fillStyle = '#48c7a9';
      roundRect(ctx, -8, -11, 16, 22, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffd85c';
      ctx.fillRect(-7, -3, 14, 6);
      ctx.fillStyle = '#e8f0ed';
      ctx.beginPath();
      ctx.ellipse(0, -10.5, 7, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawCrate(ctx, x, y, itemId, count, scale = 1) {
    const def = ITEMS[itemId];
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Shadow
    ctx.fillStyle = COLORS.shadow;
    ctx.beginPath();
    ctx.ellipse(0, 14, 24, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wooden box side
    ctx.fillStyle = '#9c6838';
    ctx.strokeStyle = COLORS.outline;
    ctx.lineWidth = 2.8;
    roundRect(ctx, -22, -6, 44, 22, 5);
    ctx.fill();
    ctx.stroke();

    // Top rim
    ctx.fillStyle = def.crateColor;
    roundRect(ctx, -22, -16, 44, 20, 5);
    ctx.fill();
    ctx.stroke();

    // Dark interior recess
    ctx.fillStyle = '#5e3c22';
    roundRect(ctx, -17, -12, 34, 12, 3);
    ctx.fill();

    // Tiny peeking items
    const shown = Math.min(3, Math.max(1, count));
    for (let i = 0; i < shown; i++) {
      const ox = (i - (shown - 1) / 2) * 9;
      this._drawItemIcon(ctx, itemId, ox, -10, 0.56);
    }

    // Count badge on front of crate
    ctx.fillStyle = COLORS.cream;
    ctx.strokeStyle = COLORS.outline;
    ctx.lineWidth = 2;
    roundRect(ctx, -10, 1, 20, 13, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = COLORS.outline;
    ctx.font = '700 10px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(count), 0, 7.8);

    ctx.restore();
  }

  _drawFloorAndWalls(ctx, engine) {
    // Exterior warm grass/terrace rim
    ctx.fillStyle = '#8ec27c';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Subtle stepping stones outside entrance
    ctx.fillStyle = '#e7d7b8';
    ctx.strokeStyle = '#c4ad87';
    ctx.lineWidth = 2;
    roundRect(ctx, ENTRANCE.x - 86, WALL_BOUNDS.bottom - 4, 172, 60, 12);
    ctx.fill();
    ctx.stroke();

    // Thick outer shop shell
    ctx.fillStyle = '#c77a4d';
    ctx.strokeStyle = COLORS.outline;
    ctx.lineWidth = 5;
    roundRect(ctx, 28, 22, WORLD_W - 56, WORLD_H - 42, 22);
    ctx.fill();
    ctx.stroke();

    // Top back wall
    ctx.fillStyle = COLORS.wallBack;
    ctx.fillRect(WALL_BOUNDS.left, 36, WALL_BOUNDS.right - WALL_BOUNDS.left, WALL_BOUNDS.top - 36);

    // Cozy wall wainscot trim
    ctx.fillStyle = '#f2c99b';
    ctx.fillRect(WALL_BOUNDS.left, 82, WALL_BOUNDS.right - WALL_BOUNDS.left, 22);
    ctx.strokeStyle = COLORS.outlineSoft;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(WALL_BOUNDS.left, 82);
    ctx.lineTo(WALL_BOUNDS.right, 82);
    ctx.moveTo(WALL_BOUNDS.left, 104);
    ctx.lineTo(WALL_BOUNDS.right, 104);
    ctx.stroke();

    // Checkered main floor
    const tile = 56;
    ctx.save();
    ctx.beginPath();
    ctx.rect(WALL_BOUNDS.left, WALL_BOUNDS.top, WALL_BOUNDS.right - WALL_BOUNDS.left, WALL_BOUNDS.bottom - WALL_BOUNDS.top);
    ctx.clip();

    for (let y = WALL_BOUNDS.top; y < WALL_BOUNDS.bottom; y += tile) {
      for (let x = WALL_BOUNDS.left; x < WALL_BOUNDS.right; x += tile) {
        const isWarehouse = x < 306;
        const even = ((Math.floor(x / tile) + Math.floor(y / tile)) % 2) === 0;
        if (isWarehouse) {
          ctx.fillStyle = even ? COLORS.warehouseLight : COLORS.warehouseDark;
        } else {
          ctx.fillStyle = even ? COLORS.floorLight : COLORS.floorDark;
        }
        ctx.fillRect(x, y, tile, tile);
      }
    }

    // Divider rug/threshold between warehouse and shop
    ctx.fillStyle = '#9bb5a8';
    ctx.fillRect(302, WALL_BOUNDS.top, 8, WALL_BOUNDS.bottom - WALL_BOUNDS.top);
    // Dashed safety line in warehouse
    ctx.fillStyle = 'rgba(255, 196, 61, 0.22)';
    roundRect(ctx, 76, 146, 200, 368, 16);
    ctx.fill();
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = 'rgba(199, 134, 48, 0.45)';
    ctx.lineWidth = 3;
    roundRect(ctx, 76, 146, 200, 368, 16);
    ctx.stroke();
    ctx.setLineDash([]);

    // Warehouse label on floor
    ctx.fillStyle = 'rgba(59, 38, 29, 0.35)';
    ctx.font = '700 15px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GUDANG STOK', 176, 134);

    // Operator mats behind registers
    REGISTER_OPERATOR_SPOTS.forEach((spot, i) => {
      if (i === 1 && !engine.save.upgrades.secondRegUnlocked) return;
      const active = engine.regHighlight[i] > 0;
      ctx.fillStyle = active ? '#ffe28a' : '#ffcfad';
      ctx.strokeStyle = active ? '#f08c24' : '#e09870';
      ctx.lineWidth = 3;
      roundRect(ctx, spot.x - 42, spot.y - 26, 84, 52, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(59,38,29,0.45)';
      ctx.font = '700 11px Fredoka, sans-serif';
      ctx.fillText('KASIR', spot.x, spot.y + 4);
    });

    // Queue lane circles
    REGISTER_QUEUE_SPOTS.forEach((lane, i) => {
      if (i === 1 && !engine.save.upgrades.secondRegUnlocked) return;
      lane.forEach((sp, qi) => {
        ctx.strokeStyle = qi === 0 ? 'rgba(255, 122, 69, 0.55)' : 'rgba(59, 38, 29, 0.14)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y + 6, 18, 0, Math.PI * 2);
        ctx.stroke();
      });
    });

    // Warm sunlit diagonal window shafts
    ctx.fillStyle = 'rgba(255, 250, 224, 0.24)';
    for (const wx of [440, 720, 1020]) {
      ctx.beginPath();
      ctx.moveTo(wx - 50, WALL_BOUNDS.top);
      ctx.lineTo(wx + 70, WALL_BOUNDS.top);
      ctx.lineTo(wx + 160, WALL_BOUNDS.top + 280);
      ctx.lineTo(wx + 40, WALL_BOUNDS.top + 280);
      ctx.closePath();
      ctx.fill();
    }

    // Welcome mat at entrance
    ctx.fillStyle = '#3ec7a7';
    ctx.strokeStyle = COLORS.outline;
    ctx.lineWidth = 3;
    roundRect(ctx, ENTRANCE.x - 56, WALL_BOUNDS.bottom - 42, 112, 42, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff9ed';
    ctx.font = '700 13px Fredoka, sans-serif';
    ctx.fillText('MASUK', ENTRANCE.x, WALL_BOUNDS.bottom - 18);

    // Subtle floor rush-hour tint pulse
    if (engine.phase === 'playing' && engine.timeLeft <= RUSH_START_REMAINING) {
      const pulse = 0.05 + Math.sin(engine.elapsed * 5) * 0.035;
      ctx.fillStyle = `rgba(255, 107, 74, ${pulse})`;
      ctx.fillRect(WALL_BOUNDS.left, WALL_BOUNDS.top, WALL_BOUNDS.right - WALL_BOUNDS.left, WALL_BOUNDS.bottom - WALL_BOUNDS.top);
    }

    ctx.restore();

    // Striped awning accents along top wall
    const stripeW = 46;
    for (let x = WALL_BOUNDS.left; x < WALL_BOUNDS.right; x += stripeW) {
      const isCoral = (Math.floor((x - WALL_BOUNDS.left) / stripeW) % 2) === 0;
      ctx.fillStyle = isCoral ? '#ff7a45' : '#fff7e6';
      ctx.beginPath();
      const sw = Math.min(stripeW, WALL_BOUNDS.right - x);
      ctx.moveTo(x, 34);
      ctx.lineTo(x + sw, 34);
      ctx.lineTo(x + sw, 64);
      ctx.quadraticCurveTo(x + sw * 0.5, 76, x, 64);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = COLORS.outline;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Wooden Shop Sign on top wall
    ctx.fillStyle = '#fff4de';
    ctx.strokeStyle = COLORS.outline;
    ctx.lineWidth = 3.5;
    roundRect(ctx, 515, 34, 250, 44, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff6b4a';
    ctx.font = '700 24px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('DUOMART', 640, 56);

    // Wall Clock decoration
    ctx.save();
    ctx.translate(1090, 74);
    ctx.fillStyle = '#fff9ed';
    ctx.strokeStyle = COLORS.outline;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const ang = -Math.PI / 2 + (engine.elapsed * 0.25);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(ang) * 10, Math.sin(ang) * 10);
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -7);
    ctx.stroke();
    ctx.restore();
  }

  _drawSpill(ctx, sp) {
    ctx.save();
    ctx.translate(sp.x, sp.y);
    const scale = 1 - sp.progress * 0.65;
    ctx.scale(scale, scale);

    ctx.fillStyle = sp.color;
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.ellipse(0, 0, sp.r * 1.15, sp.r * 0.78, 0.2, 0, Math.PI * 2);
    ctx.ellipse(-14, 8, sp.r * 0.55, sp.r * 0.36, -0.3, 0, Math.PI * 2);
    ctx.ellipse(16, -6, sp.r * 0.5, sp.r * 0.32, 0.4, 0, Math.PI * 2);
    ctx.fill();

    // Specular shine
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.ellipse(-6, -5, 8, 3.5, -0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    if (sp.progress > 0.05) {
      this._drawProgressRing(ctx, sp.x, sp.y - 26, 13, sp.progress, '#3ec7a7');
    }
  }

  _drawProgressRing(ctx, x, y, r, ratio, color) {
    ctx.save();
    ctx.fillStyle = 'rgba(59,38,29,0.75)';
    ctx.beginPath();
    ctx.arc(x, y, r + 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, ratio));
    ctx.stroke();
    ctx.restore();
  }

  _drawStation(ctx, st, engine, highlightId) {
    const unlocked = !st.lockedBy || engine.save.upgrades[st.lockedBy];
    const isHl = highlightId === st.id;
    const hw = st.w / 2;
    const hh = st.h / 2;

    ctx.save();
    ctx.translate(st.x, st.y);

    // Contact shadow
    ctx.fillStyle = COLORS.shadow;
    roundRect(ctx, -hw + 3, -hh + 10, st.w, st.h, 14);
    ctx.fill();

    if (isHl) {
      ctx.strokeStyle = '#ffd452';
      ctx.lineWidth = 7;
      roundRect(ctx, -hw - 4, -hh - 14, st.w + 8, st.h + 18, 16);
      ctx.stroke();
    }

    if (!unlocked) {
      ctx.fillStyle = 'rgba(220, 208, 192, 0.85)';
      ctx.strokeStyle = '#9c8672';
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 3;
      roundRect(ctx, -hw, -hh, st.w, st.h, 12);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#6e5846';
      ctx.font = '700 13px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(st.kind === 'register' ? 'KASIR 2' : 'MINUMAN', 0, -6);
      ctx.font = '700 11px Nunito, sans-serif';
      ctx.fillText('Buka di Upgrade', 0, 12);
      ctx.restore();
      return;
    }

    ctx.strokeStyle = COLORS.outline;
    ctx.lineWidth = 3.2;

    if (st.kind === 'pallet') {
      const def = ITEMS[st.item];
      // Wooden pallet base
      ctx.fillStyle = '#9e6b3f';
      roundRect(ctx, -hw, -hh + 8, st.w, st.h - 4, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = def.crateColor;
      roundRect(ctx, -hw, -hh - 6, st.w, st.h - 6, 10);
      ctx.fill();
      ctx.stroke();

      // Supply icon & price tag
      this._drawItemIcon(ctx, st.item, -14, -10, 0.95);
      this._drawItemIcon(ctx, st.item, 14, -8, 0.85);

      ctx.fillStyle = COLORS.cream;
      roundRect(ctx, -32, 8, 64, 21, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = def.tagColor;
      ctx.font = '700 12px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`-$${def.cost}`, 0, 18.5);
    } else if (st.kind === 'shelf') {
      const def = ITEMS[st.item];
      const sh = engine.shelves[st.item];
      const bounce = 1 + sh.pulse * 0.08;
      ctx.scale(bounce, bounce);

      // Front base (2.5D depth)
      ctx.fillStyle = '#8e5f36';
      roundRect(ctx, -hw, -hh + 8, st.w, st.h, 14);
      ctx.fill();
      ctx.stroke();

      // Top shelf deck
      ctx.fillStyle = def.shelfColor;
      roundRect(ctx, -hw, -hh - 12, st.w, st.h - 8, 14);
      ctx.fill();
      ctx.stroke();

      // Inner tray
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      roundRect(ctx, -hw + 10, -hh - 2, st.w - 20, st.h - 28, 9);
      ctx.fill();

      // Draw stocked items!
      const slots = Math.min(sh.count, 8);
      for (let i = 0; i < slots; i++) {
        const col = i % 4;
        const row = Math.floor(i / 4);
        const ix = -48 + col * 32;
        const iy = -22 + row * 19;
        this._drawItemIcon(ctx, st.item, ix, iy, 0.78);
      }

      // Sign badge on front skirt
      ctx.fillStyle = def.tagColor;
      roundRect(ctx, -44, hh - 16, 88, 22, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff9ed';
      ctx.font = '700 12px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${def.name} ${sh.count}/${sh.max}`, 0, hh - 5);

      // Pulsing LOW STOCK alert bubble!
      if (sh.count <= 2 && engine.phase === 'playing') {
        const bob = Math.sin(engine.elapsed * 8) * 3.5;
        ctx.fillStyle = sh.count === 0 ? '#ff4f42' : '#ffaa2b';
        ctx.strokeStyle = COLORS.outline;
        ctx.lineWidth = 2.5;
        roundRect(ctx, -28, -hh - 44 + bob, 56, 22, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 11px Fredoka, sans-serif';
        ctx.fillText(sh.count === 0 ? 'HABIS!' : 'TIPIS!', 0, -hh - 33 + bob);
      }
    } else if (st.kind === 'register') {
      // Counter body
      ctx.fillStyle = COLORS.counterCoralDark;
      roundRect(ctx, -hw, -hh + 8, st.w, st.h, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = COLORS.counterCoral;
      roundRect(ctx, -hw, -hh - 10, st.w, st.h - 6, 14);
      ctx.fill();
      ctx.stroke();

      // Conveyor belt on left side
      ctx.fillStyle = '#47434a';
      roundRect(ctx, -hw + 12, -hh + 2, 46, 36, 6);
      ctx.fill();
      ctx.stroke();

      // Cute register machine
      ctx.fillStyle = '#fff9ed';
      roundRect(ctx, 8, -hh - 20, 42, 34, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3ec7a7';
      roundRect(ctx, 14, -hh - 14, 30, 14, 4);
      ctx.fill();
      ctx.fillStyle = '#ffcb47';
      ctx.fillRect(14, -hh + 4, 12, 5);
      ctx.fillRect(30, -hh + 4, 12, 5);

      // Progress ring if scanning!
      const prog = engine.regScanProgress[st.regIndex] || 0;
      if (prog > 0.02) {
        this._drawProgressRing(ctx, 0, -hh - 42, 16, prog, '#ffd452');
      }
    } else if (st.kind === 'mop') {
      // Bucket stand
      ctx.fillStyle = '#4ba4d9';
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#9fe2ff';
      ctx.beginPath();
      ctx.arc(0, -2, 15, 0, Math.PI * 2);
      ctx.fill();
      // Mop handle
      ctx.strokeStyle = '#d9a066';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4, -2);
      ctx.lineTo(14, -28);
      ctx.stroke();
      ctx.strokeStyle = COLORS.outline;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(14, -28, 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = COLORS.outline;
      ctx.font = '700 10px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PEL', 0, 26);
    } else if (st.kind === 'trash') {
      ctx.fillStyle = '#6f7e78';
      ctx.beginPath();
      ctx.arc(0, 2, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#99a8a2';
      ctx.beginPath();
      ctx.arc(0, -2, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3b261d';
      ctx.beginPath();
      ctx.arc(0, -2, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.outline;
      ctx.font = '700 10px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SAMPAH', 0, 26);
    }

    ctx.restore();
  }

  _drawPlant(ctx, pl) {
    ctx.save();
    ctx.translate(pl.x, pl.y);
    ctx.fillStyle = COLORS.shadow;
    ctx.beginPath();
    ctx.ellipse(2, 12, 21, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Terracotta pot
    ctx.fillStyle = '#d97848';
    ctx.strokeStyle = COLORS.outline;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, 4, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Lush cartoon leaves
    const leafColors = ['#4db36e', '#65c97a', '#3c965c'];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6;
      ctx.fillStyle = leafColors[i % 3];
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * 11, Math.sin(a) * 9 - 8, 10, 6.5, a, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawPlayer(ctx, p, isLocalFocus = false) {
    if (!p.active) return;
    const skin = PLAYER_SKINS[p.id];
    const bob = Math.abs(Math.sin(p.walkPhase)) * 5;
    const tilt = Math.sin(p.walkPhase) * 0.08;

    ctx.save();
    ctx.translate(p.x, p.y);

    // Subtle ground indicator ring
    ctx.strokeStyle = p.id === 0 ? 'rgba(62, 199, 167, 0.7)' : 'rgba(255, 122, 69, 0.7)';
    ctx.lineWidth = isLocalFocus ? 4 : 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 14, 24, 12, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Contact shadow
    ctx.fillStyle = COLORS.shadowStrong;
    ctx.beginPath();
    ctx.ellipse(0, 14, 18, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dash trail
    if (p.dashTimer > 0) {
      ctx.fillStyle = 'rgba(255,244,222,0.55)';
      ctx.beginPath();
      ctx.arc(-p.dashDirX * 16, -p.dashDirY * 10, 18, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.translate(0, -bob);
    ctx.rotate(tilt);
    ctx.scale(2 - p.squash, p.squash);

    // Cute body & apron
    ctx.strokeStyle = COLORS.outline;
    ctx.lineWidth = 3;
    ctx.fillStyle = skin.shirt;
    roundRect(ctx, -16, -12, 32, 26, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = skin.apron;
    roundRect(ctx, -13, -6, 26, 20, 8);
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.fillStyle = skin.skin;
    ctx.beginPath();
    ctx.arc(0, -22, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hair tuft
    ctx.fillStyle = skin.hair;
    ctx.beginPath();
    ctx.arc(0, -26, 16.5, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cute cap/visor
    ctx.fillStyle = skin.hat;
    roundRect(ctx, -14, -40, 28, 11, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = skin.hatStripe;
    ctx.fillRect(-10, -33, 20, 3);

    // Eyes facing direction subtly
    const lookX = p.dirX * 3.5;
    const lookY = p.dirY * 1.8;
    ctx.fillStyle = COLORS.outline;
    ctx.beginPath();
    ctx.arc(-5.5 + lookX, -20 + lookY, 2.5, 0, Math.PI * 2);
    ctx.arc(5.5 + lookX, -20 + lookY, 2.5, 0, Math.PI * 2);
    ctx.fill();
    // Rosy cheeks
    ctx.fillStyle = skin.cheek;
    ctx.beginPath();
    ctx.ellipse(-10 + lookX, -15 + lookY, 3.2, 2, 0, 0, Math.PI * 2);
    ctx.ellipse(10 + lookX, -15 + lookY, 3.2, 2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Held item!
    if (p.held && p.held.kind === 'crate') {
      this._drawCrate(ctx, p.dirX * 6, -42, p.held.item, p.held.count, 0.85);
    } else if (p.held && p.held.kind === 'mop') {
      ctx.strokeStyle = '#d9a066';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(14, -8);
      ctx.lineTo(24, 18);
      ctx.stroke();
      ctx.fillStyle = '#9fe2ff';
      ctx.strokeStyle = COLORS.outline;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(24, 19, 11, 6, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();

    // Tiny player badge P1/P2
    ctx.save();
    ctx.translate(p.x, p.y - (p.held ? 78 : 54) - bob);
    ctx.fillStyle = skin.apron;
    ctx.strokeStyle = COLORS.outline;
    ctx.lineWidth = 2;
    roundRect(ctx, -14, -9, 28, 17, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 10px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(skin.badge, 0, -0.5);
    ctx.restore();

    // Emote bubble!
    if (p.emote && p.emoteTimer > 0) {
      ctx.save();
      ctx.translate(p.x + 26, p.y - 68 - bob);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = COLORS.outline;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.emote, 0, 1);
      ctx.restore();
    }
  }

  _drawHelperBot(ctx, bot) {
    if (!bot) return;
    const hover = Math.sin(bot.walkPhase * 1.1) * 3;
    ctx.save();
    ctx.translate(bot.x, bot.y);
    ctx.fillStyle = COLORS.shadow;
    ctx.beginPath();
    ctx.ellipse(0, 14, 15, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(0, hover);
    ctx.fillStyle = '#fff9ed';
    ctx.strokeStyle = COLORS.outline;
    ctx.lineWidth = 2.6;
    roundRect(ctx, -15, -24, 30, 28, 11);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3b261d';
    roundRect(ctx, -11, -18, 22, 12, 5);
    ctx.fill();
    ctx.fillStyle = '#4be3b5';
    ctx.beginPath();
    ctx.arc(-5, -12, 2.5, 0, Math.PI * 2);
    ctx.arc(5, -12, 2.5, 0, Math.PI * 2);
    ctx.fill();
    // Antenna
    ctx.strokeStyle = COLORS.outline;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(0, -33);
    ctx.stroke();
    ctx.fillStyle = '#ffc94d';
    ctx.beginPath();
    ctx.arc(0, -34, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (bot.held && bot.held.kind === 'crate') {
      this._drawCrate(ctx, 0, -40, bot.held.item, bot.held.count, 0.72);
    }
    ctx.restore();
  }

  _drawCustomer(ctx, c) {
    const bob = Math.abs(Math.sin(c.walkPhase)) * 4 + c.happyBounce * 10;
    ctx.save();
    ctx.translate(c.x, c.y);

    ctx.fillStyle = COLORS.shadow;
    ctx.beginPath();
    ctx.ellipse(0, 12, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, -bob);
    ctx.strokeStyle = COLORS.outline;
    ctx.lineWidth = 2.8;

    // Body
    ctx.fillStyle = c.palette.shirt;
    roundRect(ctx, -14, -10, 28, 24, 10);
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.fillStyle = c.palette.skin;
    ctx.beginPath();
    ctx.arc(0, -20, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hair
    ctx.fillStyle = c.palette.hair;
    ctx.beginPath();
    ctx.arc(0, -23, 14.5, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Eyes
    ctx.fillStyle = COLORS.outline;
    ctx.beginPath();
    ctx.arc(-4.5, -18, 2.2, 0, Math.PI * 2);
    ctx.arc(4.5, -18, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Thought bubble showing wanted item or queue basket!
    if (c.state === 'shopping') {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = COLORS.outline;
      ctx.lineWidth = 2;
      roundRect(ctx, -17, -64, 34, 28, 10);
      ctx.fill();
      ctx.stroke();
      this._drawItemIcon(ctx, c.currentItem, 0, -50, 0.72);
    } else if (c.state === 'queue') {
      // Patience bar + basket dots
      const pw = 42;
      ctx.fillStyle = 'rgba(59,38,29,0.72)';
      roundRect(ctx, -pw / 2, -52, pw, 9, 5);
      ctx.fill();
      const patColor = c.patience > 0.55 ? '#48d18a' : c.patience > 0.28 ? '#ffbc42' : '#ff5245';
      ctx.fillStyle = patColor;
      roundRect(ctx, -pw / 2 + 1.5, -50.5, (pw - 3) * Math.max(0.05, c.patience), 6, 3);
      ctx.fill();

      // Tiny item icons remaining to scan
      const n = c.basket.length;
      for (let i = 0; i < n; i++) {
        this._drawItemIcon(ctx, c.basket[i], (i - (n - 1) / 2) * 14, -64, 0.5);
      }
    } else if (c.state === 'leaving') {
      ctx.font = '16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('😄', 0, -48);
    } else if (c.state === 'angry_leaving') {
      ctx.font = '16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('😤', 0, -48);
    }

    ctx.restore();
  }

  render(engine, localPlayerId = 0) {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Cozy sunlit backdrop fill outside 16:9 canvas bounds
    const vw = this.canvas.width / this.dpr;
    const vh = this.canvas.height / this.dpr;
    ctx.fillStyle = '#80b56d';
    ctx.fillRect(0, 0, vw, vh);

    // Screen shake!
    let sx = 0;
    let sy = 0;
    if (engine.screenShake > 0) {
      sx = (Math.random() - 0.5) * 12 * engine.screenShake;
      sy = (Math.random() - 0.5) * 12 * engine.screenShake;
    }

    ctx.translate(this.offsetX + sx, this.offsetY + sy);
    ctx.scale(this.scale, this.scale);

    // 1. Floor & walls
    this._drawFloorAndWalls(ctx, engine);

    // 2. Spills on floor
    for (const sp of engine.spills) {
      this._drawSpill(ctx, sp);
    }

    // Determine highlight target for local player
    const localCtx = engine.phase === 'playing' ? engine.getContextAction(engine.players[localPlayerId]) : null;
    const hlId = localCtx ? localCtx.targetId : null;

    // 3. Y-sorted entities (stations, crates, plants, customers, players, helper bot)
    const drawList = [];
    for (const st of STATIONS) {
      drawList.push({ y: st.y + st.h * 0.45, fn: () => this._drawStation(ctx, st, engine, hlId) });
    }
    for (const pl of PLANTS) {
      drawList.push({ y: pl.y + 8, fn: () => this._drawPlant(ctx, pl) });
    }
    for (const cr of engine.floorCrates) {
      drawList.push({ y: cr.y + 8, fn: () => this._drawCrate(ctx, cr.x, cr.y, cr.item, cr.count, 0.92) });
    }
    for (const c of engine.customers) {
      drawList.push({ y: c.y + 10, fn: () => this._drawCustomer(ctx, c) });
    }
    for (const p of engine.players) {
      if (p.active) {
        drawList.push({ y: p.y + 12, fn: () => this._drawPlayer(ctx, p, p.id === localPlayerId) });
      }
    }
    if (engine.helperBot) {
      drawList.push({ y: engine.helperBot.y + 12, fn: () => this._drawHelperBot(ctx, engine.helperBot) });
    }

    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) item.fn();

    // 4. Particles
    for (const pt of engine.particles) {
      const a = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r * a + 1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 5. Floating pop texts (+$18, ISI RAK, etc.)
    for (const f of engine.floats) {
      const a = Math.max(0, f.life / f.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(f.x, f.y);
      ctx.scale(f.scale, f.scale);
      ctx.font = '700 20px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.strokeStyle = COLORS.outline;
      ctx.strokeText(f.text, 0, 0);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, 0, 0);
      ctx.restore();
    }

    ctx.restore();
  }
}
