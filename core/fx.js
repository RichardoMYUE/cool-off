// 粒子：固定大小的池子，一帧不新建对象。画质降档时少喷一些。
import { S } from './game.js';
import { base, raw, imageOf, sprite } from './sprites.js';
const N = 220, F = n => new Float32Array(n), x = F(N), y = F(N), vx = F(N), vy = F(N), life = F(N), full = F(N), size = F(N), rot = F(N), vr = F(N), grav = F(N), kind = new Uint8Array(N), col = new Array(N).fill('#fff');
const AIR = 0, RING = 1, DOT = 2, CONF = 3, STAR = 4, SCRAP = 5;
let head = 0; const R = (a, b) => a + Math.random() * (b - a), FEST = ['#ffe25a', '#ff7ab8', '#6fd0ff', '#ffffff', '#8df0b8'];
function add(k, px, py, ux, uy, l, s, c = '#ffffff', g = 0) { const i = head; head = (head + 1) % N; kind[i] = k; x[i] = px; y[i] = py; vx[i] = ux; vy[i] = uy; life[i] = full[i] = l; size[i] = s; col[i] = c; grav[i] = g; rot[i] = R(0, 6.28); vr[i] = R(-8, 8); }
export function clearFx() { life.fill(0); }
export function burst(type, px, py, n, a = 0, p = 1) {
  n = Math.ceil(n * Math.max(0.4, S.q)); const c = Math.cos(a), s = Math.sin(a);
  switch (type) {
    case 'trail': { const v = R(120, 330) * (0.4 + p), w = R(-0.35, 0.35); add(AIR, px + R(-6, 6), py + R(-6, 6), Math.cos(a + w) * v, Math.sin(a + w) * v, R(0.35, 0.6), R(20, 34) * (0.6 + 0.6 * p)); break; }
    case 'gale': { const v = R(260, 620), w = R(-0.4, 0.4); add(AIR, px + R(-40, 40), py + R(-40, 40), Math.cos(a + w) * v, Math.sin(a + w) * v, R(0.45, 0.8), R(48, 92)); break; }
    case 'cover': for (let i = 0; i < n; i++) add(AIR, px + R(-22, 22) * p, py + R(-18, 18) * p, R(-60, 60), R(-60, 30), R(0.3, 0.42), R(62, 78) * p); break;
    case 'jet': for (let i = 0; i < n; i++) { const w = R(-0.5, 0.5), v = R(200, 760) * (n > 15 ? 1.5 : 1); add(AIR, px + c * 10, py + s * 10, Math.cos(a + w) * v, Math.sin(a + w) * v, R(0.35, 0.75), R(26, 48) * (n > 15 ? 1.7 : 1)); } add(RING, px, py, 0, 0, 0.28, n > 15 ? 190 : 80); break;
    case 'puff': for (let i = 0; i < n; i++) { const w = R(0, 6.28); add(AIR, px, py, Math.cos(w) * R(60, 220), Math.sin(w) * R(60, 220), R(0.3, 0.5), R(20, 34)); } break;
    case 'dust': for (let i = 0; i < n; i++) { const d = i % 2 ? 1 : -1; add(AIR, px + d * R(20, 60), py - 6, d * R(110, 300), -R(10, 70), R(0.35, 0.6), R(18, 34)); } break;
    case 'hit': add(RING, px, py, 0, 0, 0.22, 60); for (let i = 0; i < n; i++) { const w = i / n * 6.28 + R(-0.2, 0.2), v = R(260, 460); add(STAR, px, py, Math.cos(w) * v, Math.sin(w) * v, R(0.22, 0.36), R(14, 24), '#fff3a0'); } break;
    case 'tap': add(RING, px, py, 0, 0, 0.3, 54); for (let i = 0; i < n; i++) { const w = R(0, 6.28); add(AIR, px, py, Math.cos(w) * 120, Math.sin(w) * 120, 0.3, R(12, 20)); } break;
    case 'win': for (let i = 0; i < n; i++) { const d = i % 2 ? 1 : -1; add(CONF, S.L.cx + d * Math.min(330, S.L.w * 0.7), S.L.bottom, -d * R(-60, 260), -R(700, 1400), R(1, 1.7), R(13, 24), FEST[i % 5], 1250); } break;
    case 'star': for (let i = 0; i < n; i++) { const w = i / n * 6.28; add(STAR, px + Math.cos(w) * R(120, 260), py + Math.sin(w) * R(120, 260), Math.cos(w) * 24, Math.sin(w) * 24, R(0.9, 1.7), R(16, 30), '#fff6c8'); } break;
    case 'boom': for (let i = 0; i < n; i++) { const w = R(0, 6.28), v = R(260, 1150); if (i % 3) add(SCRAP, px, py, Math.cos(w) * v, Math.sin(w) * v, R(0.7, 1.3), R(16, 34), FEST[i % 5], 1300); else add(AIR, px, py, Math.cos(w) * v * 0.7, Math.sin(w) * v * 0.7, R(0.4, 0.8), R(50, 100)); } add(RING, px, py, 0, 0, 0.4, 320); break;
  }
}
export function stepFx(dt) {
  const d = Math.exp(-dt * 3.4), e = Math.exp(-dt * 0.8);
  for (let i = 0; i < N; i++) { if (life[i] <= 0) continue; life[i] -= dt; const k = kind[i]; if (k === RING) continue; const q = k === AIR || k === STAR ? d : e; vx[i] *= q; vy[i] = vy[i] * q + grav[i] * dt; x[i] += vx[i] * dt; y[i] += vy[i] * dt; rot[i] += vr[i] * dt; }
}
export function drawFx(ctx, m, front) {
  const air = sprite('air');
  for (let i = 0; i < N; i++) {
    if (life[i] <= 0) continue; const k = kind[i]; if ((k === AIR) === front) continue; const u = life[i] / full[i];
    if (k === AIR) { const s = size[i] * (1.9 - 1.15 * u); ctx.globalAlpha = Math.min(1, u * 1.5) * 0.82; base(ctx, m); if (air) ctx.drawImage(imageOf(air), air[1], air[2], air[3], air[4], x[i] - s, y[i] - s, s * 2, s * 2); else { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x[i], y[i], s * 0.8, 0, 6.2832); ctx.fill(); } }
    else if (k === RING) { const s = size[i] * (1.25 - u * 0.95); base(ctx, m); ctx.globalAlpha = u; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3 + 9 * u; ctx.beginPath(); ctx.arc(x[i], y[i], s, 0, 6.2832); ctx.stroke(); }
    else if (k === STAR) { const s = size[i] * Math.sin(Math.min(1, u * 1.2) * 3.1416) + 1; base(ctx, m); ctx.globalAlpha = 1; ctx.fillStyle = col[i]; ctx.beginPath(); const px = x[i], py = y[i]; ctx.moveTo(px, py - s); ctx.quadraticCurveTo(px, py, px + s, py); ctx.quadraticCurveTo(px, py, px, py + s); ctx.quadraticCurveTo(px, py, px - s, py); ctx.quadraticCurveTo(px, py, px, py - s); ctx.fill(); }
    else { const c = Math.cos(rot[i]) * m.s, n = Math.sin(rot[i]) * m.s, f = Math.cos(rot[i] * 1.7); raw(ctx, c, n, -n * f, c * f, m.ox + x[i] * m.s, m.oy + y[i] * m.s); ctx.globalAlpha = Math.min(1, u * 3); ctx.fillStyle = col[i]; const s = size[i]; if (k === SCRAP) { ctx.beginPath(); ctx.moveTo(-s, -s * 0.5); ctx.lineTo(s * 0.7, -s * 0.8); ctx.lineTo(s, s * 0.4); ctx.lineTo(-s * 0.3, s * 0.8); ctx.fill(); } else ctx.fillRect(-s / 2, -s / 3, s, s * 0.66); }
  }
  ctx.globalAlpha = 1;
}
export const alive = () => { let n = 0; for (let i = 0; i < N; i++) if (life[i] > 0) n++; return n; };
