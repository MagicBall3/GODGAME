import { OBJ, isRoad } from './config.js';

/* Строительство и снос зданий */
export class BuildingSystem {
  constructor(w) { this.w = w; }

  /* null — можно построить, строка — причина отказа */
  canPlace(i, id) {
    const w = this.w, d = OBJ[id], t = w.ter[i], cur = w.obj[i];
    if (!d) return 'Неизвестный объект';
    if (id === 'bridge') return t === 5 ? (cur ? 'Клетка занята' : null) : 'Мост строится только на воде';
    if (t === 5) return 'На воде строится только мост';
    if (cur && !OBJ[cur].nat) return cur === id ? 'Здесь уже стоит: ' + d.n : 'Клетка занята — сначала снесите объект';
    return null;
  }

  place(i, id) {
    const err = this.canPlace(i, id);
    if (err) return err;
    this.w.obj[i] = id;
    this.w.dirty = true;
    return null;
  }

  remove(i) {
    if (!this.w.obj[i]) return false;
    this.w.obj[i] = 0;
    this.w.dirty = true;
    return true;
  }
}

/* Правка рельефа режимом бога */
export class TerrainSystem {
  constructor(w) { this.w = w; }

  setType(i, t) {
    const w = this.w;
    w.ter[i] = t;
    if (t === 5) { w.h[i] = 0; w.obj[i] = 0; }                 // вода сносит постройки и сбрасывает высоту
    else if (w.obj[i] === 'bridge') w.obj[i] = 0;              // мост без воды не нужен
    w.dirty = true;
  }

  changeHeight(i, d) {
    const w = this.w;
    if (w.ter[i] === 5) { if (d > 0) this.setType(i, 1); }     // под पानी — суша
    else w.h[i] = Math.max(0, Math.min(3, w.h[i] + d));
    w.dirty = true;
  }

  forest(i) {
    const w = this.w, t = w.ter[i], o = w.obj[i];
    if (t === 5 || t === 1 || t === 3 || (o && !OBJ[o].nat)) return;
    w.obj[i] = Math.random() < 0.65 ? (Math.random() < 0.35 || t === 4 ? 'pine' : 'tree') : 0;
    w.dirty = true;
  }
}

/* Режим бога: погода, время, скорость, кисти рельефа и воды */
export class GodMode {
  constructor(sim, world, terrain) {
    this.sim = sim;
    this.w = world;
    this.terrain = terrain;
  }

  apply(tool, i, brush) {
    const w = this.w, x = i % w.N, y = (i / w.N) | 0, r = brush - 1;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const j = (y + dy) * w.N + x + dx;
        if (w.inb(x + dx, y + dy)) this.one(tool, j);
      }
    }
  }

  one(tool, j) {
    switch (tool.kind) {
      case 'terrain': this.terrain.setType(j, tool.arg); break;
      case 'water':
        this.w.ter[j] = tool.arg ? 5 : 0;
        this.w.h[j] = 0;
        if (tool.arg && this.w.obj[j]) { this.w.obj[j] = 0; }
        this.w.dirty = true;
        break;
      case 'raise': this.terrain.changeHeight(j, 1); break;
      case 'lower': this.terrain.changeHeight(j, -1); break;
      case 'forest': this.terrain.forest(j); break;
      case 'erase': if (this.w.obj[j]) { this.w.obj[j] = 0; this.w.dirty = true; } break;
    }
  }

  setWeather(k) { this.sim.weather = k; }
  setTime(h) {
    const s = this.sim;
    s.time = Math.floor(s.time / 1440) * 1440 + h * 60;
  }
  setSpeed(v) { this.sim.speed = v; }
}
