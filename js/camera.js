import { CFG } from './config.js';

/* Изометрическая камера: позиция в мире, zoom, клавиатурныйパン */
export class CameraController {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.zoom = 1;
    this.keys = new Set();
  }

  clamp() {
    const z = this.zoom;
    const minX = -(CFG.GRID * CFG.TILE_W) / 2 * z;
    const maxX = (CFG.GRID * CFG.TILE_W) / 2 * z;
    const minY = -(CFG.GRID * CFG.TILE_H) / 2 * z;
    const maxY = (CFG.GRID * CFG.TILE_H) / 2 * z;
    this.x = Math.min(Math.max(this.x, minX), maxX);
    this.y = Math.min(Math.max(this.y, minY), maxY);
    this.zoom = Math.min(Math.max(this.zoom, CFG.MIN_ZOOM), CFG.MAX_ZOOM);
  }

  pan(dx, dy) {
    this.x -= dx / this.zoom;
    this.y -= dy / this.zoom;
    this.clamp();
  }

  zoomAt(factor, mx, my, W, H) {
    const z0 = this.zoom;
    this.zoom *= factor;
    this.clamp();
    const z1 = this.zoom;
    // чтобы точка под курсором осталась на месте после масштабирования
    const dx = (mx - W / 2) * (1 / z0 - 1 / z1);
    const dy = (my - H / 2) * (1 / z0 - 1 / z1);
    this.x += dx;
    this.y += dy;
    this.clamp();
  }

  update(dt) {
    const s = 400 * dt;
    if (this.keys.has('w') || this.keys.has('arrowup')) this.y -= s;
    if (this.keys.has('s') || this.keys.has('arrowdown')) this.y += s;
    if (this.keys.has('a') || this.keys.has('arrowleft')) this.x -= s;
    if (this.keys.has('d') || this.keys.has('arrowright')) this.x += s;
    this.clamp();
  }
}
