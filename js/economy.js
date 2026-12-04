import { CFG, OBJ, isRoad } from './config.js';

/* Экономика города: бюджет, цены построек, содержание, налоги, доходы/расходы в сутки */
export class EconomyManager {
  constructor(world, sim) {
    this.w = world;
    this.sim = sim;
    this.balance = CFG.START_MONEY;
    this.dayAcc = 0;         // накопленные игровые минуты с последней сутки
    this.lastIncome = 0;
    this.lastExpense = 0;
    this.penalty = false;    // дефицит бюджета — штраф к счастью
  }

  cost(id) { const d = OBJ[id]; return d && d.cost ? d.cost : 0; }
  upkeep(id) { const d = OBJ[id]; return d && d.upkeep ? d.upkeep : 0; }
  canAfford(id) { return this.balance >= this.cost(id); }
  charge(amt) { this.balance -= amt; }
  add(amt) { this.balance += amt; }

  update(dt, speed) {
    if (speed <= 0) return;

    // прогресс игровых суток пропорционален скорости симуляции
    this.dayAcc += (dt / CFG.MS_PER_HOUR) * 60 * speed;
    let days = 0;
    while (this.dayAcc >= CFG.DAY_MINUTES) {
      this.dayAcc -= CFG.DAY_MINUTES;
      days++;
    }
    if (!days) return;

    const s = this.sim.s;
    let expense = 0;
    const w = this.w, N = w.N;
    for (let i = 0; i < N * N; i++) {
      const id = w.obj[i], d = OBJ[id];
      if (!d || d.nat || isRoad(id)) continue;
      if (w.conn[i]) expense += d.upkeep || 0; // платят только подключённые постройки
    }

    const income = Math.floor(s.pop * 1 + s.biz * 15); // налог с населения и коммерции
    this.lastIncome = income;
    this.lastExpense = expense;
    this.balance += income * days - expense * days;
    this.penalty = this.balance < 0;
  }
}
