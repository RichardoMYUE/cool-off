// 图集：首屏只等第一张小图，其余在 Ready 之后逐张加载。没到之前用同色圆形顶着，不影响玩。
import { ATLAS } from './atlas.js';
const sheets = {};
let pad = null;
// 按 1:1 画一小块，逼浏览器在加载时就把整张图解码好，别拖到玩家点下去的那一帧
function warm(img) { if (!pad) { pad = document.createElement('canvas'); pad.width = pad.height = 4; } pad.getContext('2d').drawImage(img, 0, 0, 4, 4, 0, 0, 4, 4); }
export function loadSheet(name, done) {
  if (sheets[name]) return; const img = new Image(), rec = sheets[name] = { img, ok: false };
  const enable = () => { warm(img); rec.ok = true; done && done(true); };
  img.onload = () => { if (typeof img.decode === 'function') img.decode().then(enable, enable); else enable(); };
  img.onerror = () => { delete sheets[name]; done && done(false); }; img.src = 'assets/' + name + '.png';
}
const PLAN = ['c1', 'c2', 'c3', 'c4', 'sky', 'big', 'c5'];
let at = 0, busy = false;
export function loadAhead(done) { if (busy || at >= PLAN.length) return; busy = true; loadSheet(PLAN[at], ok => { busy = false; if (ok) { at++; done && done(); } setTimeout(() => loadAhead(done), ok ? 50 : 1500); }); }
export function sprite(id) { const e = ATLAS[id]; if (!e) return null; const s = sheets[e[0]]; return s && s.ok ? e : null; }
export const imageOf = e => sheets[e[0]].img;
// 变换缓存：没变就不重复设置
let bs = NaN, bx = NaN, by = NaN;
export function base(ctx, m) { if (m.s === bs && m.ox === bx && m.oy === by) return; bs = m.s; bx = m.ox; by = m.oy; ctx.setTransform(bs, 0, 0, bs, bx, by); }
export function raw(ctx, a, b, c, d, e, f) { bs = NaN; ctx.setTransform(a, b, c, d, e, f); }
