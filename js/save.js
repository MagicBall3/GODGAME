import { CFG, OBJ } from './config.js';

const ls = (k) => { try { return localStorage.getItem(k) } catch { return null } };
const setLs = (k, v) => { try { localStorage.setItem(k, v) } catch { } };

/* Сохранение и загрузка мира: localStorage + экспорт/импорт JSON-файла */
export class SaveManager {
  constructor(e) { this.e = e; }

  pack() {
    const e = this.e, w = e.world, n = w.N * w.N;
    const objs = [];
    for (let i = 0; i < n; i++) if (w.obj[i]) objs.push([i, w.obj[i]]);
    return {
      v: 1,
      N: w.N,
      seed: e.seed,
      ter: String.fromCharCode(...w.ter),
      h: String.fromCharCode(...w.h),
      objs,
      time: e.sim.time,
      speed: e.sim.speed,
      weather: e.sim.weather,
      pop: e.sim.pop,
      balance: e.economy.balance,
      cam: { x: e.cam.x, y: e.cam.y, z: e.cam.zoom },
      settings: e.settings,
    };
  }

  save(silent) {
    const e = this.e;
    const data = this.pack();
    setLs(CFG.STORAGE_KEY, JSON.stringify(data));
    setLs(CFG.SETTINGS_KEY, JSON.stringify(e.settings));
    if (!silent) this.e.ui.toast('Сохранено');
  }

  load() {
    const e = this.e, w = e.world, n = w.N * w.N;
    const raw = ls(CFG.STORAGE_KEY);
    if (!raw) return false;
    let d;
    try { d = JSON.parse(raw); } catch { return false; }
    if (!d || d.v !== 1 || d.N !== w.N) return false;
    for (let i = 0; i < n; i++) { w.ter[i] = d.ter.charCodeAt(i) - 48; w.h[i] = d.h.charCodeAt(i) - 48; }
    w.obj.fill(0);
    for (const [i, o] of d.objs) if (OBJ[o] && i >= 0 && i < n) w.obj[i] = o;
    Object.assign(e.sim, { time: d.time, speed: d.speed, weather: d.weather, pop: d.pop });
    e.economy.balance = d.balance ?? CFG.START_MONEY;
    Object.assign(e.cam, d.cam || {}); e.cam.clamp();
    e.sel = -1; e.hover = -1; e.sim.recalc();
    if (d.settings) e.settings = { ...e.settings, ...d.settings };
    e.undo.clear();
    this.e.ui.toast('Сохранение загружено');
    return true;
  }

  clear() {
    const e = this.e;
    localStorage.removeItem(CFG.STORAGE_KEY);
    localStorage.removeItem(CFG.SETTINGS_KEY);
    e.newWorld();
    this.e.ui.toast('Сохранение удалено');
  }

  exportToFile(filename) {
    const e = this.e;
    const blob = new Blob([JSON.stringify(this.pack())], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename || 'godworld-save.json';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
    e.ui.toast('Сохранение экспортировано');
  }

  async importFromFile(file) {
    const e = this.e, w = e.world, n = w.N * w.N;
    const text = await new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => res(fr.result);
      fr.onerror = rej;
      fr.readAsText(file);
    });
    try {
      const d = JSON.parse(text);
      if (!d || d.v !== 1 || d.N !== w.N) throw new Error('bad format');
      for (let i = 0; i < n; i++) { w.ter[i] = d.ter.charCodeAt(i) - 48; w.h[i] = d.h.charCodeAt(i) - 48; }
      w.obj.fill(0);
      for (const [i, o] of d.objs) if (OBJ[o] && i >= 0 && i < n) w.obj[i] = o;
      Object.assign(e.sim, { time: d.time, speed: d.speed, weather: d.weather, pop: d.pop });
      e.economy.balance = d.balance ?? CFG.START_MONEY;
      Object.assign(e.cam, d.cam || {}); e.cam.clamp();
      e.sel = -1; e.hover = -1; e.sim.recalc();
      if (d.settings) e.settings = { ...e.settings, ...d.settings };
      e.undo.clear();
      e.ui.toast('Загружено из файла');
      return true;
    } catch { e.ui.toast('Не удалось загрузить файл'); return false; }
  }
}

/* Дефолтные настройки */
export const DEFAULT_SETTINGS = { autosave: true, grid: false };
