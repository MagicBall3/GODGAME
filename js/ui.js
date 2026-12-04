import { CFG, TABS, OBJ, isRoad, TOOLS } from './config.js';

const $ = (id) => document.getElementById(id);
const kv = (k, v) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`;

/* Интерфейс: панели, тулбар, статистика, горячие клавиши, модальное окно настроек */
export class UIManager {
  constructor(e) {
    this.e = e;
    this.tab = 'res';

    /* Быстрая панель: выбор / снос */
    const quick = $('quick');
    [['select', 'Выбор'], ['erase', 'Снос']].forEach(([id, label]) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.dataset.tool = id;
      quick.appendChild(b);
    });

    /* Вкладки категорий */
    TABS.forEach(([id, n]) => {
      const b = document.createElement('button');
      b.textContent = n;
      b.dataset.tab = id;
      $('tabs').appendChild(b);
    });
    $('tabs').onclick = (ev) => { const t = ev.target.dataset.tab; if (t) this.setTab(t); };

    $('tools').onclick = (ev) => { const b = ev.target.closest('[data-tool]'); if (b) this.pick(b.dataset.tool); };
    $('quick').onclick = (ev) => { const b = ev.target.closest('[data-tool]'); if (b) this.pick(b.dataset.tool); };
    $('brush').onclick = (ev) => { const b = +ev.target.dataset.b; if (b) { e.brush = b; this.syncBrush(); } };
    $('wthr').onclick = (ev) => { const k = ev.target.dataset.w; if (k) { e.god.setWeather(k); this.sync(); } };
    const todEl = $('tod');
    if (todEl) todEl.oninput = (ev) => e.god.setTime(+ev.target.value);
    const spdEl = $('spd');
    if (spdEl) spdEl.oninput = (ev) => e.god.setSpeed(+ev.target.value);
    $('bPause').onclick = () => e.god.setSpeed(0);
    $('b1').onclick = () => e.god.setSpeed(1);
    $('b2').onclick = () => e.god.setSpeed(2);
    $('b4').onclick = () => e.god.setSpeed(4);
    $('bUndo').onclick = () => {
      if (e.undo.undo(e.world, e.sim)) { e.sim.recalc(); e.ui.toast('Отменено'); }
      else e.ui.toast('Нет действия для отмены');
    };
    $('bSave').onclick = () => e.save.save();
    $('bLoad').onclick = () => e.ui.toast(e.save.load() ? 'Сохранение загружено' : 'Нет сохранения или оно повреждено');
    $('bExp').onclick = () => e.save.exportToFile('godworld-save.json');
    $('bImp').onclick = () => { $('fImport').click(); };
    $('fImport').onchange = async (ev) => {
      if (!ev.target.files.length) return;
      await e.save.importFromFile(ev.target.files[0]);
      ev.target.value = '';
    };
    $('bSet').onclick = () => {
      $('cbAuto').checked = e.settings.autosave;
      $('cbGrid').checked = e.settings.grid;
      $('modal').style.display = 'flex';
      e._pausedSpeed = e.sim.speed;
      e.god.setSpeed(0); // пауза во время настроек
    };
    $('bClose').onclick = () => {
      $('modal').style.display = 'none';
      e.god.setSpeed(e._pausedSpeed || 1);
    };
    $('cbAuto').onchange = (ev) => { e.settings.autosave = ev.target.checked; };
    $('cbGrid').onchange = (ev) => { e.settings.grid = ev.target.checked; };
    $('bClr').onclick = () => { e.save.clear(); };
    $('bNew').onclick = () => {
      if (confirm('Создать новый мир? Несохранённый прогресс будет потерян.')) {
        e.newWorld(); $('modal').style.display = 'none';
      }
    };
    $('right').onclick = (ev) => {
      const a = ev.target.dataset.act, i = e.sel;
      if (!a || i < 0) return;
      if (a === 'del') { if (!e.build.remove(i)) e.ui.toast('Здесь нечего сносить'); }
      else e.terrain.changeHeight(i, a === 'up' ? 1 : -1);
    };
    this.setTab('res');
    this.pick('select');
  }

  toast(m, quiet) {
    const el = $('toast');
    el.textContent = m;
    el.style.opacity = quiet ? 0.85 : 1;
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => { el.style.opacity = 0; }, quiet ? 900 : 1800);
  }

  setTab(t) {
    this.tab = t;
    Array.from($('tabs').children).forEach(b => {
      b.className = b.dataset.tab === t ? 'on' : '';
    });
    const tools = $('tools');
    tools.innerHTML = '';
    const cat = t === 'god' ? ['god', 'nat'] : [t];
    TOOLS.filter(x => cat.includes(x.tab) || x.tab === 'q')
      .forEach(x => {
        const b = document.createElement('button');
        b.textContent = x.label + (x.hint ? '  •  ' + x.hint : '');
        b.dataset.tool = x.id;
        b.style.borderColor = x.col;
        tools.appendChild(b);
      });
    this.syncBrush();
  }

  pick(id) {
    const tool = TOOLS.find(x => x.id === id);
    if (!tool) return;
    this.e.tool = tool;
    [$('quick'), $('tools')].forEach(cont => {
      Array.from(cont.children).forEach(b => {
        b.className = b.dataset.tool === id ? 'on' : '';
      });
    });
    this.e.hover = -1;
  }

  syncBrush() {
    Array.from($('brush').children).forEach(b => {
      b.className = +b.dataset.b === this.e.brush ? 'on' : '';
    });
  }

  sync() {
    $('tod').value = this.e.sim.tod().toFixed(1);
    $('spd').value = this.e.sim.speed;
    Array.from($('wthr').children).forEach(b => { b.className = b.dataset.w === this.e.sim.weather ? 'on' : ''; });
    this.syncBrush();
  }

  moneyTxt(e) {
    const bal = Math.floor(e.economy.balance);
    const neg = bal < 0;
    return `<span class="st ${neg ? 'neg' : ''}"><b>${bal.toLocaleString('ru')}</b>💰${neg ? '  дефицит' : ''}</span>`;
  }

  tick(dt) {
    const e = this.e, w = e.world, sim = e.sim, ec = e.economy;
    const s = sim.s;
    const $w = $('right');
    const sel = e.sel;
    let h = '';
    if (sel >= 0 && w.obj[sel]) {
      const id = w.obj[sel], d = OBJ[id], x = sel % w.N, y = (sel / w.N) | 0;
      h = `<div class="t"><div style="width:10px;height:10px;border-radius:2px;background:${d.col}"></div><b>${d.n}</b><small>${x},${y}</small></div>`;
      if (!d.nat && !isRoad(id)) {
        h += kv('Населения', d.cap || 0) + kv('Рабочих мест', d.jobs || 0);
        h += kv('Э/э', (d.gen ? '+' : '') + (d.gen || 0) + '/' + (d.pow || 0));
        if (d.srv) h += kv('Услуга', d.srv);
        if (d.cost) h += kv('Цена', d.cost + '💰');
        if (d.upkeep) h += kv('Содержание/сутки', d.upkeep + '💰');
        h += kv('Дорога', w.conn[sel] ? 'есть' : 'нет');
      } else if (d.nat) {
        h += kv('Цена', d.cost + '💰');
      } else {
        h += kv('Цена', d.cost + '💰');
      }
      h += `<hr style="border:none;border-top:1px solid var(--l);margin:6px 0"><b>Действия</b><br>
      <button data-act="${isRoad(id) ? 'up' : 'del'}">${isRoad(id) ? 'Снять холм' : 'Снести'}</button>
      <button data-act="up">Холм +</button><button data-act="dn">Холм -</button>`;
    } else {
      h = '<div class="hint">Кликните по клетке, чтобы посмотреть информацию.</div>';
    }
    h += `<h4>Город (день ${sim.day()})</h4>`
      + kv('Население', Math.floor(sim.pop).toLocaleString('ru')) + kv('Рост/час', sim.rate.toFixed(1))
      + kv('Энергия', ((s.pow || 0)) + ' / ' + (s.use || 0) + ' МВт')
      + kv('Рабочие места', s.jobs) + kv('Услуги', Math.round(s.sv * 100) + '%')
      + kv('Бюджет', this.moneyTxt(e))
      + kv('Доход/сутки', ec.lastIncome + '💰') + kv('Расход/сутки', ec.lastExpense + '💰')
      + kv('Счастье', Math.round(s.hap * 100) + '%')
      + `<div class="bar"><i style="width:${Math.round(s.hap * 100)}%"></i></div>`;
    $w.innerHTML = h;

    const bud = $('sBud');
    if (bud) bud.innerHTML = this.moneyTxt(e);

    $('infopop').textContent = Math.floor(sim.pop).toLocaleString('ru');
    $('infohap').textContent = Math.round(s.hap * 100) + '%';
    $('infopow').textContent = Math.round((s.pw || 0) * 100) + '%';
  }
}
