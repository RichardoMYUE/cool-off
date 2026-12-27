// 规则和手感：气鼓鼓的东西飘着，点一下就漏气乱窜，撞到谁谁也跟着漏，瘪了落下来堆成一堆。
// 没有失败，没有倒计时。一批放完换一批，两三批之后来一个大家伙，然后安静一会儿，再从头鼓起来。
import { CAST, SMALL, BIG, ORDER, MUST, TIP, RARE, FLY, bit, today, voiceOf } from './cast.js';
import { audio } from './audio.js';
import { burst, clearFx, stepFx } from './fx.js';
const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, min = Math.min, max = Math.max, abs = Math.abs, hypot = Math.hypot, rnd = Math.random;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => a - TAU * Math.round(a / TAU);
export const COLS = 40;                                    // 软皮堆的高度图：横向 40 格
export const S = {
  mode: 'run', q: 1, time: 0, round: 1, wave: 0, things: [], pile: [], next: 0, touched: false, idle: 0,
  // 布局由场景给：场地、地面、墙
  L: { cx: 360, w: 430, top: 420, bottom: 980, floor: 1180, x0: 0, x1: 720, y0: 0, labX: 360, labY: 1000, labR: 90 },
  say: null, total: 0, best: 0, rounds: 0, seen: 0, record: false, roundN: 0, roundBest: 0, skill: 0.4,
  big: null, bigs: 0, slow: 0, freeze: 0, shake: 0, zoom: 1, sky: 0, drop: 0, hue: 0, flash: 0, wind: 0,
  words: [], wordAt: 0, tall: 0, nums: [], tip: '', tipT: 9, all: 0, allN: 0, allSay: '', almost: 0, last: 'clock', roster: [], said: {}, count: 1, gx: 0, gy: 0, swapAt: 0, duds: 0, started: false,
  lab: null, height: new Float32Array(COLS), pressed: null, onSave() {}, vibrate() {},
};
const buzz = k => S.vibrate(k);

// ---------- 摆位 ----------
const ROWS = { 1: [1], 2: [2], 3: [1, 2], 4: [2, 2], 5: [2, 1, 2], 6: [2, 2, 2], 7: [2, 3, 2] };
function place() {
  const L = S.L, list = S.things.filter(h => h.home && !h.lab), n = list.length; if (!n) return;
  if (S.mode === 'lab') { const n = S.lab.size; list.forEach(h => { const i = h.slot, k = (i + 0.5) / n; h.hx = L.cx + (k - 0.5) * L.w * 0.96; h.hy = L.top + (i % 2 ? 0.72 : 0.26) * (L.bottom - L.top); h.R = h.R0 = min(88, L.w / n * 0.62) * CAST[h.id].size; }); return; }
  const rows = ROWS[S.count] || [2, 3, 2], H = L.bottom - L.top, wide = max(...rows), rh = H / rows.length, r = min(n === 1 && S.count === 1 ? 196 : 134, L.w / wide * 0.56, rh * 0.62);
  let i = 0; for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[y]; x++, i++) {
    const h = list.find(t => t.slot === i); if (!h) continue; const gap = L.w / wide, stag = rows[y] < wide && wide > 1 ? 0 : 0;
    h.hx = L.cx + (x - (rows[y] - 1) / 2) * gap + stag; h.hy = L.top + rh * (y + 0.5) + (rows[y] > 1 ? (x % 2 ? 1 : -1) * rh * 0.1 : 0); h.R = h.R0 = r * CAST[h.id].size;
  }
}
export function arrange(quick) { place(); if (quick) for (const h of S.things) if (h.st === 'float' || h.st === 'in') { h.x = h.hx; h.y = h.hy; } rebuildPile(); }

let uid = 0;
const mk = (id, slot, delay) => ({ id, slot, key: ++uid, st: 'in', t: -delay, home: true, x: 0, y: 0, vx: 0, vy: 0, hx: 0, hy: 0, a: 0, va: 0, R: 80, air: 0.55, puff: 0, sq: 0, sv: 0, dir: 0, seed: rnd() * 10, sway: 0, swayC: 0, breath: null, mood: 'angry', pop: 0, step: 0, look: 0, ly: 0, again: false, bumped: 0, tie: null, drag: null, R0: 80, solo: false });

// ---------- 一批 ----------
function pick(n) {
  if (S.round === 1) { const f = today(); if (S.wave === 1) return [f, ...ORDER[1].filter(id => id !== f)].slice(0, n); if (S.wave === 2) return ORDER[2].filter(id => !S.roster.includes(id)).slice(0, n); return ORDER[0]; }
  const out = (S.wave === 0 && MUST[S.round] || []).slice(), left = f => { const a = SMALL.filter(id => !out.includes(id) && f(id)); return a.splice(rnd() * a.length | 0, 1)[0]; };
  for (let i = 0; i < 2 && out.length < n; i++) { const id = left(id => !(S.seen & bit(id))); if (id) out.push(id); }      // 每批最多两张新面孔，留着慢慢见
  while (out.length < n) out.push(left(id => !S.lastWave.includes(id)) || left(() => true));
  return out.map(id => RARE[id] && rnd() < 0.06 ? RARE[id] : id);
}
const WIDE = 0.75, WM = 0, WL = 1.2, TRY = 120, HI = 3.2, MA = 4, DU = 1.2, TILT = 0.9;
const PLAN = r => r === 1 ? [1, 3, 5] : r === 2 ? [4, 6] : r % 2 ? [5, 7] : [6, 7];
// 只看气嘴，顺着“反方向飞、撞到谁、谁再往哪飞”推一遍，能连着带走几个
function ahead(f, th, seen) { let b = null, bd = 640; const c = cos(th), n = sin(th); for (const o of S.things) { if (o.st === 'fly' || o.st === 'fall' || seen.includes(o)) continue; const dx = o.hx - f.hx, dy = o.hy - f.hy, al = dx * c + dy * n; if (al > 0 && al < bd && abs(dy * c - dx * n) < (f.R + o.R) * WIDE) { bd = al; b = o; } } return b; }
export function reach(h, still) { const seen = [h], q = [h]; while (q.length) { const f = q.shift(); if (f.tie && !seen.includes(f.tie)) { seen.push(f.tie); q.push(f.tie); } const o = ahead(f, (still ? f.swayC : f.a) + CAST[f.id].nz[2] + Math.PI, seen); if (o) { seen.push(o); q.push(o); } } return seen.length; }
export function best() { let b = null, v = 0; for (const h of S.things) if (h.st === 'float') { const r = reach(h) + h.air * 0.5; if (r > v) { v = r; b = h; } } return b; }
function spawn(quick) {
  const plan = PLAN(S.round); S.count = plan[S.wave]; const ids = pick(S.count); S.lastWave = ids; S.things = S.things.filter(h => !h.home); ids.forEach((id, i) => S.things.push(mk(id, i, quick ? 0 : 0.05 + i * 0.09))); const T = S.things.filter(h => h.home), n = T.length;
  if (n > 3 && S.round > 4 && (S.wave === 0 || rnd() < 0.4)) { const a = T[n - 1], b = T[n - 2]; a.tie = b; b.tie = a; }
  // 站位洗几次牌，挑“选对了能带走一串、乱点带不走几个”的那一种
  let top = -99, keep = null, tilt = null; for (let k = 0; k < (n > 2 ? TRY : 1); k++) { const sl = T.map((_, i) => i); for (let i = n - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [sl[i], sl[j]] = [sl[j], sl[i]]; } T.forEach((h, i) => { h.slot = sl[i]; }); place(); T.forEach(aimFor); if (S.round > 1) for (const h of T) h.swayC = (rnd() - 0.5) * TILT; let hi = 0, sum = 0, low = T[0], v = 0, on = 0, dud = 0; for (const h of T) { const r = reach(h, true); sum += r; if (r > 1) on += r; else dud++; if (r > hi) hi = r; if (h.hy > low.hy) low = h; } v = hi * HI + on / max(1, n - dud) * MA + dud * DU - sum / n * (S.round === 1 ? -2 : WM) - (S.round > 1 ? reach(low, true) * WL : 0) + rnd() * 0.3; if (v > top) { top = v; keep = sl; tilt = T.map(h => h.swayC); } }
  T.forEach((h, i) => { h.slot = keep[i]; h.swayC = tilt[i]; }); place(); if (!quick) T.slice().sort((a, b) => a.hy - b.hy).forEach((h, i) => { h.t = -0.05 - i * 0.1; });      // 从上往下依次鼓起来，把皮堆上最后那句台词让出来
  for (const h of T) { h.x = h.hx; h.y = h.hy; h.again = voiceOf(h.id) === 'boss' && S.round > 2; if (quick) { h.st = 'float'; h.puff = 1; h.air = 0.8; } }
  for (const w of S.words) w.end = min(w.at + 1.7, S.time + 0.8);      // 新一批来了，旧台词早点让开
  S.almost = 0; S.tip = S.wave === 0 ? TIP[S.round] || '' : S.round === 1 && S.wave === 1 ? '看准气嘴，它会反着飞' : ''; S.tipT = 0;
}
// 气嘴左右晃。第一轮和放得不顺的时候，晃的中心偏向旁边的人，更容易一口气带走
function aimFor(h) {
  const nz = CAST[h.id].nz[2]; let best = 0, bd = 1e9; for (const o of S.things) if (o !== h && o.home) { const d = hypot(o.hx - h.hx, o.hy - h.hy); const e = wrap(Math.atan2(o.hy - h.hy, o.hx - h.hx) + Math.PI - nz), w = d + abs(e) * 260; if (w < bd) { bd = w; best = e; } }
  h.swayC = bd < 1e9 ? clamp(best, -0.5, 0.5) * (S.round === 1 ? 0.9 : 0.55) : 0; h.sway = S.round === 1 ? 0.22 : min(0.5, 0.28 + S.round * 0.04);
}
export function startRound(quick) { S.started = true; S.mode = 'run'; S.wave = 0; S.big = null; S.sky = 0; S.drop = 0; S.zoom = 1; S.things.length = 0; S.roundN = 0; S.roundBest = 0; S.record = false; S.next = 0; S.say = null; S.all = 0; S.words.length = 0; S.roster = []; S.lastWave = S.lastWave || []; spawn(quick); }

// ---------- 点 ----------
export function find(p) { let b = null, bd = 1e9; for (const h of S.things) { if (h.st !== 'float' && !(h.st === 'in' && h.t > 0.12)) continue; const d = hypot(p.x - h.x, p.y - h.y) - h.R; if (d < 40 && d < bd) { bd = d; b = h; } } return b; }
export function press(p) {
  S.idle = 0;
  const g = S.big; if (g) { if (g.st === 'wait' && hypot(p.x - g.x, p.y - g.y) < g.r * 1.05) { g.press = true; audio.play('press', 0); } else if (g.st === 'calm') g.poke = hypot(p.x - g.x, (p.y - g.y) * 1.3) < 210; return; }
  const h = find(p); S.pressed = h; if (h) { h.press = true; h.sv += 5; h.mood = 'shock'; audio.play('press', 1); return; }
  for (const f of S.things) if (f.st === 'fly' && hypot(p.x - f.x, p.y - f.y) < f.R + 46) { f.slap = true; return; }
  let s = null, d = 90; for (const o of S.pile) { const q = hypot(p.x - o.x, (p.y - o.y + 20) * 1.4); if (q < d) { d = q; s = o; } } if (s) { S.poke = s; s.sv -= 7; jiggle(s.x, 5); audio.play('squish'); return; }
  S.tapAt = { x: p.x, y: p.y };
}
export function cancel() { const h = S.pressed; if (h) { h.press = false; if (h.mood === 'shock') h.mood = 'angry'; } S.pressed = null; S.tapAt = null; S.poke = null; if (S.big) S.big.press = false; for (const f of S.things) f.slap = false; }
export function commit() {
  S.touched = true; const g = S.big;
  if (g) { if (g.press) { g.press = false; letGo(); } else if (g.st === 'calm' && g.t > 0.5 && !g.leave) { g.leave = true; if (g.poke) { g.flip = -(g.flip || 1); g.sv = -9; for (const o of g.quilt) o.sv -= 6; audio.play('snore'); g.t = max(g.t, CALM - 1); } else g.t = max(g.t, CALM - 0.35); } return; }
  const h = S.pressed; S.pressed = null;
  if (h && h.st !== 'fly') { h.press = false; h.breath = { n: 0 }; release(h, null); return; }
  for (const f of S.things) if (f.slap) { f.slap = false; f.th += Math.PI * (0.8 + rnd() * 0.4); f.vx *= -0.8; f.vy *= -0.8; f.sv += 6; burst('puff', f.x, f.y, 4); audio.play('boing', 1); return; }
  if (S.poke) { S.poke = null; return; }
  if (S.tapAt) { burst('tap', S.tapAt.x, S.tapAt.y, 5); audio.play('tick'); for (const o of S.things) if (o.st === 'float') { const dx = o.x - S.tapAt.x, dy = o.y - S.tapAt.y, d = hypot(dx, dy) || 1; if (d < 330) { o.vx += dx / d * 120; o.vy += dy / d * 120; } } S.tapAt = null; }
}

// ---------- 漏气 ----------
export function release(h, by) {
  const c = CAST[h.id], f = FLY[c.fly], full = clamp((h.air - 0.55) / 0.45, 0, 2.6); h.st = 'fly'; h.t = 0; h.home = false; h.full = full; h.mood = 'shock'; h.sq = 0.32; h.sv = -9;
  h.gen = by ? by.gen + 1 : 0; h.dur = (1.0 + 0.85 * min(full, 1) + 1.1 * max(0, full - 1)) * (by ? 0.82 : 1); h.th = wrap(h.a + c.nz[2] + Math.PI); h.ph = rnd() * TAU; h.bias = (f.bias || 0) * (rnd() < 0.5 ? -1 : 1); h.trail = 0; h.touch = 0; h.pops = 0; h.walled = false; if (S.tipT > 0.4) S.tipT = max(S.tipT, 2);
  if (h.aim !== undefined) { h.th = h.aim; h.a = wrap(h.aim - c.nz[2] + Math.PI); }
  else if (!by && S.round === 1) {                         // 悄悄帮一把：附近有人时往那边偏一点
    let bd = 0.5, to = 0; for (const o of S.things) if (o.st === 'float') { const e = wrap(Math.atan2(o.y - h.y, o.x - h.x) - h.th); if (abs(e) < abs(bd)) { bd = e; to = e; } } h.th += to * 0.8;
  }
  const v = 900 * f.sp; h.vx = cos(h.th) * v; h.vy = sin(h.th) * v;
  const b = h.breath || (h.breath = { n: 0 }); b.n++; b.last = h; h.nth = b.n; if (b.n > S.roundBest) S.roundBest = b.n;
  S.seen |= bit(h.id); S.total++; S.roundN++; S.last = h.id; if (!S.roster.includes(h.id)) S.roster.push(h.id);
  if (b.n > S.best && b.n > 1) { S.best = b.n; S.record = b.n > 2; }
  if (S.say && S.say.boom && b.boom && S.say.t < 1.9) S.say.n = b.n; else S.say = { id: h.id, n: b.n, t: 0 };      // 气炸的时候只加数，不抢话
  if (h.tie) { const o = h.tie; h.tie = null; if (o.st === 'float' && !(o.pop > 0)) { o.drag = h; o.dragT = 0; o.mood = 'shock'; o.leash = h; } }
  audio.leak(h, c.loop, full); audio.play('pop', b.n); audio.play('who', voiceOf(h.id)); if (b.n > 1) audio.play('chain', b.n);
  const na = h.a + c.nz[2], j = nozzle(h); burst('jet', j[0], j[1], 9, na); if (b.n > 1) { S.nums.push({ n: b.n, x: clamp(h.x, S.L.cx - S.L.w / 2, S.L.cx + S.L.w / 2), y: max(S.L.top, h.y - h.R * 0.4), t: 0 }); if (S.nums.length > 4) S.nums.shift(); } S.freeze = b.n === 1 ? 0.05 : 0.028; S.shake = max(S.shake, 3 + b.n * 1.3); buzz(b.n > 2 ? 'long' : 'short');
  const none = !S.things.some(o => o.home && (o.st === 'float' || o.st === 'in')), done = none && !b.boom && b.n >= (S.mode === 'lab' ? S.lab.size + 1 : max(3, S.count)), wait = S.things.some(o => o.again);
  if (done && wait) S.almost = b.n;                         // 老板还憋着一件事，先别喊“全消了”
  else if (done || (none && S.almost)) { S.allSay = S.mode === 'lab' ? '全带走了！' : S.almost ? '这下全消了！' : '一口气全消了！'; S.almost = 0; if (S.mode === 'lab') S.lab.goal = min(6, S.lab.size + 1); S.slow = 0.7; S.flash = 1; S.all = 1.7; S.allN = b.n; audio.play('all'); burst('win', S.L.cx, S.L.top, 34); }
  S.onSave();
}
const nozzle = h => { const z = CAST[h.id].nz, k = h.R / 150 * (h.puff || 1), c = cos(h.a), n = sin(h.a); return [h.x + (z[0] * c - z[1] * n) * k, h.y + (z[0] * n + z[1] * c) * k]; };
export { nozzle };
// 气还足的时候撞上去才顶得开别人的气嘴；一个传一个，劲儿越来越小
const STRAIGHT = 0.8, PUSH = 1.2, MAXPOP = 5, WEAK = 0, FIRST = 0.6, NEXT = 0.6, NW = 0.1, MATE = 0.7;
function bump(f, h) {                                       // 飞着的撞上飘着的
  const dx = h.x - f.x, dy = h.y - f.y, d = hypot(dx, dy) || 1, nx = dx / d, ny = dy / d, v = f.vx * nx + f.vy * ny, ff = FLY[CAST[f.id].fly], k = ff.m / (ff.m + FLY[CAST[h.id].fly].m);
  if (v < 40) return; h.vx += nx * v * 1.2 * k; h.vy += ny * v * 1.2 * k; f.vx -= nx * v * 1.5 * (1 - k); f.vy -= ny * v * 1.5 * (1 - k); f.th = Math.atan2(f.vy, f.vx); f.sv += 5; h.sv += 7;
  // 点出去的那个，头一个撞到谁谁必漏，不看气满不满；传到后面要气足才顶得动。撞过墙就泄劲（第一轮放宽）
  const first = f.pops === 0 && f.t < (S.round === 1 ? 1.6 : f.gen ? NEXT * (NW + (1 - NW) * min(1, f.full)) : FIRST) && v > 90, more = v > 260 && f.pops > 0 && f.pops < MAXPOP && f.t < PUSH * (WEAK + (1 - WEAK) * min(1.4, f.full)), ok = h.st === 'float' && (CAST[f.id].spike || ((!f.walled || S.round === 1) && (first || more)));
  const loud = ok || h.st === 'fly'; if (S.time - (f.clash || -1) > 0.16) { f.clash = h.clash = S.time; if (loud) { burst('hit', (h.x + f.x) / 2, (h.y + f.y) / 2, 6); audio.play('boing', v / 900); S.shake = max(S.shake, 4); } else { audio.play('nudge'); S.duds++; } }      // 顶不动就只闷闷地蹭一下，别装作撞上了
  if (ok) { f.pops++; h.pop = 0.07; h.by = f; h.mood = 'shock'; } else if (h.st === 'float') { h.bumped = 0.6; h.sv -= 4; h.va += (rnd() - 0.5) * 4; }
}

// ---------- 软皮堆 ----------
const colOf = x => clamp((x - S.L.x0) / (S.L.x1 - S.L.x0) * COLS, 0, COLS - 1.001);
export const topAt = x => { const c = colOf(x), i = c | 0, f = c - i; return S.L.floor - (S.height[i] * (1 - f) + S.height[min(COLS - 1, i + 1)] * f); };
function lay(o) {                                           // 一张皮躺下：贴着下面的坡，再把高度图垫高
  const w = o.R * 1.35, a = colOf(o.x - w), b = colOf(o.x + w); let top = 0, n = 0; for (let i = Math.ceil(a); i <= b; i++) { top += S.height[i]; n++; } top = n ? top / n : 0; const l = topAt(o.x - w * 0.7), r = topAt(o.x + w * 0.7);
  o.y = S.L.floor - top * 0.94; o.rot = clamp(Math.atan2(r - l, w * 1.4), -0.4, 0.4); const thick = o.R * 0.5; for (let i = Math.ceil(a); i <= b; i++) { const x = S.L.x0 + (i / COLS) * (S.L.x1 - S.L.x0), u = (x - o.x) / w; S.height[i] = max(S.height[i], top * 0.9 + thick * Math.sqrt(max(0, 1 - u * u))); }
}
const PX = 195, TALL = 150, inPile = x => clamp(x, S.L.cx - PX, S.L.cx + PX);
function rebuildPile() {                                    // 堆得太高就整堆压实一点
  S.height.fill(0); for (const o of S.pile) { o.x = inPile(o.x); lay(o); } let t = 0; for (const v of S.height) if (v > t) t = v; if (t > TALL) { const k = TALL / t; for (let i = 0; i < COLS; i++) S.height[i] *= k; for (const o of S.pile) o.y = S.L.floor - (S.L.floor - o.y) * k; } S.tall = min(t, TALL);
}
function jiggle(x, v) { for (const o of S.pile) { const d = abs(o.x - x); if (d < 260) o.sv += v * (1 - d / 260) * (o.x > x ? 0.8 : 0.6); } }
function land(h) {
  const o = { id: h.id, x: inPile(h.x), y: 0, R: h.R, rot: 0, sq: 0.5, sv: 4, flip: rnd() < 0.5 ? -1 : 1, t: 0, seed: h.seed }; S.pile.push(o);
  if (S.pile.length > (S.mode === 'lab' ? 9 : 15)) S.pile.shift(); const y = S.pile.map(p => p.y); rebuildPile(); S.pile.forEach((p, i) => { if (p !== o && y[i]) p.off = (p.off || 0) + y[i] - p.y; });
  jiggle(o.x, 6); burst('dust', o.x, o.y, 6); audio.play('land', voiceOf(h.id)); buzz('short');
  // 它自己的话，就从它那张皮上冒出来；几句一起来时错开半拍，各占一行
  const say = CAST[h.id].say, k = S.said[h.id] = (S.said[h.id] === undefined ? rnd() * say.length | 0 : S.said[h.id] + 1); S.wordAt = max(S.time, S.wordAt + 0.15); let row = 0; while (S.words.some(w => w.row === row && S.time - w.at < 1.5)) row++; if (row > 3) row = 0;
  S.words = S.words.filter(w => w.row !== row); S.words.push({ s: say[k % say.length], o, row, at: S.wordAt, rare: !!CAST[h.id].base });
}

// ---------- 每帧 ----------
function stepThing(h, dt) {
  const c = CAST[h.id], L = S.L; h.t += dt; h.sv += (-h.sq * 210 - h.sv * 13) * dt; h.sq += h.sv * dt; h.sq = clamp(h.sq, -0.5, 0.6); if (h.bumped > 0) h.bumped -= dt;
  if (h.said > 0) h.said -= dt; if (h.st === 'in') {                                      // 噗、噗、噗，三口气打满
    if (h.t < 0) return; const u = h.t / 0.5, k = min(3, (u * 3 | 0) + 1); if (k > h.step && u < 1) { h.step = k; h.sv += 5; audio.play('pump', k - 1); } h.puff = min(1, (k - 1) / 3 + 1 / 3 * (1 - (1 - (u * 3) % 1) ** 3)); if (u >= 1) { h.st = 'float'; h.puff = 1; h.t = 0; } h.x = h.hx; h.y = h.hy + (1 - h.puff) * 60; if (h.puff < 1) h.look = 0;
  } else if (h.st === 'float') {
    h.air = min(1, h.air + dt * 0.13); const full = h.air > 0.97, ks = h.solo ? 70 : 9, kd = h.solo ? 13 : 3, bx = h.hx + sin(S.time * 0.9 + h.seed) * 7, by = h.hy + sin(S.time * 1.4 + h.seed * 2) * 10; if (full && !h.was) { h.was = true; h.sv += 4; audio.play('full'); }
    if (h.drag) {                                             // 被绳子拽着：先绷直，再跟着飞，最后自己也漏了
      const d = h.drag, dx = d.x - h.x, dy = d.y - h.y, q = hypot(dx, dy) || 1; h.dragT += dt; if (d.st === 'fly' && q > 150) { const v = min(1500, (q - 150) * 14); h.vx += (dx / q * v - h.vx) * min(1, dt * 12); h.vy += (dy / q * v - h.vy) * min(1, dt * 12); h.x += h.vx * dt; h.y += h.vy * dt; h.a += wrap(Math.atan2(dy, dx) + Math.PI / 2 - h.a) * min(1, dt * 7); }
      if (h.dragT > 0.42 || d.st !== 'fly') { h.breath = d.breath; h.sv += 7; audio.play('boing', 1); h.drag = null; release(h, d); } return;
    }
    h.vx += ((bx - h.x) * ks - h.vx * kd) * dt; h.vy += ((by - h.y) * ks - h.vy * kd) * dt; h.x += h.vx * dt; h.y += h.vy * dt; { const to = h.solo ? min(170, h.R0 * 1.25) : h.R0; h.R += (to - h.R) * min(1, dt * 9); }
    const to = h.swayC + sin(S.time * (1.15 + min(0.8, S.round * 0.08)) + h.seed) * h.sway; h.va += ((to - h.a) * 26 - h.va * 6) * dt; h.a += h.va * dt;
    { const w = S.watch, d = w ? hypot(w.x - h.x, w.y - h.y) || 1 : 1, g = sin(S.time * 0.8 + h.seed * 3), go = h.a + c.nz[2] + Math.PI, tx = w ? (w.x - h.x) / d : full ? cos(go) : g > 0.55 ? 0.8 : g < -0.55 ? -0.8 : 0, ty = w ? (w.y - h.y) / d : full ? sin(go) : 0, k = min(1, dt * (w ? 14 : 6)); h.look += (tx - h.look) * k; h.ly += (ty - h.ly) * k; }
    if (h.pop > 0 && (h.pop -= dt) <= 0) { h.breath = h.by.breath; release(h, h.by); }
  } else if (h.st === 'fly') {
    const f = FLY[c.fly], u = h.t / h.dur, p = max(0, 1 - u) ** 0.5, pu = f.pulse ? 0.45 + 0.55 * max(0, sin(h.t * 21)) : 1, last = u > 0.86, sp = (470 + 780 * p) * f.sp * pu * (last ? 0.62 : 1);
    h.press01 = p; h.ph += dt * f.hz * (1 + u * 1.4); const wild = min(1, 0.04 + max(0, h.t - STRAIGHT) * 2.6); h.th += (f.turn * sin(h.ph) * (0.55 + u * 1.3) + h.bias * (0.6 + u)) * wild * dt;      // 刚出膛走直线，越漏越疯
    const k = min(1, dt * 6.5); h.vx += (cos(h.th) * sp - h.vx) * k; h.vy += (sin(h.th) * sp - h.vy) * k; h.x += h.vx * dt; h.y += h.vy * dt;
    h.a += wrap(h.th + Math.PI - c.nz[2] - h.a) * min(1, dt * 18); h.puff = 0.66 + 0.34 * p;
    const r = h.R * h.puff * 0.86, fl = topAt(h.x); let hit = 0;
    if (h.x < L.x0 + r) { h.x = L.x0 + r; if (h.vx < 0) { hit = -h.vx; h.vx *= -0.9; h.th = Math.PI - h.th; } } else if (h.x > L.x1 - r) { h.x = L.x1 - r; if (h.vx > 0) { hit = h.vx; h.vx *= -0.9; h.th = Math.PI - h.th; } }
    if (h.y < L.y0 + r) { h.y = L.y0 + r; if (h.vy < 0) { hit = -h.vy; h.vy *= -0.9; h.th = -h.th; } } else if (h.y > fl - r * 0.7) { h.y = fl - r * 0.7; if (h.vy > 0) { hit = h.vy; h.vy *= -0.9; h.th = -h.th; jiggle(h.x, 5); } }
    if (hit > 0) h.walled = true;                            // 撞了墙就泄劲，顶不动别人了
    if (hit > 160 && h.t - h.touch > 0.09) { h.touch = h.t; h.sv += 4 + hit / 220; burst('puff', h.x, h.y, 3); audio.play('boing', hit / 900); S.shake = max(S.shake, min(6, hit / 200)); }
    h.trail += dt; if (h.trail > (S.q > 0.8 ? 0.028 : 0.05)) { h.trail = 0; const j = nozzle(h); burst('trail', j[0], j[1], 1, h.a + c.nz[2], p); }
    if (h.mood === 'shock' && h.t > 0.5) h.mood = 'wheee';
    if (u >= 1 && S.time - S.swapAt > 0.07) {                // 同时瘪掉的错开几帧
      S.swapAt = S.time; audio.stop(h);
      if (h.again) { h.again = false; h.st = 'float'; h.home = true; h.t = 0; h.air = 0.6; h.was = false; h.mood = 'angry'; h.sv = 9; h.puff = 1; h.said = 1.6; audio.play('pump', 2); }   // 老板：漏完又想起一件事
      else { h.st = 'fall'; h.t = 0; h.mood = 'calm'; h.va = (rnd() - 0.5) * 2; audio.play('gasp'); h.cover = false; }
    }
  } else if (h.st === 'fall') {                             // 瘪了，像张纸一样飘下来
    if (!h.cover && h.t > 0.07) { h.cover = true; burst('cover', h.x, h.y, 3, 0, h.R / 110); }      // 换成瘪皮那一下，拿最后一口白气盖住
    h.puff += (0.3 - h.puff) * min(1, dt * 7); h.vx += (inPile(h.x) - h.x) * 14 * dt; h.vy += (1150 - h.vy * 1.6) * dt; h.vx += (sin(h.t * 5 + h.seed) * 260 - h.vx * 2.4) * dt; h.x = clamp(h.x + h.vx * dt, L.x0 + 60, L.x1 - 60); h.y += h.vy * dt; h.a += wrap(sin(h.t * 5 + h.seed) * 0.4 - h.a) * min(1, dt * 5);
    if (h.y > topAt(h.x) - h.R * 0.3) { h.st = 'gone'; land(h); }
  }
}
// ---------- 大家伙：一轮的收尾。憋一下、冲出去、各有一招、瘫下来，再把这一轮的皮叠在它头上 ----------
const CALM = 3.8, DUR = { earth: 3, moon: 2.7, sun: 2.8 }, ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, out = u => 1 - (1 - clamp(u, 0, 1)) ** 3;
function letGo() { const g = S.big; g.st = 'hold'; g.t = 0; g.a0 = g.a; S.say = null; audio.play('inhale'); buzz('short'); }
function launch(g) { g.st = 'fly'; g.t = 0; g.sv = -10; g.sq = 0.4; g.mood = 'shock'; g.hits = 0; g.x0 = g.x; g.y0 = g.y; S.freeze = 0.09; S.shake = 20; S.total++; S.seen |= bit(g.id); audio.leak(g, 'mega', 2); audio.play('pop', 9); audio.play('bigpop'); burst('jet', g.x, g.y + g.r * 0.8, 26, Math.PI / 2); S.gy = 1.4; buzz('long'); S.onSave(); }
export function summon() {
  const L = S.L, id = BIG[S.bigs % BIG.length]; S.big = { id, st: 'rise', t: 0, x: L.cx, y: L.floor + 500, r: min(345, (L.x1 - L.x0) * 0.48), lr: min(196, L.w * 0.41), k: 1, a: 0, sq: 0, sv: 0, puff: 1, mood: 'angry', seed: 1, air: 1, look: 0, ly: 0, px: L.cx, py: (L.top + L.bottom) / 2 + 96, quilt: [], flip: 1, night: 0 };
  S.say = null; S.tipT = 9; audio.play('rumble'); audio.calm(true);
}
const thud = (g, x, y) => { g.hits++; g.sq = 0.34; g.sv = 2; S.shake = max(S.shake, 15); burst('dust', x, y, 8); burst('hit', x, y, 8); audio.play('boing', 1); audio.play('thud'); buzz('short'); };
// 三种飞法。t 是出膛后的秒数，m 是场地中点
const SHOW = {
  earth(g, t, m) {                                          // 冲着屏幕过来，脸贴在玻璃上挤扁，再绕月亮飞几圈
    if (t < 0.85) { g.k = 1 + 0.8 * out(t / 0.42); const e = min(1, t / 0.3); g.x = g.x0 + (S.L.cx - g.x0) * e; g.y = g.y0 + (m - g.y0) * e + 10; g.a *= 0.8; if (t > 0.4 && !g.hits) { thud(g, g.x, g.y + g.r * 1.45); g.sq = 0.42; audio.play('squish'); } if (g.hits && t < 0.74) g.sq = max(g.sq, 0.3 + 0.04 * sin(t * 60)); g.far = 1; return; }
    const u = (t - 0.85) / (DUR.earth - 0.85), e = u * u * (3 - 2 * u), an = Math.PI / 2 + Math.PI * 2 * 2.25 * (0.35 * u + 0.65 * e), rad = (40 + 330 * sin(Math.PI * min(1, u * 1.06)) ** 0.8), dep = sin(an), tx = cos(an) * rad, ty = sin(an) * rad * 0.62, q = min(1, 0.16 + u);
    g.k += (0.9 - g.k) * q * 0.4; g.puff = 1 - 0.38 * e; g.back = u > 0.12 && dep < -0.1; g.far = 1 + 0.2 * dep * min(1, u * 4); return [g.px + tx * 0.95 + ty * 0.3, g.py - 60 + ty * 0.95 - tx * 0.3];      // 斜着的一圈：转到后面就躲到月亮背后，也变小一点
  },
  moon(g, t) {                                              // 在屏幕四边弹三下
    g.k = 1 - 0.3 * out(t / 0.4); const L = S.L, r = g.r * g.k * 0.88, P = [[g.x0, g.y0], [L.x1 - r, L.top + 160], [L.cx - 40, L.y0 + r], [L.x0 + r, L.bottom - 170], [g.px, g.py - 60]], i = min(3, t / 0.46 | 0), w = i < 3 ? 0.46 : DUR.moon - 1.38, u = (t - i * 0.46) / w, e = i < 3 ? u : out(u), a = P[i], b = P[i + 1];
    if (i > g.hits) thud(g, i === 1 ? L.x1 - 10 : i === 3 ? L.x0 + 10 : a[0], i === 2 ? L.y0 + 10 : a[1]); g.puff = 1 - 0.1 * i - (i === 3 ? 0.08 * u : 0); g.x = a[0] + (b[0] - a[0]) * e; g.y = a[1] + (b[1] - a[1]) * e - (i === 3 ? sin(u * Math.PI) * 170 : 0); g.a += (b[0] > a[0] ? 1 : -1) * 0.075 * (i < 3 ? 1 : 1 - u); g.free = true;
  },
  sun(g, t, m) {                                            // 每喷一口，天黑一级
    const i = min(4, t / 0.52 | 0), u = min(1, (t - i * 0.52) / 0.52), e = out(u), L = S.L, P = [[g.x0, g.y0], [L.cx + 105, m - 170], [L.cx - 115, m - 210], [L.cx + 95, m - 40], [L.cx - 70, m + 10], [g.px, g.py - 80]], a = P[i], b = P[i + 1];
    if (i + 1 > g.hits) { g.hits = i + 1; g.sv = -8; g.sq = 0.3; S.shake = max(S.shake, 9); const w = Math.atan2(a[1] - b[1], a[0] - b[0]); burst('jet', a[0] + cos(w) * g.r * 0.6, a[1] + sin(w) * g.r * 0.6, 12, w); audio.play('pop', i); }
    g.night = (i + min(1, u * 3)) / 5; S.sky = g.night; g.k = 1 - 0.2 * out(t / 1); g.puff = 1 - 0.075 * (i + e); g.x = a[0] + (b[0] - a[0]) * e; g.y = a[1] + (b[1] - a[1]) * e; g.a += (sin(t * 5) * 0.25 - g.a) * 0.1; g.free = true;
  },
};
function stepBig(dt) {
  const g = S.big, L = S.L, mid = (L.top + L.bottom) / 2 + 24; g.t += dt; g.sv += (-g.sq * 150 - g.sv * 9) * dt; g.sq = clamp(g.sq + g.sv * dt, -0.4, 0.45);
  if (g.st === 'rise') { const u = g.t / 0.95; if (g.id !== 'sun') S.sky = ease(u); S.drop = ease(u) * 900; S.shake = max(S.shake, 6 * (1 - u)); g.y = L.floor + 500 + (mid - L.floor - 500) * out(u); if (u >= 1) { g.st = 'wait'; g.t = 0; g.sv = 5; } }
  else if (g.st === 'wait') { g.y = mid + sin(S.time * 1.6) * 9; g.a = sin(S.time * 1.1) * 0.09; }
  else if (g.st === 'hold') { g.sv = 0; g.sq = 0.36 * out(g.t / 0.12); g.a = g.a0 * (1 - out(g.t / 0.12)); if (g.t > 0.26) launch(g); }      // 憋住：压扁，全场没声音
  else if (g.st === 'fly') {
    const ox = g.x, oy = g.y, u = g.t / DUR[g.id], to = SHOW[g.id](g, g.t, mid); if (to) { g.x += (to[0] - g.x) * min(1, dt * 10); g.y += (to[1] - g.y) * min(1, dt * 10); }
    const vx = g.x - ox, vy = g.y - oy; if (to && hypot(vx, vy) > 0.5) g.a += wrap(Math.atan2(vy, vx) + Math.PI / 2 - g.a) * min(1, dt * 14); S.zoom += (0.88 - S.zoom) * min(1, dt * 3); const k = min(1, dt * 7); S.gx += (clamp(-vx / dt / 700, -1.5, 1.5) - S.gx) * k; S.gy += (clamp(-vy / dt / 700, -1.5, 1.5) - S.gy) * k;
    g.trail = (g.trail || 0) + dt; if (g.trail > 0.026) { g.trail = 0; const na = to ? g.a + Math.PI / 2 : Math.atan2(-vy, -vx || 0.01), q = g.r * g.k * g.puff * 0.9; burst('gale', g.x + cos(na) * q, g.y + sin(na) * q, 1, na, 1.5); }
    g.mood = g.t > 0.95 ? 'wheee' : 'shock'; S.shake = max(S.shake, 7 * (1 - u)); if (u >= 1) { g.st = 'drape'; g.t = 0; g.back = false; g.far = 1; g.mood = 'calm'; S.sky = 1; audio.stop(g); audio.play('gasp'); g.x0 = g.x; g.y0 = g.y; g.a0 = wrap(g.a); burst('cover', g.x, g.y, 5, 0, g.lr / 90); }
  } else if (g.st === 'drape') {
    const u = min(1, g.t / 0.95), e = ease(u); g.x = g.x0 + (g.px - g.x0) * e + sin(u * 8) * 46 * (1 - u); g.y = g.y0 + (g.py - g.y0) * u * u; g.a = g.a0 * (1 - e) + sin(u * 8) * 0.2 * (1 - u); S.zoom += (0.96 - S.zoom) * min(1, dt * 2.6);
    if (u >= 1) { g.st = 'calm'; g.t = 0; g.sv = 7; audio.play('hush'); burst('star', g.px, g.py, 10); S.hue++; S.rounds++; S.bigs++; S.say = { s: CAST[g.id].say[0], id: g.id, n: 0, t: 0, big: true, who: names() }; g.quilt = S.roster.slice(-5).map((id, i) => ({ id, i, t: -0.25 - i * 0.17, y: 520, vy: 0, sq: 0, sv: 0, flip: i % 2 ? -1 : 1, seed: i * 1.7, down: false })); S.onSave(); }
  } else if (g.st === 'calm') {
    S.zoom += (1 - S.zoom) * min(1, dt * 2.4); if (g.t > 2 && !g.snored) { g.snored = true; audio.play('snore'); }
    if (g.t > CALM) { g.st = 'dawn'; g.t = 0; S.say = null; S.pile.length = 0; rebuildPile(); audio.calm(false); audio.play('dawn'); }
  } else if (g.st === 'dawn') { const u = g.t / 0.85; S.sky = 1 - ease(u); S.drop = 900 * (1 - ease(u)); g.gone = ease(u); if (u >= 1) { S.round++; startRound(false); } }
  if (g.st !== 'fly') { S.gx *= Math.exp(-dt * 3); S.gy *= Math.exp(-dt * 3); }
  for (const o of g.quilt) { o.t += dt; if (o.t < 0) continue; o.sv += (-o.sq * 170 - o.sv * 9) * dt; o.sq = clamp(o.sq + o.sv * dt, -0.5, 0.5); if (!o.down) { o.vy += 3600 * dt; o.y -= o.vy * dt; if (o.y <= 0) { o.y = 0; o.down = true; o.sq = 0.4; o.sv = 3; g.sv += 1.6; for (const p of g.quilt) if (p !== o && p.down) p.sv += 2.4; audio.play('plop', o.i); } } }
}
// “今天，老板、周一和闹钟都消气了”：名字取这一轮真放掉的，最有共鸣的排前面
function names() { const w = id => CAST[id].base ? 9 : id === 'boss' ? 8 : id === 'monday' ? 7 : id === 'clock' ? 2 : 4 + (SMALL.indexOf(id) % 3), a = [...new Set(S.roster.slice().sort((x, y) => w(y) - w(x)).map(id => CAST[id].short))].slice(0, 3), l = a.pop(); return a.length ? '今天，' + a.join('、') + '和' + l + '都消气了' : ''; }
export function update(dt) {
  S.time += dt; S.tipT += dt; if (S.all > 0) S.all -= dt; for (const n of S.nums) n.t += dt; if (S.nums.length && S.nums[0].t > 0.7) S.nums.shift(); S.shake *= Math.exp(-dt * 9); if (S.flash > 0) S.flash -= dt * 1.4; S.idle += dt; if (S.say) S.say.t += dt; audio.update(dt);
  if (S.freeze > 0) { S.freeze -= dt; return; } if (S.slow > 0) { S.slow -= dt; dt *= 0.36; }
  const T = S.things; let w = null; for (const h of T) if ((h.st === 'fly' || h.st === 'fall') && (!w || h.key > w.key)) w = h; S.watch = w;      // 大家都盯着最新放出去的那个
  for (let i = 0; i < T.length; i++) stepThing(T[i], dt);
  for (let i = 0; i < T.length; i++) { const a = T[i]; if (a.st !== 'fly') continue; for (let j = 0; j < T.length; j++) { const b = T[j]; if (b === a || b.pop > 0 || (b.st !== 'float' && !(b.st === 'fly' && j > i && a.t > MATE && b.t > MATE))) continue; const d = hypot(a.x - b.x, a.y - b.y); if (d < (a.R * a.puff + b.R * b.puff) * 0.9) bump(a, b); } }
  if (T.some(h => h.st === 'gone')) S.things = T.filter(h => h.st !== 'gone');
  if (S.words.length && S.time - S.words[0].at > 1.8) S.words.shift();
  // 只剩一个：飘到正中间，变大一点，当作单独一击
  if (S.mode === 'run' && S.count > 1 && S.things.length === 1 && S.things[0].st === 'float' && !S.things[0].solo) { const h = S.things[0]; h.solo = true; h.hx = S.L.cx; h.hy = (S.L.top + S.L.bottom) / 2 - 20; h.swayC = 0; h.sv += 5; }
  for (const o of S.pile) { o.t += dt; o.sv += (-o.sq * 170 - o.sv * 9) * dt; o.sq = clamp(o.sq + o.sv * dt, -0.6, 0.6); if (o.off) o.off *= Math.exp(-dt * 10); }
  stepFx(dt); if (S.mode === 'lab') { stepLab(dt); return; }
  if (S.big) { stepBig(dt); return; }
  if (!S.things.length) { S.next += dt; if (S.next > 0.18) { S.next = 0; const size = S.count; S.skill += (S.roundBest / size - S.skill) * 0.25; S.wave++; if (S.wave < PLAN(S.round).length) spawn(false); else summon(); } }
}

// ---------- 打气台（详情页） ----------
export function openLab() {                                  // 进来时把外面的现场原样存着，回去接着玩
  if (S.mode === 'lab') return; const g = S.big; if (g && g.st === 'drape') { S.hue++; S.rounds++; S.bigs++; }
  for (const h of S.things) if (h.st === 'fly' || h.st === 'fall') S.pile.push({ id: h.id, x: inPile(h.x), y: 0, R: h.R0, rot: 0, sq: 0, sv: 0, flip: 1, t: 0, seed: h.seed });
  S.keep = { next: !!g && (g.st === 'drape' || g.st === 'calm' || g.st === 'dawn'), big: !!g, round: S.round, wave: S.wave, count: S.count, things: S.things.filter(h => h.st === 'float' || h.st === 'in'), pile: S.pile.slice(-15), roundN: S.roundN, roundBest: S.roundBest, roster: S.roster };
  tidy(); S.mode = 'lab'; S.things = []; S.pile = []; S.lab = { id: voiceOf(S.last), main: null, wait: 0, hold: false, aim: -Math.PI / 2, secs: 0, n: 0, goal: S.lab ? S.lab.goal : 4, size: 4 }; setMain(); targets(); arrange(true);
}
function tidy() { S.big = null; S.sky = 0; S.drop = 0; S.zoom = 1; S.slow = 0; S.freeze = 0; S.all = 0; S.gx = S.gy = 0; S.say = null; S.pressed = null; S.words.length = 0; S.nums.length = 0; S.tipT = 9; clearFx(); audio.stopAll(); audio.calm(false); }
export function closeLab() {
  if (S.mode !== 'lab') return; S.lab.hold = false; tidy(); S.mode = 'run'; const k = S.keep; S.round = k.round; if (k.next) { S.round++; S.pile = []; rebuildPile(); startRound(true); return; }
  S.wave = k.wave; S.count = k.count; S.roundN = k.roundN; S.roundBest = k.roundBest; S.roster = k.roster; S.things = k.things; S.pile = k.pile; for (const h of S.things) { h.st = 'float'; h.puff = 1; h.t = 0; h.air = max(h.air, 0.8); h.drag = null; h.pop = 0; h.press = false; h.mood = 'angry'; h.vx = h.vy = 0; } rebuildPile(); if (k.big) summon();
}
export function choose(id) { const b = S.lab; b.id = id; if (b.main && b.main.st === 'idle') S.things.splice(S.things.indexOf(b.main), 1); if (!b.main || b.main.st === 'idle') setMain(); audio.play('who', id); }
function setMain() { const b = S.lab, h = mk(b.id, 0, 0); h.lab = true; h.home = false; h.st = 'idle'; h.puff = 0.7; h.air = 0.55; h.R = S.L.labR * CAST[b.id].size; h.x = S.L.labX; h.y = S.L.labY; h.sv = 7; b.main = h; b.hold = false; b.over = 0; S.things.push(h); }
function targets() { const ids = SMALL.filter(i => i !== S.lab.id); const n = S.lab.size = S.lab.goal; for (let i = 0; i < n; i++) S.things.push(mk(ids.splice(rnd() * ids.length | 0, 1)[0], i, 0.15 + i * 0.1)); place(); for (const h of S.things) if (h.home) { h.x = h.hx; h.y = h.hy; h.sway = 0.3; } }
export function labDown(p) { const b = S.lab, h = b.main; if (!h || h.st !== 'idle' || hypot(p.x - h.x, p.y - h.y) > h.R * h.puff + 90) return false; b.hold = true; b.from = p; b.aim = -Math.PI / 2; b.stroke = 0; h.mood = 'angry'; S.touched = true; S.idle = 0; return true; }
export function labMove(p) { const b = S.lab, h = b.main; if (!b.hold) return; const dx = p.x - h.x, dy = p.y - h.y; if (hypot(p.x - b.from.x, p.y - b.from.y) > 22 && hypot(dx, dy) > 30) b.aim = clamp(wrap(Math.atan2(dy, dx) + Math.PI / 2), -1.5, 1.5) - Math.PI / 2; }
export function labUp(drop) { const b = S.lab, h = b.main; if (!b.hold) return; b.hold = false; if (drop || h.st !== 'idle') { return; } h.aim = b.aim; h.breath = { n: 0 }; b.main = null; b.wait = 0; b.flown = h; release(h, null); }
function stepLab(dt) {
  const b = S.lab, h = b.main;
  if (h) {
    h.t += 0; if (b.hold) {
      b.stroke -= dt; if (b.stroke <= 0) { b.stroke = 0.3; if (h.air < 1.72) { h.air += 0.115; h.sv += 6; audio.play('pump', min(6, (h.air - 0.55) / 0.17 | 0)); buzz('short'); } }
      if (h.air >= 1.7) { b.over += dt; if (b.over > 0.75) { blow(h); return; } }
    } else if (h.air > 0.55) h.air = max(0.55, h.air - dt * 0.35);
    const k = min(1, dt * 12); h.puff += (0.7 + (h.air - 0.55) * 0.6 - h.puff) * k; h.x += (S.L.labX - h.x) * k; h.y += (S.L.labY - h.R * (h.puff - 0.7) - h.y) * k; const to = wrap((b.hold ? b.aim : -Math.PI / 2 + sin(S.time * 1.3) * 0.1) + Math.PI - CAST[h.id].nz[2]); h.a += wrap(to - h.a) * k;
  } else if ((b.wait += dt) > 0.55) setMain();
  const f = b.flown; if (f) { if (f.st === 'fly') b.secs = f.t; b.n = f.breath.n; if (f.st === 'gone' && !S.things.some(t => t.st === 'fly')) b.flown = null; }
  if (!S.things.some(t => t.home) && S.things.length < 7) targets();      // 天上的快飞完了再补靶子，免得挤成一团
}
function blow(h) {                                          // 打过头：气炸了，顺带把满屏都震得漏气
  const b = S.lab; S.things.splice(S.things.indexOf(h), 1); b.main = null; b.hold = false; b.wait = -0.5; S.shake = 22; S.freeze = 0.1; S.flash = 1; burst('boom', h.x, h.y, 46); audio.play('blow'); buzz('long'); S.total++; const br = { n: 0, boom: true }; S.last = h.id; b.n = 0; S.say = { s: '气炸了！', id: h.id, n: 0, t: 0, boom: true };
  S.things.forEach((o, i) => { if (o.st === 'float') { const dx = o.x - h.x, dy = o.y - h.y, d = hypot(dx, dy) || 1; o.vx += dx / d * 900; o.vy += dy / d * 900; o.pop = 0.05 + i * 0.05; o.by = { breath: br }; o.mood = 'shock'; } });
}
