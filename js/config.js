/* GODGAME — конфигурация, игровые данные и утилиты.
   Модуль не имеет зависимостей и ничего не знает о движке. */

export const CFG = {
  GRID: 64,              // клеток по стороне карты (N×N)
  TILE_W: 64,            // ширина изометрической плитки, px
  TILE_H: 32,            // высота плитки, px
  LEVEL_H: 9,            // высота одного этажа здания, px
  MS_PER_HOUR: 5000,     // реальных мс на один игровой час
  AUTOSAVE_MS: 30000,    // интервал автосохранения
  DAY_MINUTES: 1440,     // минут в игровых сутках
  STORAGE_KEY: 'godworld_v1',
  SETTINGS_KEY: 'godworld_settings',
  MIN_ZOOM: 0.3,
  MAX_ZOOM: 3,
  START_MONEY: 5000,
  MAX_UNDO: 40,
};

/* Рельеф: id, название, цвет верхней грани на карте и мини-карте */
export const TERRAIN = [
  { id: 0, n: 'Трава', top: '#5f9e4a' },
  { id: 1, n: 'Песок', top: '#dcc88f' },
  { id: 2, n: 'Земля', top: '#8d6a46' },
  { id: 3, n: 'Камень', top: '#8a9097' },
  { id: 4, n: 'Снег', top: '#eef3f6' },
  { id: 5, n: 'Вода', top: '#2f77b5' },
];

/*
 * Здания и объекты.
 * cat: res — жильё, com — коммерция, ind — промышленность, inf — инфраструктура
 * nat — природа (не подсчитывается как застройка)
 * h — высота модели (этажи); cap — жильцы; jobs — рабочие места;
 * pow — потребление э/э; gen — выработка э/э; srv — услуга (H/больница, S/школа, P/парк);
 * f — масштаб основания объекта; cost — цена постройки; upkeep — содержание в сутки.
 */
export const OBJ = {
  tree: { n: 'Дерево', nat: 1, cost: 5, upkeep: 0 },
  pine: { n: 'Сосна', nat: 1, cost: 8, upkeep: 0 },
  rock: { n: 'Валун', nat: 1, cost: 15, upkeep: 0 },
  bush: { n: 'Куст', nat: 1, cost: 5, upkeep: 0 },
  house: { n: 'Маленький дом', cat: 'res', h: 16, col: '#c98a5c', cap: 4, pow: 1, cost: 60, upkeep: 2 },
  apt: { n: 'Многоквартирный дом', cat: 'res', h: 32, col: '#b9a18b', cap: 24, pow: 4, cost: 220, upkeep: 6 },
  complex: { n: 'Жилой комплекс', cat: 'res', h: 46, col: '#9fb4c6', cap: 60, pow: 9, f: .82, cost: 550, upkeep: 14 },
  sky: { n: 'Небоскрёб', cat: 'res', h: 92, col: '#7ea4cc', cap: 200, pow: 25, cost: 1600, upkeep: 32 },
  shop: { n: 'Магазин', cat: 'com', h: 16, col: '#d9b24f', jobs: 6, pow: 2, cost: 140, upkeep: 4 },
  mall: { n: 'Торговый центр', cat: 'com', h: 26, col: '#d98a4f', jobs: 40, pow: 10, f: .86, cost: 800, upkeep: 20 },
  office: { n: 'Офисное здание', cat: 'com', h: 64, col: '#6f93b8', jobs: 90, pow: 14, cost: 2000, upkeep: 45 },
  factory: { n: 'Завод', cat: 'ind', h: 24, col: '#8b7d78', jobs: 50, pow: 12, f: .84, cost: 1000, upkeep: 22 },
  plant: { n: 'Электростанция', cat: 'ind', h: 34, col: '#b85a4a', jobs: 15, gen: 120, f: .84, cost: 1300, upkeep: 30 },
  warehouse: { n: 'Склад', cat: 'ind', h: 15, col: '#7d8a8f', jobs: 12, pow: 2, f: .84, cost: 450, upkeep: 9 },
  road: { n: 'Дорога', cat: 'inf', col: '#3b4048', cost: 12, upkeep: 0 },
  bridge: { n: 'Мост', cat: 'inf', col: '#8d6b43', cost: 45, upkeep: 1 },
  hospital: { n: 'Больница', cat: 'inf', h: 32, col: '#e8eef2', jobs: 30, pow: 8, srv: 'H', cost: 950, upkeep: 22 },
  school: { n: 'Школа', cat: 'inf', h: 22, col: '#d8c06a', jobs: 20, pow: 5, srv: 'S', cost: 750, upkeep: 16 },
  park: { n: 'Парк', cat: 'inf', col: '#4f8f41', srv: 'P', cost: 160, upkeep: 4 },
};

export const TABS = [
  ['res', 'Жильё'],
  ['com', 'Коммерция'],
  ['ind', 'Промышленность'],
  ['inf', 'Инфраструктура'],
  ['nat', 'Природа'],
  ['god', 'ГОД МОД'],
];

export const BRUSHY = ['terrain', 'water', 'raise', 'lower', 'forest', 'erase'];

/* Кас cache для затемнения граней изометрии */
export const shadeCache = {};
export const shadeC = (hex, f) => {
  const k = hex + '|' + f.toFixed(2);
  if (shadeCache[k]) return shadeCache[k];
  const m = hex.match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
  const r = Math.round(parseInt(m[1], 16) * f);
  const g = Math.round(parseInt(m[2], 16) * f);
  const b = Math.round(parseInt(m[3], 16) * f);
  return (shadeCache[k] = `rgb(${r},${g},${b})`);
};

export const isRoad = (id) => id === 'road' || id === 'bridge';

/* Сбор списка инструментов из каталога объектов */
export function buildTools() {
  const tools = [
    { id: 'select', kind: 'select', label: 'Выбор', col: '#3fb6c9' },
    { id: 'erase', kind: 'erase', label: 'Снос', col: '#d65c5c' },
  ];
  for (const [id, d] of Object.entries(OBJ)) {
    if (d.nat) continue;
    const hint = d.cap ? d.cap + ' жит.'
      : d.gen ? '+' + d.gen + ' МВт'
      : d.jobs ? d.jobs + ' раб.'
      : '';
    const price = d.cost ? ' • ' + d.cost + '💰' : '';
    tools.push({ id, kind: 'build', arg: id, label: d.n, col: d.col, hint: hint + price });
  }
  for (const [k, l, c] of [['tree', 'Дерево', '#2f7a3a'], ['pine', 'Сосна', '#235c38'], ['rock', 'Валун', '#7d848c'], ['bush', 'Куст', '#3f8a45']]) {
    tools.push({ id: 'n_' + k, kind: 'nature', arg: k, label: l, col: c, hint: OBJ[k].cost + '💰' });
  }
  tools.push({ id: 'forest', kind: 'forest', label: 'Лес (кисть)', col: '#2c7044' });
  for (const t of TERRAIN.slice(0, 5)) {
    tools.push({ id: 't' + t.id, kind: 'terrain', arg: t.id, label: 'Поверхность: ' + t.n, col: t.top });
  }
  tools.push(
    { id: 'w1', kind: 'water', arg: 1, label: 'Создать воду', col: '#2f77b5' },
    { id: 'w0', kind: 'water', arg: 0, label: 'Убрать воду', col: '#dcc88f' },
    { id: 'up', kind: 'raise', label: 'Холм выше', col: '#a6b0a0' },
    { id: 'dn', kind: 'lower', label: 'Холм ниже', col: '#6e7a6a' },
    { id: 'forest2', kind: 'forest', label: 'Создать лес', col: '#2c7044' }
  );
  return tools;
}

export const TOOLS = buildTools();
