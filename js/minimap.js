import { CFG, TERRAIN, OBJ, isRoad } from './config.js';

const SIZE = 144;

/* Мини-карта в углу экрана: рельеф, постройки и окно камеры. Клик перемещает камеру. */
export class Minimap {
  constructor(canvas, engine) {
    this.cv = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.e = engine;
    if (canvas) {
      this.cv.width = SIZE;
      this.cv.height = SIZE;
      this.cv.addEventListener('pointerdown', (ev) => this.onClick(ev));
    }
  }

  draw() {
    const e = this.e, w = e.world, N = w.N, ctx = this.ctx, S = SIZE;
    ctx.clearRect(0, 0, S, S);

    // рельеф (по одной точке на клетку)
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        ctx.fillStyle = TERRAIN[w.ter[y * N + x]].top;
        ctx.fillRect(x / N * S, y / N * S, Math.max(1, S / N), Math.max(1, S / N));
      }
    }

    // постройки — цветные точки
    for (let i = 0; i < N * N; i++) {
      const id = w.obj[i], d = OBJ[id];
      if (!d || d.nat || isRoad(id)) continue;
      const x = (i % N) / N * S, y = (i / N | 0) / N * S;
      ctx.fillStyle = d.col;
      ctx.fillRect(x + 1, y + 1, 2, 2);
    }

    // окно камеры
    const cam = e.cam, z = cam.zoom, dpr = devicePixelRatio || 1;
    const W = e.cv.width / dpr, H = e.cv.height / dpr;
    const corners = [[0, 0], [W, 0], [0, H], [W, H]].map(([sx, sy]) => {
      const a = 2 * cam.x / CFG.TILE_W + 2 * (sx - W / 2) / (CFG.TILE_W * z);
      const b = 2 * cam.y / CFG.TILE_H - 1 + 2 * (sy - H / 2) / (CFG.TILE_H * z);
      return [(a + b) / 2, (b - a) / 2]; // x = (a+b)/2, y = (b-a)/2
    });
    const xs = corners.map(p => p[0]), ys = corners.map(p => p[1]);
    const minX = Math.max(0, Math.min(...xs)), maxX = Math.min(N, Math.max(...xs));
    const minY = Math.max(0, Math.min(...ys)), maxY = Math.min(N, Math.max(...ys));
    ctx.strokeStyle = '#ff4d4d';
    ctx.lineWidth = 2;
    ctx.strokeRect(minX / N * S, minY / N * S, (maxX - minX) / N * S, (maxY - minY) / N * S);
  }

  onClick(ev) {
    const r = this.cv.getBoundingClientRect();
    const x = Math.round(((ev.clientX - r.left) / SIZE) * this.e.world.N);
    const y = Math.round(((ev.clientY - r.top) / SIZE) * this.e.world.N);
    const w = this.e.world;
    if (!w.inb(x, y)) return;
    const h = w.h[y * w.N + x];
    const cam = this.e.cam;
    cam.x = (x - y) * CFG.TILE_W / 2;
    cam.y = (x + y + 1) * CFG.TILE_H / 2 - h * CFG.LEVEL_H;
    cam.clamp();
  }
}
