import { CFG } from './config.js';

/* Value-noise с фиксированным seed — ландшафт генерируется детерминированно */
export function makeNoise(seed) {
  const r = (x, y) => {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const s = (t) => t * t * (3 - 2 * t);
  const v = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = s(x - xi), yf = s(y - yi);
    const a = r(xi, yi), b = r(xi + 1, yi), c = r(xi, yi + 1), d = r(xi + 1, yi + 1);
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
  };
  return (x, y) => v(x, y) * 0.55 + v(x * 2, y * 2) * 0.3 + v(x * 4, y * 4) * 0.15;
}

/* Модель мира: рельеф, высота, связность с дорогами, объекты в клетках */
export class WorldManager {
  constructor() {
    this.N = CFG.GRID;
    this.reset();
  }

  reset() {
    const n = this.N * this.N;
    this.ter = new Uint8Array(n);      // тип рельефа клетки
    this.h = new Uint8Array(n);        // высота холма (0–3)
    this.conn = new Uint8Array(n);     // 1 — есть доступ к дороге
    this.obj = new Array(n).fill(0);   // id объекта/здания в клетке
    this.dirty = true;                 // требуется пересчёт симуляции и отрисовка
  }

  inb(x, y) { return x >= 0 && y >= 0 && x < this.N && y < this.N; }

  generate(seed = Math.random() * 1e9 | 0) {
    this.reset();
    const nz = makeNoise(seed), tz = makeNoise(seed + 7), N = this.N, c = N / 2;
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const i = y * N + x, d = Math.hypot(x - c, y - c) / c;
        let e = nz(x / 11, y / 11)
          + (d < 0.4 ? (0.4 - d) * 0.45 : 0)     // земля у центра
          - (d > 0.78 ? (d - 0.78) * 1.6 : 0);   // обрыв у краёв
        if (d < 0.2) e = 0.5;                    // ровная стартовая площадка

        let t = 0, h = 0;
        if (e < 0.36) t = 5;                     // вода
        else if (e < 0.41) t = 1;                // песок
        else if (e > 0.84) { t = 4; h = 3; }     // снежные пики
        else if (e > 0.76) { t = 3; h = 3; }     // камень
        else if (e > 0.68) h = 2;                // скалы
        else if (e > 0.6) h = 1;                 // холмы

        this.ter[i] = t;
        this.h[i] = h;

        if (t === 0) {
          const f = tz(x / 6, y / 6), r = Math.random();
          if (f > 0.55 && r < 0.55) this.obj[i] = r < 0.25 ? 'pine' : 'tree';
          else if (r > 0.985) this.obj[i] = r > 0.993 ? 'rock' : 'bush';
        }
      }
    }
  }
}
