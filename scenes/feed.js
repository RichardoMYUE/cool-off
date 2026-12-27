// 信息流：只认独立单击。按下时先有反应，抬手或按满 0.15 秒算一下；手指一滑就取消，那是在翻页。
import { S, arrange, press, cancel, commit, closeLab } from '../core/game.js';
import { render as draw, button } from '../core/draw.js';
import { CAST } from '../core/cast.js';
const SLOP = 9, hit = (p, r) => r && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
export function createScene() {
  let app = null, pr = null, entry = null; const hud = { cx: 360, y: 300, cap: 380, w: 430 };
  function layout() {
    const s = app.safe, b = app.centeredBand(s.top, s.top + 200), L = S.L; hud.cx = b.cx; hud.w = Math.min(600, b.width); hud.y = s.top + 74; hud.cap = hud.y + 96; hud.ty = s.top + 88;
    const c = app.centeredBand(s.top + 260, s.bottom - 120); L.cx = c.cx; L.w = Math.min(560, c.width); L.x0 = app.view.left; L.x1 = app.view.right; L.y0 = app.view.top + 40; L.floor = s.bottom - 4; L.top = hud.cap + 40; L.bottom = L.floor - 150;
    const e = app.placeCenteredHitbox({ width: 300, height: 96, hardMinWidth: 200, preferredY: L.floor - 62, bottomGap: 8 }); entry = { x: e.x, y: e.y, w: e.width, h: e.height };
    if (S.mode === 'run') arrange(true);
  }
  const over = () => S.big && S.big.st === 'calm' && S.big.t > 0.5,
    entryOn = () => over() || (!S.big && S.idle > 5 && S.things.length > 0 && S.things.every(h => h.st === 'float'));      // 第一屏只教一件事：放气。安静下来，或者停手五秒以上，才露出打气台入口
  const fire = () => { const q = pr; q.done = true; if (q.on === 'play') commit(q.p); };
  return {
    mount(a) { app = a; pr = null; closeLab(); layout(); arrange(true); }, unmount() { cancel(); pr = null; app = null; }, onLayout() { layout(); }, cancelPress() { cancel(); pr = null; },
    update(dt) { if (pr && !pr.done && pr.on === 'play' && (pr.t += dt) > 0.15) fire(); },
    onPointer(type, p, e) {
      if (type === 'pointerdown') {
        if (pr && e.timeStamp - pr.time < 750) return; const on = entryOn() && hit(p, entry) ? 'entry' : 'play'; if (on === 'play' && !app.isPointInteractive(p)) return;
        pr = { id: e.pointerId, x: e.clientX, y: e.clientY, p, time: e.timeStamp, t: 0, on, done: false }; if (on === 'play') press(p); return;
      }
      if (!pr || e.pointerId !== pr.id) return;
      if (type === 'pointercancel' || Math.hypot(e.clientX - pr.x, e.clientY - pr.y) > SLOP) { if (!pr.done) cancel(); pr = null; return; }
      if (type !== 'pointerup') return; const q = pr; if (!q.done) fire(); pr = null; if (q.on === 'entry' && hit(p, entry)) return 'enter-detail';
    },
    render(ctx) { draw(ctx, app, hud); if (entryOn()) button(ctx, entry, '把' + CAST[S.last].short + '撑爆', pr && pr.on === 'entry'); },
  };
}
