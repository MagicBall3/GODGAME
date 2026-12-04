import { CFG } from './config.js';

/* Стек снимков мира для отмены последнего действия игрока */
export class UndoManager {
  constructor(max = CFG.MAX_UNDO) {
    this.max = max;
    this.stack = [];
  }

  push(world, sim) {
    this.stack.push({
      ter: new Uint8Array(world.ter),
      h: new Uint8Array(world.h),
      obj: world.obj.slice(),
      time: sim.time,
    });
    if (this.stack.length > this.max) this.stack.shift();
  }

  undo(world, sim) {
    const st = this.stack.pop();
    if (!st) return false;
    world.ter.set(st.ter);
    world.h.set(st.h);
    world.obj = st.obj.slice();
    world.dirty = true;
    sim.time = st.time;
    return true;
  }

  clear() { this.stack.length = 0; }
}
