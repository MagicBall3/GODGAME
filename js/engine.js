import { CFG, TOOLS, TABS, OBJ } from './config.js';
import { WorldManager } from './world.js';
import { CameraController } from './camera.js';
import { BuildingSystem, TerrainSystem, GodMode } from './systems.js';
import { SimulationManager } from './simulation.js';
import { EconomyManager } from './economy.js';
import { SaveManager } from './save.js';
import { MapRenderer } from './renderer.js';
import { Minimap } from './minimap.js';
import { UIManager } from './ui.js';
import { UndoManager } from './undo.js';

/* Главный движок игры. Собирает все системы, обрабатывает ввод и цикл кадра. */
export class GameEngine {
  constructor() {
    const cv = document.getElementById('cv');
    this.cv = cv;

    this.seed = Math.random() * 1e9 | 0;
    this.world = new WorldManager();
    this.world.generate(this.seed);

    this.cam = new CameraController();
    this.cam.x = (this.world.N * CFG.TILE_W) / 4;
    this.cam.y = (this.world.N * CFG.TILE_H) / 4;

    this.build = new BuildingSystem(this.world);
    this.terrain = new TerrainSystem(this.world);
    this.sim = new SimulationManager(this.world, null);
    this.economy = new EconomyManager(this.world, this.sim);
    this.sim.economy = this.economy;
    this.god = new GodMode(this.sim, this.world, this.terrain);
    this.undo = new UndoManager(CFG.MAX_UNDO);
    this.settings = { autosave: true, grid: false };
    this.tool = TOOLS[0];
    this.brush = 1;
    this.mouse = null;      // screen position {x, y}
    this.hover = -1;        // grid cell under cursor
    this.sel = -1;          // selected cell
    this.last = performance.now();
    this.acc = 0;

    this.renderer = new MapRenderer(cv, this);
    const mm = document.getElementById('minimap');
    this.minimap = mm ? new Minimap(mm, this) : null;
    this.save = new SaveManager(this);
    this.ui = new UIManager(this);

    this.newWorld();
    this.loadSaved();
    this.bindInput();
    this.acc = 1e9;
    requestAnimationFrame((t) => this.frame(t));
  }

  /* Начать новый мир — сбросить всё состояние и сгенерировать карту */
  newWorld() {
    this.seed = Math.random() * 1e9 | 0;
    this.world.generate(this.seed);
    this.sim = new SimulationManager(this.world, this.economy);
    this.economy = new EconomyManager(this.world, this.sim);
    this.sim.economy = this.economy;
    this.god = new GodMode(this.sim, this.world, this.terrain);
    this.cam.clamp();
    this.sel = -1; this.hover = -1;
    this.undo.clear();
    this.sim.recalc();
    this.ui.toast('Новый мир', true);
  }

  loadSaved() {
    if (!this.save.load()) this.ui.toast('Новый мир', true);
  }

  bindInput() {
    const cv = this.cv, drag = {};

    cv.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0 && ev.button !== 2) return;
      drag = { x: ev.clientX, y: ev.clientY, pan: ev.button === 2, moved: false };
      const i = this.renderer.pick(ev.clientX, ev.clientY);
      if (i >= 0) {
        this.mouse = { x: ev.clientX, y: ev.clientY };
        this.useTool(i);
        this.sel = i;
        this.ui.sync();
      } else {
        this.hover = -1;
      }
    });

    cv.addEventListener('pointermove', (ev) => {
      const i = this.renderer.pick(ev.clientX, ev.clientY);
      if (drag.pan && drag.x !== undefined) {
        this.cam.pan(ev.clientX - drag.x, ev.clientY - drag.y);
        drag.x = ev.clientX; drag.y = ev.clientY;
        drag.moved = true;
        return;
      }
      if (i >= 0 && i !== this.hover) {
        this.hover = i;
        this.mouse = { x: ev.clientX, y: ev.clientY };
      } else if (i < 0) {
        this.hover = -1; this.mouse = null;
      }
    });

    addEventListener('pointerup', (ev) => {
      if (drag && drag.pan && !drag.moved && ev.button === 0 && this.tool.kind === 'select') {
        this.sel = this.hover;
      }
      drag = null;
    });

    cv.addEventListener('pointerleave', () => { this.mouse = null; this.hover = -1; });

    cv.addEventListener('wheel', (ev) => {
      ev.preventDefault();
      this.cam.zoomAt(ev.deltaY < 0 ? 1.12 : 1 / 1.12, ev.clientX, ev.clientY, innerWidth, innerHeight);
    }, { passive: false });

    addEventListener('keydown', (ev) => {
      if (ev.target.tagName === 'INPUT') return;
      const k = ev.key.toLowerCase();
      if (k.length === 1 && 'wasd'.includes(k) || k.startsWith('arrow')) {
        this.cam.keys.add(k); ev.preventDefault();
      } else if (k === 'escape') { this.ui.pick('select'); }
      else if (k === ' ') { ev.preventDefault(); this.sim.speed = this.sim.speed ? 0 : 1; }
      else if (k === 'delete' && this.sel >= 0) { this.build.remove(this.sel); }
      else if (k === 'z' && ev.ctrlKey) {
        if (this.undo.undo(this.world, this.sim)) { this.sim.recalc(); this.ui.toast('Отменено'); }
        else this.ui.toast('Нет действия для отмены');
      }
      else if (['1', '2', '3', '4', '5', '6'].includes(k)) {
        const idx = +k - 1;
        if (TABS[idx]) { this.ui.setTab(TABS[idx][0]); }
      }
      else if (k === 'e') { this.ui.pick('erase'); }
      else if (k === 's') { this.ui.pick('select'); }
    });
    addEventListener('keyup', (ev) => this.cam.keys.delete(ev.key.toLowerCase()));
    addEventListener('blur', () => this.cam.keys.clear());
    addEventListener('beforeunload', () => { if (this.settings.autosave) this.save.save(true); });
  }

  /* Применить текущий инструмент к клетке (с undo-снимком) */
  useTool(i) {
    const w = this.world, t = this.tool;
    this.undo.push(w, this.sim);

    switch (t.kind) {
      case 'select': break;
      case 'erase':
        w.obj[i] = 0; w.dirty = true; break;
      case 'build': {
        const err = this.build.place(i, t.arg);
        if (err) this.ui.toast(err);
        break;
      }
      case 'nature':
        if (!w.obj[i] || OBJ[w.obj[i]].nat) {
          w.obj[i] = t.arg; w.dirty = true;
        } else { this.ui.toast('Место занято'); }
        break;
      case 'forest': this.terrain.forest(i); break;
      case 'terrain': this.terrain.setType(i, t.arg); break;
      case 'water': this.terrain.setType(i, t.arg ? 5 : 0); break;
      case 'raise': this.terrain.changeHeight(i, 1); break;
      case 'lower': this.terrain.changeHeight(i, -1); break;
      default:
        this.god.apply(t, i, this.brush);
    }

    if (t.kind !== 'select') this.sim.recalc();
    if (t.kind === 'build' || t.kind === 'nature') this.ui.sync();
  }

  frame(t) {
    const dt = Math.min(t - this.last, 100);
    this.last = t;
    this.cam.update(dt / 1000);
    this.sim.update(dt);
    if (this.mouse) this.hover = this.renderer.pick(this.mouse.x, this.mouse.y);
    this.renderer.draw(dt);
    this.ui.tick(dt);
    this.minimap.draw();

    this.acc += dt;
    if (this.acc > CFG.AUTOSAVE_MS) {
      this.acc = 0;
      if (this.settings.autosave) { this.save.save(true); this.ui.toast('Автосохранение', true); }
    }
    requestAnimationFrame((t) => this.frame(t));
  }
}

window.game = new GameEngine();
