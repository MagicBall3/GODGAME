import { CFG, OBJ, isRoad } from './config.js';

/* Городская симуляция: population, рабочие места, энергия, услуги, счастье */
export class SimulationManager {
  constructor(w, economy) {
    this.w = w;
    this.economy = economy;
    this.time = 8 * 60;      // игровое время в минутах (утро)
    this.speed = 1;          // кратность времени
    this.pop = 0;
    this.rate = 0;
    this.weather = 'clear';
    this.s = {};
    this.recalc();
  }

  tod() { return (this.time / 60) % 24; }
  day() { return Math.floor(this.time / CFG.DAY_MINUTES) + 1; }

  /* Полный пересчёт показателей города по текущей застройке */
  recalc() {
    const w = this.w, N = w.N;
    const s = {
      b: 0,          // всего построек (без природы)
      res: 0,        // жилых зданий
      biz: 0,        // коммерческих и промышленных
      cap: 0,        // лимит населения
      jobs: 0,       // рабочих мест
      pow: 0,        // выработка э/э
      use: 0,        // потребление э/э
      H: 0, S: 0, P: 0, // мощность больниц/школ/парков
      roads: 0,
      disc: 0,       // построек без доступа к дороге
    };
    w.conn.fill(0);
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const i = y * N + x, id = w.obj[i], d = OBJ[id];
        if (!d || d.nat) continue;
        if (isRoad(id)) { s.roads++; continue; }
        s.b++;
        if (d.cat === 'res') s.res++;
        else if (d.cat === 'com' || d.cat === 'ind') s.biz++;

        let c = 0;
        for (let dy = -1; dy <= 1 && !c; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if ((dx || dy) && w.inb(x + dx, y + dy) && isRoad(w.obj[(y + dy) * N + x + dx])) { c = 1; break; }
          }
        }
        w.conn[i] = c;
        if (!c) { s.disc++; continue; }

        s.cap += d.cap || 0;
        s.jobs += d.jobs || 0;
        s.pow += d.gen || 0;
        s.use += d.pow || 0;
        if (d.srv) s[d.srv]++;
      }
    }
    this.s = s;
    this.metrics();
  }

  /* Текущие коэффициенты: энергия, занятость, услуги, счастье */
  metrics() {
    const s = this.s, p = this.pop;
    s.pw = s.use > 0 ? Math.min(1, s.pow / s.use) : 1;
    s.jb = p > 0 ? Math.min(1, s.jobs / (p * 0.5)) : 0;
    s.sv = Math.min(1, (s.H * 1200 + s.S * 800 + s.P * 300) / Math.max(p, 60));
    let hap = (s.pw + s.jb + s.sv) / 3;
    if (this.economy && this.economy.penalty) hap *= 0.6; // дефицит бюджета понижает счастье
    s.hap = hap;
  }

  update(dt) {
    if (this.w.dirty) this.recalc();
    if (this.speed <= 0) return;

    const hrs = dt / CFG.MS_PER_HOUR * this.speed;
    this.time += hrs * 60;
    this.metrics();

    const s = this.s, old = this.pop;
    const target = s.cap * (0.3 + 0.7 * s.hap);
    this.pop += (target - this.pop) * (1 - Math.exp(-0.05 * hrs));
    this.pop = Math.min(this.pop, s.cap);
    this.rate = this.rate * 0.95 + ((this.pop - old) / Math.max(hrs, 1e-6)) * 0.05;
  }
}
