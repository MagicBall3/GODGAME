import { CFG, TERRAIN, OBJ, shadeC, isRoad, BRUSHY } from './config.js';

/* Изометрический рендерер карты и выбор клетки под курсором */
export class MapRenderer {
  constructor(cv, engine) {
    this.cv = cv;
    this.e = engine;
    this.ox = new ImageData(2, 2);
  }

  /* Мировой индекс → экранные координаты центра плитки (учитывая камеру и высоту) */
  project(x, y, h) {
    const e = this.e, z = e.cam.zoom;
    return [
      ((x - y) * CFG.TILE_W / 2 - e.cam.x) * z + e.cv.width / 2,
      ((x + y + 1) * CFG.TILE_H / 2 - e.cam.y - h * CFG.LEVEL_H) * z + e.cv.height / 2,
    ];
  }

  /* Найти клетку под точкой (px, py). Выбирает ближнюю к экрану (max screen-y) —
     старый код обходил клетки от далёких к ближним и при перекрытии попадал не в ту. */
  pick(px, py) {
    const e = this.e, w = e.world, N = w.N, z = e.cam.zoom;
    const hw = CFG.TILE_W / 2 * z, hh = CFG.TILE_H / 2 * z;
    let best = -1, bestCy = -Infinity;
    for (let i = 0; i < N * N; i++) {
      const x = i % N, y = (i / N) | 0;
      const [cx, cy] = this.project(x, y, w.h[i]);
      let hit = Math.abs(px - cx) / hw + Math.abs(py - cy) / hh <= 1;
      if (!hit) {
        const o = OBJ[w.obj[i]];
        if (o && o.h) {
          const f = o.f || 0.72;
          hit = Math.abs(px - cx) <= hw * f
            && py <= cy + hh * f
            && py >= cy - o.h * z - hh * f;
        }
      }
      if (hit && cy > bestCy) { bestCy = cy; best = i; }
    }
    return best;
  }

  line(x0, y0, x1, y1, col, wd) {
    const g = this.cv.getContext('2d');
    g.save(); g.strokeStyle = col; g.lineWidth = wd || 1;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.restore();
  }

  poly(pts, col, bCol) {
    const g = this.cv.getContext('2d');
    g.save(); g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
    if (col) { g.fillStyle = col; g.fill(); }
    if (bCol) { g.strokeStyle = bCol; g.stroke(); }
    g.restore();
  }

  rect(x, y, w, h, col) {
    const g = this.cv.getContext('2d');
    g.save(); g.fillStyle = col; g.fillRect(x, y, w, h); g.restore();
  }

  /* Подсветка кисти вокруг выбранной клетки */
  highlight(x, y, h, col, r) {
    const e = this.e, z = e.cam.zoom, N = e.world.N;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const X = x + dx, Y = y + dy;
        if (!e.world.inb(X, Y)) continue;
        const [cx, cy] = this.project(X, Y, e.world.h[Y * N + X]);
        const hw = CFG.TILE_W / 2 * z, hh = CFG.TILE_H / 2 * z;
        const pts = [[cx - hw, cy], [cx, cy - hh], [cx + hw, cy], [cx, cy + hh]];
        this.poly(pts, null, col);
      }
    }
  }

  draw(dt) {
    const e = this.e, w = e.world, N = w.N, z = e.cam.zoom;
    const g = this.cv.getContext('2d');
    g.clearRect(0, 0, e.cv.width, e.cv.height);
    const W = e.cv.width, H = e.cv.height, T = performance.now() / 1000;

    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const i = y * N + x, t = TERRAIN[w.ter[i]], h = w.h[i];
        const [cx, cy] = this.project(x, y, h);
        const hw = CFG.TILE_W / 2 * z, hh = CFG.TILE_H / 2 * z;
        const pts = [[cx - hw, cy], [cx, cy - hh], [cx + hw, cy], [cx, cy + hh]];
        const top = [cx, cy - hh - h * CFG.LEVEL_H * z];
        const col = shadeC(t.top, 0.9), side = shadeC(t.top, 0.65);
        this.poly(pts, col);
        if (h > 0) {
          this.poly([[cx - hw, cy], [cx + hw, cy], [cx + hw + h * 3 * z, cy - h * CFG.LEVEL_H * z], [cx - hw + h * 3 * z, cy - h * CFG.LEVEL_H * z]], side);
          this.poly([[cx, cy - hh], [cx, cy - hh - h * CFG.LEVEL_H * z], [cx - h * 3 * z, cy - hh - h * CFG.LEVEL_H * z], [cx - h * 3 * z, cy - hh]], side);
        }
        const o = OBJ[w.obj[i]];
        if (o) {
          const f = o.f || 0.72, oy = o.h ? -o.h * z : 0;
          const bw = hw * f, bh = hh * f;
          const ob = [[cx - bw, cy + oy], [cx, cy + oy - bh], [cx + bw, cy + oy], [cx, cy + oy + bh]];
          this.poly(ob, o.col);
          if (o.h) {
            this.poly([[cx - bw, cy + oy], [cx + bw, cy + oy], [cx + bw + o.h * 2 * z, cy + oy - o.h * z], [cx - bw + o.h * 2 * z, cy + oy - o.h * z]], shadeC(o.col, 0.75));
          }
          const k = Math.abs(Math.sin(T * 2 + i));
          const pp = [[cx - bw * k, cy + oy - bh * k], [cx + bw * k, cy + oy - bh * k], [cx, cy + oy]];
          this.poly(pp, shadeC('#fff', 0.15 + 0.15 * k));
        }
      }
    }

    if (e.mouse && e.tool.kind !== 'select') {
      const br = e.brush, t = e.tool.kind;
      if (BRUSHY.includes(t) || t === 'build' || t === 'nature') {
        const x = e.mouse.mx, y = e.mouse.my;
        const col = t === 'erase' ? '#ff4d4d' : (e.tool.col || '#fff');
        this.highlight(x, y, w.h[y * N + x], col, br - 1);
      }
    }

    const sel = e.sel;
    if (sel >= 0) {
      const x = sel % N, y = (sel / N) | 0;
      const [cx, cy] = this.project(x, y, w.h[y * N + x]);
      this.line(cx - 20, cy - 20, cx + 20, cy + 20, '#ffd76b', 2);
      this.line(cx + 20, cy - 20, cx - 20, cy + 20, '#ffd76b', 2);
    }

    /* Частицы погоды */
    if (!this.pp) this.pp = [];
    const pp = this.pp;
    const weather = e.sim.weather;
    if (weather !== 'clear' && pp.length < 60 && Math.random() < 0.25) {
      pp.push({ x: Math.random() * W, y: -10, s: 2 + Math.random() * 3, w: weather === 'storm' ? (Math.random() - 0.5) * 2 : 0 });
    }
    for (let i = pp.length - 1; i >= 0; i--) {
      const p = pp[i];
      p.x += p.w * 2; p.y += p.s;
      const col = weather === 'snow' ? '#fff' : '#6a9edb';
      g.save(); g.strokeStyle = col; g.globalAlpha = 0.5;
      g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.w, p.y + p.s * 2); g.stroke(); g.restore();
      if (p.y > H + 10) pp.splice(i, 1);
    }
  }
}
