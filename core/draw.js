// 画面：生气的飘着，消了气的瘫在充气垫上。所有角色都是预先算好的充气图，脸和字现场画。
import { S, best, nozzle } from './game.js';
import { CAST } from './cast.js';
import { drawFx } from './fx.js';
import { base, raw, sprite, imageOf } from './sprites.js';
const TAU = 6.28318, sin = Math.sin, cos = Math.cos, min = Math.min, max = Math.max, abs = Math.abs, INK = '#3a1f52';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, soft = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, back = u => { u = clamp(u, 0, 1) - 1; return 1 + 2.6 * u * u * u + 1.6 * u * u; };
let m = null, V = null, FONT = 'sans-serif', M = null;       // m 画布坐标，M 镜头坐标（拉远、震动）
const cam = { s: 1, ox: 0, oy: 0 };

// ---------- 字 ----------
const fits = new Map(); let fitFont = '';
function fit(ctx, s, size, w) { if (fitFont !== FONT) { fits.clear(); fitFont = FONT; } const k = s + '|' + size + '|' + (w | 0); let v = fits.get(k); if (!v) { ctx.font = '900 100px ' + FONT; const t = ctx.measureText(s).width / 100; v = Math.floor(w ? min(size, w / t) : size); if (fits.size > 160) fits.clear(); fits.set(k, v); } return v; }
export function text(ctx, s, x, y, size, color = '#ffffff', maxW = 0, edge = INK, sc = 1, rot = 0, alpha = 1) {
  size = fit(ctx, s, Math.round(size), maxW); const c = cos(rot) * m.s * sc, n = sin(rot) * m.s * sc; raw(ctx, c, n, -n, c, m.ox + x * m.s, m.oy + y * m.s); ctx.font = '900 ' + size + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; if (alpha < 1) ctx.globalAlpha = max(0, alpha);
  if (edge) { ctx.lineJoin = 'round'; ctx.strokeStyle = edge; ctx.lineWidth = max(7, size * 0.2); ctx.strokeText(s, 0, 0); } ctx.fillStyle = color; ctx.fillText(s, 0, 0); if (alpha < 1) ctx.globalAlpha = 1;
}
export function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath(); }
// 局部坐标：以 (x,y) 为原点、1 单位 = k 设计像素
function at(ctx, q, x, y, a, sx, sy, skew = 0) { const c = cos(a), n = sin(a), ax = c * sx, ay = n * sx, bx = -n * sy + c * sy * skew, by = c * sy + n * sy * skew; raw(ctx, ax * q.s, ay * q.s, bx * q.s, by * q.s, q.ox + x * q.s, q.oy + y * q.s); }
function img(ctx, id) { const e = sprite(id); if (!e) return false; const u = e[7]; ctx.drawImage(imageOf(e), e[1], e[2], e[3], e[4], -e[5] / u, -e[6] / u, e[3] / u, e[4] / u); return true; }
export function icon(ctx, id, x, y, k, alpha = 1) { at(ctx, m, x, y, 0, k, k); if (alpha < 1) ctx.globalAlpha = alpha; const ok = img(ctx, id); if (alpha < 1) ctx.globalAlpha = 1; return ok; }
export function button(ctx, r, s, down, id = 'pill') {
  const k = r.w / 332, d = down ? 0.95 : 1 + 0.012 * sin(S.time * 3); at(ctx, m, r.x + r.w / 2, r.y + r.h / 2, 0, k * d, r.h / 96 * d * (down ? 0.9 : 1)); if (!img(ctx, id)) { ctx.fillStyle = id === 'pill' ? '#7a4fe0' : '#ff8a1f'; rr(ctx, -166, -48, 332, 96, 48); ctx.fill(); } text(ctx, s, r.x + r.w / 2, r.y + r.h / 2 + (down ? 3 : 0), 40, '#ffffff', r.w - 70, id === 'pill' ? '#3d1f8f' : '#a84400', d);
}

// ---------- 背景：烤在画布上，每帧整张贴 ----------
const DAY = [['#ff9f86', '#ffd9a8', '#ff7f9d', '#ffffff'], ['#58c4ff', '#c4f1ff', '#3f8cf0', '#ffffff'], ['#a58bff', '#ffc9ec', '#7a5fe8', '#ffffff'], ['#4fd6b4', '#e2ffc9', '#1fae9a', '#ffffff'], ['#ffb52e', '#fff0a8', '#ff8a3c', '#ffffff']];
const rooms = [null]; let night = null, gnd = null, gx = 0, gy = 0;
const layer = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function clouds(c, q, list, alpha) { const e = sprite('cloud'); if (!e) return; c.globalAlpha = alpha; for (const [x, y, k] of list) { const u = k * q.s / e[7]; c.drawImage(imageOf(e), e[1], e[2], e[3], e[4], q.ox + x * q.s - e[5] * u, q.oy + y * q.s - e[6] * u, e[3] * u, e[4] * u); } c.globalAlpha = 1; }
// 三块背景各画各的：天、充气垫、夜空。一帧最多画一块，换颜色时不会一下子卡住
let kSky = '', kGnd = '', kNight = '';
function bake(canvas) {
  const w = canvas.width, h = canvas.height, hue = S.hue % DAY.length, p = DAY[hue], cx = m.ox + S.L.cx * m.s, cy = m.oy + (S.L.top + S.L.bottom) / 2 * m.s, R = 640 * m.s;
  const a = [w, h, hue, !!sprite('cloud'), S.L.top | 0].join(), b = [w, h, hue, !!sprite('mat'), S.L.floor | 0].join(), n = w + ',' + h;
  if (a !== kSky) { kSky = a; bakeSky(w, h, p, cx, cy, R); if (gnd) return; }
  if (b !== kGnd) { kGnd = b; bakeGround(w, h, p); return; }
  if (n !== kNight && (S.sky > 0 || S.big || S.time > 3)) { kNight = n; bakeNight(w, h, cx, cy, R); }
}
const reuse = (c, w, h) => { if (!c) return layer(w, h); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return c; };      // 尺寸变了也用同一张，不新建
function bakeSky(w, h, p, cx, cy, R) {
  const a = rooms[0] = reuse(rooms[0], w, h), c = a.getContext('2d'), g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, p[0]); g.addColorStop(0.85, p[1]); g.addColorStop(1, p[1]); c.globalAlpha = 1; c.fillStyle = g; c.fillRect(0, 0, w, h);
  const l = c.createRadialGradient(cx, cy, 0, cx, cy, R); l.addColorStop(0, 'rgba(255,255,255,.62)'); l.addColorStop(0.5, 'rgba(255,255,255,.2)'); l.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = l; c.fillRect(0, 0, w, h);
  clouds(c, m, [[70, S.L.top - 40, 0.62], [668, S.L.top + 250, 0.74], [40, S.L.bottom - 60, 0.86], [610, S.L.bottom + 60, 0.5], [560, 90, 0.5]], 0.55);
}
// 充气垫：一排接一排铺到底，越往下越暗；左右多画一截，震动时不露边
function bakeGround(w, h, p) {
  gx = Math.ceil(60 * m.s); gy = Math.floor(m.oy + (S.L.floor - 14) * m.s); const gh = max(8, h - gy + gx), e = sprite('mat'), W = w + gx * 2; gnd = reuse(gnd, W, h + gx); const q = gnd.getContext('2d'), top = Math.ceil(30 * m.s); q.clearRect(0, 0, W, gh); q.fillStyle = p[2]; q.fillRect(0, top, W, gh); if (!e) return;
  const sw = 640 * 0.82 * m.s, sh = e[4] / e[7] * 0.82 * m.s, x0 = gx + m.ox; for (let j = 0, y = 0; y < gh; j++, y += sh * 0.9) for (let x = x0 - Math.ceil(x0 / sw + 1) * sw + (j % 2 ? sw / 12 : 0); x < W; x += sw) q.drawImage(imageOf(e), e[1], e[2], 640 * e[7], e[4], x, y, sw + 1, sh);
  const v = q.createLinearGradient(0, 0, 0, gh); v.addColorStop(0, 'rgba(70,20,90,0)'); v.addColorStop(min(0.9, 90 * m.s / gh), 'rgba(70,20,90,.1)'); v.addColorStop(1, 'rgba(70,20,90,.55)'); q.fillStyle = v; q.fillRect(0, Math.ceil(100 * m.s), W, gh);
}
function bakeNight(w, h, cx, cy, R) {
  night = reuse(night, w, h); const n = night.getContext('2d'), s = n.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#140b3a'); s.addColorStop(0.55, '#3a2178'); s.addColorStop(1, '#7b3f9e'); n.fillStyle = s; n.fillRect(0, 0, w, h);
  const e = n.createRadialGradient(cx, cy, 0, cx, cy, R); e.addColorStop(0, 'rgba(190,150,255,.5)'); e.addColorStop(1, 'rgba(190,150,255,0)'); n.fillStyle = e; n.fillRect(0, 0, w, h);
  let sd = 7; const r = () => (sd = sd * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h, q = (1 + r() * r() * 5) * m.s; n.globalAlpha = 0.35 + r() * 0.6; n.fillStyle = r() < 0.3 ? '#ffe9a8' : '#ffffff'; n.beginPath(); n.arc(x, y, q, 0, TAU); n.fill(); } n.globalAlpha = 1;
}
function sky(ctx, canvas) {
  bake(canvas); raw(ctx, 1, 0, 0, 1, 0, 0); if (S.sky < 1) ctx.drawImage(rooms[0], 0, 0); if (S.sky > 0 && night) { ctx.globalAlpha = min(1, S.sky); ctx.drawImage(night, 0, 0); ctx.globalAlpha = 1; }
  const gx = S.gx, gy = S.gy, blow = S.big ? 1 : 0;
  for (let i = 0; i < 2 + blow * 2; i++) { const span = V.right - V.left + 400, x = V.left - 200 + ((S.time * (9 + i * 5) + i * 420) % span) + gx * 190, y = S.L.top + [-10, 330, 130, 560][i] + (i < 2 ? S.drop * 0.5 * (1 - blow) : 0) + gy * 150, k = 0.5 + (i % 2) * 0.16, a = (blow ? 0.8 - 0.55 * S.sky : 0.8 * (1 - S.sky)); if (a < 0.02) continue; at(ctx, M, x, y, gx * 0.16, k * (1 + abs(gx) * 0.25), k * (1 - abs(gx) * 0.12), gx * 0.5); ctx.globalAlpha = a; img(ctx, 'cloud'); ctx.globalAlpha = 1; }
  if (S.sky > 0.3 && blow) { base(ctx, m); ctx.strokeStyle = '#fff3c4'; ctx.lineCap = 'round'; ctx.globalAlpha = S.sky * 0.85; ctx.lineWidth = 5; ctx.beginPath(); for (let i = 0; i < 16; i++) { const x = V.left + ((i * 197 + 60) % 720) / 720 * (V.right - V.left) + gx * 40, y = V.top + 90 + (i * 311 % 1180) + gy * 40; ctx.moveTo(x, y); ctx.lineTo(x + gx * (46 + i % 3 * 26) + 0.1, y + gy * (46 + i % 3 * 26)); } ctx.stroke(); ctx.globalAlpha = 1; }
}
function ground(ctx) { const dy = S.drop * m.s; if (!gnd || gy + dy > V.bottom * m.s + m.oy + 60) return; raw(ctx, 1, 0, 0, 1, 0, 0); const sh = cam.oy - (m.oy + (S.L.top + S.L.bottom) / 2 * m.s * (1 - S.zoom)), sx = cam.ox - (m.ox + S.L.cx * m.s * (1 - S.zoom)); ctx.drawImage(gnd, Math.round(sx - gx), Math.round(gy + dy + sh)); }

// ---------- 脸 ----------
function face(ctx, h, c, mood, full) {
  const [ex, y, r, cx] = c.eye, t = S.time, sd = h.seed; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = r * 0.34;
  const bl = mood === 'angry' && (t * 0.33 + sd * 0.37) % 1 > 0.965 ? 0.14 : 1, lx = clamp(h.look || 0, -1, 1) * r * 0.3, ly = clamp(h.ly || 0, -1, 1) * r * 0.3;
  for (const s of [-1, 1]) {
    const x = cx + s * ex;
    if (mood === 'wheee') { ctx.beginPath(); ctx.moveTo(x + s * r * 0.75, y - r * 0.6); ctx.lineTo(x - s * r * 0.55, y); ctx.lineTo(x + s * r * 0.75, y + r * 0.6); ctx.stroke(); continue; }
    if (mood === 'calm') { ctx.beginPath(); ctx.arc(x, y - r * 0.3, r * 0.75, 0.42, 2.72); ctx.stroke(); continue; }
    const big = mood === 'shock' ? 1.3 : 1; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(x, y, r * big, r * big * bl, 0, 0, TAU); ctx.fill(); ctx.lineWidth = r * 0.16; ctx.stroke(); ctx.lineWidth = r * 0.34; if (bl < 1) continue;
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x + lx, y + ly + (mood === 'angry' ? r * 0.12 : 0), r * (mood === 'shock' ? 0.28 : 0.52), 0, TAU); ctx.fill(); if (mood !== 'shock') { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x + lx - r * 0.17, y + ly - r * 0.12, r * 0.17, 0, TAU); ctx.fill(); }
    if (mood === 'angry') { ctx.lineWidth = r * 0.46; ctx.beginPath(); ctx.moveTo(x + s * r * 1.25, y - r * (1.5 + full * 0.25)); ctx.lineTo(x - s * r * 0.95, y - r * (0.62 - full * 0.12)); ctx.stroke(); }
  }
  const mo = c.mouth; if (!mo) return; const x = mo[2], my = mo[0], w = mo[1]; ctx.lineWidth = w * 0.2; ctx.beginPath();
  if (mood === 'wheee' || mood === 'shock') { const q = mood === 'shock' ? 0.8 : 1 + 0.22 * sin(t * 47); ctx.fillStyle = '#8a1f45'; ctx.ellipse(x, my + w * 0.05, w * 0.42 * (mood === 'shock' ? 0.8 : 1.25), w * 0.46 * q, 0, 0, TAU); ctx.fill(); ctx.stroke(); if (mood === 'wheee') { ctx.fillStyle = '#ff7f95'; ctx.beginPath(); ctx.ellipse(x, my + w * 0.26, w * 0.28, w * 0.17, 0, 0, TAU); ctx.fill(); } return; }
  if (mood === 'calm') { ctx.arc(x, my - w * 0.4, w * 0.5, 0.5, 2.64); ctx.stroke(); return; }
  if (full > 0.75) { const z = 0.03 * w * sin(t * 40); ctx.fillStyle = '#ffffff'; rr(ctx, x - w * 0.62 + z, my - w * 0.2, w * 1.24, w * 0.44, w * 0.18); ctx.fill(); ctx.lineWidth = w * 0.13; ctx.stroke(); ctx.beginPath(); for (let i = -1; i < 2; i++) { ctx.moveTo(x + i * w * 0.31 + z, my - w * 0.18); ctx.lineTo(x + i * w * 0.31 + z, my + w * 0.22); } ctx.moveTo(x - w * 0.6 + z, my + w * 0.02); ctx.lineTo(x + w * 0.6 + z, my + w * 0.02); ctx.lineWidth = w * 0.08; ctx.stroke(); return; }
  ctx.arc(x, my + w * 0.52, w * 0.6, 3.85, 5.57); ctx.stroke();
}
function mark(ctx, x, y, s, t) {                          // 生气的青筋
  const k = s * (1 + 0.14 * sin(t * 11)); ctx.strokeStyle = '#e8112d'; ctx.lineWidth = k * 0.24; ctx.lineCap = 'round'; ctx.beginPath(); for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.2, c = cos(a), n = sin(a), p = (u, v) => [x + (u * c - v * n) * k, y + (u * n + v * c) * k], A = p(0.22, 0.95), B = p(0.3, 0.3), C = p(0.95, 0.22); ctx.moveTo(A[0], A[1]); ctx.quadraticCurveTo(B[0], B[1], C[0], C[1]); } ctx.stroke();
}

// ---------- 角色 ----------
const BODY = { clock: '#f0453f', phone: '#3a3f78', car: '#ff8a2a', monday: '#ffffff', kettle: '#1fc0b0', boss: '#ffbf95', earth: '#2f8df5' };
function plump(ctx, h, r, q = M) {
  const c = CAST[h.id], t = S.time, fly = h.st === 'fly', full = clamp((h.air - 0.6) / 0.4, 0, 1), u = fly ? clamp(h.t / (h.dur || 3.5), 0, 1) : 0, breath = fly ? 1 : 1 + 0.02 * sin(t * (2.4 + full * 3) + h.seed) + 0.05 * (full - 0.5), k = r / 150 * h.puff * breath;
  const st = fly ? clamp(Math.hypot(h.vx || 0, h.vy || 0) / 5200, 0, 0.24) * (1 - u) : 0, nz = c.nz[2] - Math.PI / 2, jx = !fly && full > 0.9 ? sin(t * 67 + h.seed) * 1.7 : 0, press = h.press ? 0.13 : 0;
  // 沿着气嘴方向拉长、压扁：先转到气嘴朝下再缩放
  const ex = h.st === 'fall' ? min(1, h.t / 0.09) : 0, a = h.a + nz, sy = k * (1 + st - h.sq * 0.55 - press) * (1 + 0.2 * ex), sx = k * (1 - st * 0.5 + h.sq * 0.42 + press * 0.9) * (1 - 0.4 * ex), sk = fly ? sin(t * 44 + h.seed) * 0.05 * (0.3 + u * 1.6) : 0; at(ctx, q, h.x + jx, h.y, a, sx, sy, sk);
  if (nz) { ctx.rotate(-nz); }
  if (!img(ctx, h.id)) { ctx.fillStyle = BODY[h.id] || '#ffb52e'; ctx.beginPath(); ctx.arc(0, 0, 128, 0, TAU); ctx.fill(); }
  if (!fly && full > 0.05 && !h.lab) { const e = sprite('flush'); if (e) { ctx.globalAlpha = full * (0.5 + 0.12 * sin(t * 8 + h.seed)); ctx.drawImage(imageOf(e), e[1], e[2], e[3], e[4], c.eye[3] - 92, (c.eye[1] + (c.mouth ? c.mouth[0] : 20)) / 2 - 78, 184, 156); ctx.globalAlpha = 1; } }
  face(ctx, h, c, h.mood, full); if (!fly && full > 0.82 && h.mood === 'angry' && h.st !== 'idle') mark(ctx, 88, -96, 26, t + h.seed);
}
function flat(ctx, h, r, x, y, rot, sx, sy, q = M, alpha = 1) {   // 瘪掉的皮，原点在底边中间
  const k = r / 150; at(ctx, q, x, y, rot, k * sx, k * sy); if (alpha < 1) ctx.globalAlpha = alpha; if (!img(ctx, h.id + '_')) { ctx.fillStyle = BODY[h.id] || '#ffb52e'; ctx.beginPath(); ctx.ellipse(0, -40, 180, 44, 0, 0, TAU); ctx.fill(); }
  const br = 1 + 0.05 * sin(S.time * 1.7 + h.seed), w = 15; ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.beginPath(); for (const s of [-1, 1]) { ctx.moveTo(s * 46 - w, -66 * br); ctx.quadraticCurveTo(s * 46, -50 * br, s * 46 + w, -66 * br); } ctx.moveTo(-12, -44 * br); ctx.quadraticCurveTo(0, -30 * br, 14, -46 * br); ctx.stroke(); ctx.fillStyle = 'rgba(255,90,120,.42)'; ctx.beginPath(); ctx.ellipse(-76, -46, 17, 10, 0, 0, TAU); ctx.ellipse(76, -46, 17, 10, 0, 0, TAU); ctx.fill(); if (alpha < 1) ctx.globalAlpha = 1;
}
export function nap(ctx, list, y, w) { list.forEach((o, i) => flat(ctx, o, 74, S.L.cx + ((i + 0.5) / list.length - 0.5) * w, y + (i % 2) * 34, (i % 2 ? 1 : -1) * 0.06, i % 2 ? -1 : 1, 1, m)); }      // 打气台下面躺着刚放过气的几个
function heap(ctx) { for (const o of S.pile) { const g = 1 + 0.012 * sin(S.time * 1.7 + o.seed); flat(ctx, o, o.R, o.x, o.y + (o.off || 0) + S.drop + 8, o.rot, o.flip * (1 + o.sq * 0.35) * g, (1 - o.sq * 0.8) / g); } }
// 气嘴一鼓一鼓地冒小泡，提示它往哪边喷
function leaky(ctx, h) {
  const e = sprite('air'), full = h.air > 0.97; if (h.st !== 'float' || h.drag || (!full && S.touched) || h.pop > 0) return; const j = nozzle(h), a = h.a + CAST[h.id].nz[2], c = cos(a), n = sin(a); base(ctx, M);
  for (let i = 0; i < 3; i++) { const u = (S.time * 0.95 + h.seed + i / 3) % 1, d = 10 + 104 * u, r = 7 + 11 * u; ctx.globalAlpha = 0.95 * (1 - u * u); if (e) ctx.drawImage(imageOf(e), e[1], e[2], e[3], e[4], j[0] + c * d - r * 1.5, j[1] + n * d - r * 1.5, r * 3, r * 3); else { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(j[0] + c * d, j[1] + n * d, r, 0, TAU); ctx.fill(); } } ctx.globalAlpha = 1;
}
function ropes(ctx, knots) {                              // 拴在一起的两个：红白麻花绳压在身后，两头在身体边上打结
  for (const h of S.things) {
    const o = h.tie && h.key < h.tie.key ? h.tie : h.drag; if (!o || h.st === 'in' || o.st === 'in') continue;
    const dx = o.x - h.x, dy = o.y - h.y, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, a = min(d * 0.45, h.R * h.puff * 0.86), b = min(d * 0.45, o.R * o.puff * 0.86), x0 = h.x + ux * a, y0 = h.y + uy * a, x1 = o.x - ux * b, y1 = o.y - uy * b, mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + (h.drag ? 0 : 46); base(ctx, M); ctx.lineCap = 'round';
    if (knots) { for (const [x, y] of [[x0, y0], [x1, y1]]) for (const [r, c] of [[13, INK], [9, '#f0453f']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x - uy * 7, y + ux * 7, r, 0, TAU); ctx.moveTo(x + uy * 7 + r, y - ux * 7); ctx.arc(x + uy * 7, y - ux * 7, r, 0, TAU); ctx.fill(); } continue; }
    for (const [w, c] of [[18, INK], [11, '#fff3d6']]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke(); }
    const n = clamp(Math.hypot(x1 - x0, y1 - y0) / 17 | 0, 3, 26); ctx.strokeStyle = '#f0453f'; ctx.lineWidth = 6; ctx.lineCap = 'butt'; ctx.beginPath(); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, q = 1 - t, x = q * q * x0 + 2 * q * t * mx + t * t * x1, y = q * q * y0 + 2 * q * t * my + t * t * y1, tx = q * (mx - x0) + t * (x1 - mx), ty = q * (my - y0) + t * (y1 - my), l = Math.hypot(tx, ty) || 1, cx = tx / l, cy = ty / l; ctx.moveTo(x - cx * 4 - cy * 5.5, y - cy * 4 + cx * 5.5); ctx.lineTo(x + cx * 4 + cy * 5.5, y + cy * 4 - cx * 5.5); } ctx.stroke();
  }
}
function things(ctx, lay) { for (const h of S.things) { if ((h.st === 'fly' ? 2 : h.st === 'fall' ? 0 : 1) !== lay) continue;      // 从后到前：飘落的皮、台词、活着的、正在飞的
     if (h.st === 'in' && h.t < 0) continue; if (h.st === 'fall' && h.t < 0.1) { plump(ctx, h, h.R); continue; } if (h.st === 'fall') { const u = min(1, (h.t - 0.1) / 0.14), r = h.R; flat(ctx, h, r, h.x, h.y + r * 0.34, h.a, 0.72 + 0.28 * u, 1.5 - 0.5 * u); } else { plump(ctx, h, h.R); leaky(ctx, h); } } }
function perch(ctx, g) {                                  // 大家伙最后瘫在哪儿：地球躺月牙，月亮躺地球，太阳躺云
  const u = g.st === 'fly' ? soft((g.t - (g.id === 'earth' ? 0.7 : 1.2)) / 0.8) : g.st === 'drape' || g.st === 'calm' ? 1 : g.st === 'dawn' ? 1 - (g.gone || 0) : 0; if (u <= 0) return; const sway = sin(S.time * 1.1) * 0.03, dy = (1 - u) * 420 + (g.st === 'dawn' ? (g.gone || 0) * -900 - (1 - u) * 420 : 0);
  if (g.id === 'earth') { at(ctx, M, g.px - 10, g.py - 74 + dy, -0.62 + sway, 1.95, 1.95); img(ctx, 'hook'); } else if (g.id === 'moon') { at(ctx, M, g.px, g.py + 560 + dy, S.time * 0.05, 3.9, 3.9); img(ctx, 'earth'); } else { at(ctx, M, g.px, g.py + 60 + dy, 0, 2.2, 2.2); img(ctx, 'cloud'); }
}
function giant(ctx) {
  const g = S.big; if (!g) return; const back = g.st === 'fly' && g.back, r = g.r * g.k * (g.far || 1); if (back) plump(ctx, g, r); perch(ctx, g); if (back) return;
  if (g.st !== 'drape' && g.st !== 'calm' && g.st !== 'dawn') { plump(ctx, g, r); return; }
  const c = g.st === 'drape' ? soft(g.t / 0.3) : 1, up = g.st === 'dawn' ? (g.gone || 0) * -1100 : 0, br = 1 + 0.02 * sin(S.time * 1.5); flat(ctx, g, g.lr, g.x, g.y + 40 + up, g.a, (g.flip || 1) * (0.7 + 0.3 * c) * (1 + g.sq * 0.3), (1.35 - 0.35 * c) * (1 - g.sq * 0.7) * br);
  // 这一轮的皮，一张张叠在它头上
  for (const o of g.quilt) { if (o.t < 0) continue; const lean = sin(S.time * 1.5) * 2.4 * (o.i + 1); flat(ctx, o, 88, g.x + (o.i % 2 ? 13 : -13) + lean, g.y - 78 - o.i * 41 * (1 + g.sq * -0.2) - o.y + up, (o.i % 2 ? 0.05 : -0.05) + lean * 0.003, o.flip * (1 + o.sq * 0.35), 1 - o.sq * 0.7); }
  if (g.st === 'calm') for (let i = 0; i < 3; i++) { const u = (g.t * 0.42 + i / 3) % 1; if (g.t * 0.42 + i / 3 < 1) continue; text(ctx, 'z', g.x + 150 + 46 * u + sin(u * 9) * 12, g.y - 40 - 150 * u, 30 + 26 * u, '#e6d8ff', 0, INK, 1, 0.2, sin(u * 3.14)); }
}

// ---------- 字和提示 ----------
function hud(ctx, H) {
  const q = S.say, g = S.big; if (S.mode === 'run' && !S.touched && S.round === 1 && S.wave === 0) { const e = sprite('title'), k = min(0.9, H.w / 660); at(ctx, m, H.cx, H.ty + sin(S.time * 2) * 4, sin(S.time * 1.3) * 0.012, k, k); if (!e || !img(ctx, 'title')) text(ctx, '消消气', H.cx, H.y, 120, '#ffffff', H.w); text(ctx, '点一下，帮它把气放掉', H.cx, H.ty + 122 * k + 26, 38, '#ffffff', H.w); return; }
  if (g && g.st !== 'calm' && g.st !== 'dawn') { if (g.st === 'rise' || g.st === 'wait') text(ctx, '连' + CAST[g.id].name + '都气鼓鼓的', H.cx, H.y - 10, 58, '#ffffff', H.w, INK, back(g.t * 2 + (g.st === 'wait' ? 1 : 0))); return; }
  if (S.all > 0) { const t = 1.7 - S.all, a = min(1, S.all / 0.25); text(ctx, S.allSay, H.cx, H.y, 84, '#ffe25a', H.w, INK, 0.4 + 0.6 * back(min(1, t * 4)), 0, a); return; }
  if (q && q.big) {
    const s = S.roundBest > 1 ? '一口气带走 ' + S.roundBest + ' 个' + (S.record ? '，新纪录！' : '') : '一共消了 ' + S.total + ' 口气'; let k = 0, x = 0; for (let v = S.seen & 0x1fffff; v; v &= v - 1) k++; for (let v = S.seen >>> 21; v; v &= v - 1) x++;
    text(ctx, q.s, H.cx, H.y - 14, 88, '#ffe25a', H.w, INK, 0.5 + 0.5 * back(min(1, q.t * 5))); if (q.who) text(ctx, q.who, H.cx, H.y + 60, 40, '#ffffff', H.w, INK, 1, 0, soft(q.t * 1.5 - 0.3)); text(ctx, s, H.cx, H.y + 108, 30, '#e6d8ff', H.w, INK, 1, 0, soft(q.t * 1.5 - 0.9)); text(ctx, (k < 21 ? '消过气的 ' + k + '/21' : '全世界都消气了') + (x ? ' · 稀有 ' + x + '/3' : ''), H.cx, H.y + 150, 28, '#c9b2ff', H.w, INK, 1, 0, soft(q.t * 1.5 - 1.2)); return;
  }
  if (q && q.boom && q.t < 2.3) { const a = min(1, (2.3 - q.t) / 0.3), p = back(min(1, q.t * 5)); text(ctx, q.s, H.cx, H.y, 80, '#ffe25a', H.w, INK, 0.5 + 0.5 * p, 0, a); text(ctx, q.n ? '震得 ' + q.n + ' 个一起漏' : '打太满啦', H.cx, H.cap, 40, '#ffffff', H.w, INK, 1, 0, a); return; }
  if (q && q.n > 1 && q.t < 1.9) { text(ctx, '一口气 ' + q.n + ' 个', H.cx, H.y, 60, '#ffe25a', H.w, INK, 1 + 0.4 * max(0, 1 - q.t * 5), 0, min(1, (1.9 - q.t) / 0.3)); return; }
  if (S.mode === 'run' && S.tip && S.tipT < 3.4 && S.tipT > 0.25) text(ctx, S.tip, H.cx, H.y, 44, '#ffffff', H.w, INK, 0.6 + 0.4 * back(min(1, (S.tipT - 0.25) * 4)), 0, min(1, (3.4 - S.tipT) / 0.3));
}
function words(ctx, H) {                                  // 台词从它自己那张皮上冒出来，画在活着的角色后面，不挡脸和气嘴
  const top = S.mode === 'lab' ? min(S.L.floor - S.tall - 66, S.L.labY - S.L.labR * 1.25 - 40) : S.L.floor - S.tall - 66, dim = S.big ? 1 - S.big.t * 5 : 1; for (const w of S.words) { const t = S.time - w.at, end = w.end || w.at + 1.7; if (t < 0 || S.time > end || dim <= 0 || (S.big && S.big.st !== 'rise')) continue; const z = fit(ctx, w.s, 44, H.w), half = z * w.s.length * 0.5 + 10, x = clamp(w.o.x, S.L.cx - H.w / 2 + min(half, H.w / 2), S.L.cx + H.w / 2 - min(half, H.w / 2)); text(ctx, w.s, x, top - w.row * 54 - 10 * min(1, t * 3), 44, w.rare ? '#ffe25a' : '#ffffff', H.w, INK, 0.3 + 0.7 * back(min(1, t * 6)), 0, min(1, (end - S.time) / 0.2, dim)); }
}
function talk(ctx, H) {                                   // 撞上一个弹一个数
  for (const n of S.nums) { const u = n.t / 0.6; if (u < 1) text(ctx, String(n.n), n.x, n.y - 60 * u, 96, '#ffe25a', 0, INK, 0.4 + 0.6 * back(min(1, n.t * 8)), 0, min(1, (1 - u) * 3)); }
  for (const h of S.things) { if (h.said > 0) text(ctx, '还有一件事！', clamp(h.x, S.L.cx - 90, S.L.cx + 90), h.y - h.R < S.L.top + 30 ? h.y + h.R + 44 : h.y - h.R - 34, 44, '#ffe25a', H.w, INK, back(min(1, (1.6 - h.said) * 5))); else if (h.again && h.st === 'float' && !h.drag) { base(ctx, M); const y = h.y - h.R * 1.02 - 26; ctx.fillStyle = '#ffffff'; ctx.strokeStyle = INK; ctx.lineWidth = 6; rr(ctx, h.x - 46, y - 24, 92, 44, 22); ctx.fill(); ctx.stroke(); ctx.fillStyle = INK; ctx.beginPath(); for (let i = -1; i < 2; i++) { const r = 5.5 + 2 * max(0, sin(S.time * 5 - i)); ctx.moveTo(h.x + i * 24 + r, y - 2); ctx.arc(h.x + i * 24, y - 2, r, 0, TAU); } ctx.fill(); } }
}
function hand(ctx, x, y, t) { const u = (t % 1.5) / 1.5, d = u < 0.32 ? soft(u / 0.32) : u < 0.5 ? 1 : 1 - soft((u - 0.5) / 0.3); base(ctx, m); if (u > 0.32 && u < 0.75) { const q = (u - 0.32) / 0.43; ctx.globalAlpha = 0.8 * (1 - q); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 9 * (1 - q) + 2; ctx.beginPath(); ctx.arc(x, y, 20 + 66 * q, 0, TAU); ctx.stroke(); } at(ctx, m, x + 22 + 26 * (1 - d), y + 96 + 34 * (1 - d), -0.2, 0.62 - 0.05 * d, 0.62 - 0.05 * d); ctx.globalAlpha = 0.86; img(ctx, 'hand'); ctx.globalAlpha = 1; }
function hints(ctx) {
  if (S.mode !== 'run') return; const g = S.big; if (g) { if (g.st === 'wait' && g.t > (S.rounds ? 3.5 : 0.7)) hand(ctx, g.x + 40, g.y + g.r * 0.5, g.t); return; }
  if (S.things.some(h => h.st === 'fly')) return; const w = !S.touched ? 0.25 : S.round === 1 && S.total < 3 ? 2.2 : 5.5; if (S.idle < w) return; const b = best(); if (!b) return; const z = CAST[b.id].nz, side = z[0] > 60 ? -1 : 1; hand(ctx, b.x + side * b.R * 0.55, b.y + b.R * (z[1] > 60 ? 0.2 : 0.42), S.idle - w);      // 指着眼下最可能连上的那个，指尖让开气嘴
}
export function render(ctx, app, H) {
  m = app.mat; V = app.view; FONT = app.font; const L = S.L, z = S.zoom, sh = S.shake > 0.4 ? S.shake * m.s : 0, cx = L.cx, cy = (L.top + L.bottom) / 2; cam.s = m.s * z; cam.ox = m.ox + cx * m.s * (1 - z) + sin(S.time * 91) * sh * 0.7; cam.oy = m.oy + cy * m.s * (1 - z) + cos(S.time * 77) * sh; M = cam;
  sky(ctx, app.canvas); ground(ctx); heap(ctx); drawFx(ctx, M, false); things(ctx, 0); words(ctx, H); ropes(ctx, false); things(ctx, 1); giant(ctx); things(ctx, 2); ropes(ctx, true); drawFx(ctx, M, true); talk(ctx, H); hud(ctx, H); hints(ctx);
}
