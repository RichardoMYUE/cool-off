// 详情页：打气台。挑一个最让你来气的，按住打气，拖着瞄准，松手放飞；打过头会气炸，把满屏都震漏气。
import { S, arrange, press, cancel, commit, openLab, choose, labDown, labMove, labUp } from '../core/game.js';
import { render as draw, text, rr, icon, nap } from '../core/draw.js';
import { SMALL, CAST, bit } from '../core/cast.js';
import { base } from '../core/sprites.js';
const hit = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
export function createScene() {
  let app = null, pr = null, cells = [], box = null; const hud = { cx: 360, y: 300, cap: 380, w: 500 };
  function layout() {
    const s = app.safe, b = app.centeredBand(s.top, s.top + 200), c = app.centeredBand(s.bottom - 300, s.bottom), w = Math.min(600, c.width), l = c.cx - w / 2, cw = w / 6, L = S.L; hud.cx = b.cx; hud.w = b.width; hud.y = s.top + 62; hud.cap = hud.y + 82; hud.ty = hud.y;
    const top = s.bottom - 288; box = { x: l - 12, y: top, w: w + 24, h: 288 }; cells = SMALL.map((id, i) => ({ id, x: l + (i % 6) * cw, y: top + 12 + Math.floor(i / 6) * 88, w: cw, h: 88 }));
    L.cx = c.cx; L.w = Math.min(560, w); L.x0 = app.view.left; L.x1 = app.view.right; L.y0 = app.view.top + 40; L.floor = top - 26; L.top = hud.cap + 66; L.labR = 116; L.labX = L.cx; L.labY = L.floor - 88; L.bottom = Math.max(L.top + 160, L.labY - 190); if (S.mode === 'lab') arrange(true);
  }
  return {
    mount(a) { app = a; pr = null; layout(); openLab(); arrange(true); }, unmount() { labUp(true); cancel(); pr = null; app = null; }, onLayout() { layout(); }, cancelPress() { labUp(true); cancel(); pr = null; },
    onPointer(type, p, e) {
      if (type === 'pointerdown') { if (pr || !app.isPointInteractive(p)) return; const cell = cells.find(r => hit(p, r)); pr = { id: e.pointerId, p, cell, pump: false }; if (cell) return; pr.pump = labDown(p); if (!pr.pump) press(p); return; }
      if (!pr || e.pointerId !== pr.id) return; if (type === 'pointermove') { if (pr.pump) labMove(p); return; }
      const q = pr; pr = null; if (type === 'pointercancel') { labUp(true); cancel(); return; } if (type !== 'pointerup') return;
      if (q.pump) labUp(false); else if (q.cell) { if (hit(p, q.cell)) { S.touched = true; choose(q.cell.id); } } else commit(q.p);
    },
    render(ctx) {
      draw(ctx, app, hud); const m = app.mat, b = S.lab; if (!b) return; const h = b.main;
      if (h && b.hold) {                                    // 气压表和准星
        const u = Math.min(1, (h.air - 0.55) / 1.15), R = h.R * h.puff + 34; base(ctx, m); ctx.lineCap = 'round'; ctx.lineWidth = 15; ctx.strokeStyle = 'rgba(58,31,82,.35)'; ctx.beginPath(); ctx.arc(h.x, h.y, R, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke(); ctx.strokeStyle = u > 0.92 ? (Math.sin(S.time * 30) > 0 ? '#ffffff' : '#ff2f4f') : u > 0.6 ? '#ff8a1f' : '#ffe25a'; ctx.beginPath(); ctx.arc(h.x, h.y, R, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * u) + 0.01); ctx.stroke();
        ctx.fillStyle = '#ffffff'; for (let i = 0; i < 6; i++) { const d = R + 34 + i * 34 + (S.time * 70) % 34; ctx.globalAlpha = 1 - (d - R - 34) / 210; ctx.beginPath(); ctx.arc(h.x + Math.cos(b.aim) * d, h.y + Math.sin(b.aim) * d, 9 - i * 0.7, 0, 6.2832); ctx.fill(); } ctx.globalAlpha = 1;
      }
      const q = S.say; if (S.all <= 0 && !(q && q.boom && q.t < 2.3) && !(q && q.n > 1 && q.t < 1.9)) { text(ctx, h && b.hold ? (h.air > 1.6 ? '要炸了要炸了！' : '拖着瞄准，松手放飞') : b.secs ? '飞了 ' + b.secs.toFixed(1) + ' 秒' : '谁最让你来气？', hud.cx, hud.y, 58, '#ffffff', hud.w); text(ctx, h && b.hold ? '打得越满，窜得越久' : '按住' + CAST[b.id].name + '，使劲打气', hud.cx, hud.cap - 16, 34, '#ffffff', hud.w); }
      if (S.all <= 0 && !(q && q.boom && q.t < 2.3)) { const n = b.size, y = hud.cap + 32, got = Math.max(0, Math.min(n, q && q.boom ? 0 : b.n - 1)), t = '一口气带走全部 ' + n + ' 个', tw = 30 * 8.2, w = tw + 16 + n * 30, x0 = hud.cx - w / 2; text(ctx, t, x0 + tw / 2, y, 30, '#ffffff', tw); base(ctx, m); for (let i = 0; i < n; i++) { ctx.beginPath(); ctx.arc(x0 + tw + 30 + i * 30, y, 10, 0, 6.2832); ctx.fillStyle = i < got ? '#ffe25a' : 'rgba(58,31,82,.35)'; ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke(); } }
      if (S.keep && app.view.bottom - box.y - box.h > 120) nap(ctx, S.keep.pile.slice(-5), box.y + box.h + 86, box.w + 60);
      base(ctx, m); ctx.fillStyle = 'rgba(255,255,255,.92)'; rr(ctx, box.x, box.y, box.w, box.h, 34); ctx.fill();
      for (const r of cells) { const on = r.id === b.id, down = pr && pr.cell === r; base(ctx, m); if (on) { ctx.fillStyle = '#ffd34a'; rr(ctx, r.x + 5, r.y + 3, r.w - 10, r.h - 6, 24); ctx.fill(); } icon(ctx, r.id, r.x + r.w / 2, r.y + r.h / 2 + 1, (on ? 0.265 : 0.245) * (down ? 0.88 : 1)); if (S.seen & bit(r.id)) { base(ctx, m); const x = r.x + r.w - 20, y = r.y + 20; ctx.fillStyle = '#2fbf71'; ctx.beginPath(); ctx.arc(x, y, 12, 0, 6.2832); ctx.fill(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(x - 5.5, y); ctx.lineTo(x - 1, y + 4.5); ctx.lineTo(x + 6, y - 4); ctx.stroke(); } }
    },
  };
}
