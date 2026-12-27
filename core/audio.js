// 声音：只播放包内预先做好的 MP3。漏气声是循环片段，音高每帧跟着剩余气压和速度走。
// 配乐在内容露面时就尝试播（宿主不允许就等第一次点按）；音效只在玩家点过之后才响；切到后台就停。
import { SFX, LOOP } from './sfx-map.js';
const PRE = 0.15, VOL = 0.5;
let ac = null, master = null, musicBus = null, live = false, paused = false, turn = 0, voices = 0, track = null, pos = 0, asleep = [], quiet = false, bus = VOL, duckTo = 1, duckT = 0;
const FILES = ['first', 'sfx'], buffers = {}, loading = {}, files = {}, shift = {}, leaks = new Map(), late = [];
function context() {
  if (ac) return ac; const Ctor = window.AudioContext || window.webkitAudioContext;
  ac = typeof dy !== 'undefined' && typeof dy.getAudioContext === 'function' ? dy.getAudioContext() : Ctor ? new Ctor() : null; if (!ac) return null;
  master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination); musicBus = ac.createGain(); musicBus.gain.value = VOL; musicBus.connect(master); return ac;
}
const fetchFile = name => files[name] || (files[name] = fetch('assets/' + name + '.mp3').then(r => { if (!r.ok) throw new Error(name + ' ' + r.status); return r.arrayBuffer(); }).catch(e => { delete files[name]; throw e; }));
// 进场就把声音解码好，第一下点按才能马上响。宿主的声音上下文只有解码、播放、增益这几样，没有 resume / suspend / state，别去碰
function decode(name) {
  if (buffers[name] || loading[name]) return loading[name] || Promise.resolve(); const c = context(); if (!c) return Promise.resolve();
  return loading[name] = fetchFile(name).then(b => c.decodeAudioData(b.slice(0))).then(buf => {
    buffers[name] = buf; let s = 0;                         // 各家解码器开头多出来的空白不一样长，用 0.05 秒处的标记对齐
    if (name !== 'bgm') { const d = buf.getChannelData(0), n = Math.min(d.length, buf.sampleRate * 0.4 | 0); for (let i = 0; i < n; i++) if (Math.abs(d[i]) > 0.2) { s = Math.max(0, i / buf.sampleRate - 0.05); break; } } else s = shift.first || 0;
    shift[name] = s; const now = Date.now(); for (const q of late.splice(0)) if (now - q.at < 450) q.go(); else if (q.leak) q.go();
  }).catch(e => console.warn('[audio] 加载失败', name, e)).then(() => { delete loading[name]; });
}
function voice(name, gain, rate, delay, loop) {
  const c = SFX[name]; if (!c || paused || !live || voices > 20) return null; const file = FILES[c[2]], buf = buffers[file]; if (!buf) return null;
  const s = ac.createBufferSource(), g = ac.createGain(), at = c[0] + shift[file]; s.buffer = buf; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g); g.connect(master); voices++;
  s.onended = () => { voices--; s.disconnect(); g.disconnect(); };
  if (loop) { s.loop = true; s.loopStart = at; s.loopEnd = at + c[1]; s.start(ac.currentTime, at + Math.random() * c[1] * 0.5); } else s.start(ac.currentTime + delay, at, c[1]);
  return { s, g };
}
const ready = name => !SFX[name] || buffers[FILES[SFX[name][2]]];
const clip = (name, { gain = 1, rate = 1, delay = 0 } = {}) => { if (live && !ready(name)) { if (late.length < 6) late.push({ at: Date.now(), go: () => voice(name, gain, rate, 0, false) }); return; } voice(name, gain, rate, delay, false); };
// 配乐：切走时自己停掉并记住放到哪，回来从那儿接着放
function music() {
  if (track || paused || !buffers.bgm) return; const s = ac.createBufferSource(), a = PRE + (shift.bgm || 0); s.buffer = buffers.bgm; s.loop = true; s.loopStart = a; s.loopEnd = a + LOOP; s.connect(musicBus); s.start(ac.currentTime + 0.03, a + pos); track = { s, t: ac.currentTime + 0.03 };
}
function hold() { if (!track) return; pos = (pos + Math.max(0, ac.currentTime - track.t)) % LOOP; try { track.s.stop(); } catch { /* 还没开始 */ } track.s.disconnect(); track = null; }
const duck = (to, hold) => { duckTo = to; duckT = hold; };
const ORDER = () => decode('first').then(() => decode('bgm')).then(music).then(() => decode('sfx'));
export const audio = {
  load() { ORDER(); },                                    // 露面就放配乐；浏览器不许的话会先憋着，点第一下时自动响起来
  unlock() { if (live) return; live = true; if (!context()) return; try { if ('resume' in ac) ac.resume(); } catch { /* 宿主没有这一项 */ } ORDER(); },
  pause() { if (paused) return; asleep = [...leaks].map(([h, v]) => [h, v.loop, v.full]); audio.stopAll(); if (ac) hold(); paused = true; },
  resume() { if (!paused) return; paused = false; if (!ac) return; music(); for (const [h, loop, full] of asleep) if (h.st === 'fly') audio.leak(h, loop, full); asleep = []; },
  calm(on) { quiet = on; },
  // 漏气：同时最多四条，多了就让最早的那条先收
  leak(h, loop, full) {
    duck(0.45, 0.9); if (live && !ready('leak_' + loop)) { late.push({ at: 0, leak: true, go: () => { if (h.st === 'fly') audio.leak(h, loop, full); } }); return; } if (leaks.size > 3) audio.stop(leaks.keys().next().value); const v = voice('leak_' + loop, 0.01, 1, 0, true); if (!v) return;
    v.base = (loop === 'mega' ? 1 : Math.max(0.72, Math.min(1.3, 96 / h.R))) * (0.95 + Math.random() * 0.1); v.t = 0; v.loop = loop; v.full = full; v.vol = loop === 'mega' ? 1 : 0.62 + 0.14 * Math.min(1.5, full); leaks.set(h, v);
  },
  stop(h) { const v = leaks.get(h); if (!v) return; leaks.delete(h); v.g.gain.value = 0; try { v.s.stop(); } catch { /* 已经停了 */ } },
  stopAll() { for (const h of [...leaks.keys()]) audio.stop(h); },
  update(dt) {
    if (!ac || paused) return; if (duckT > 0) duckT -= dt; const to = quiet ? 0.0 : VOL * (duckT > 0 ? duckTo : 1); if (Math.abs(to - bus) > 0.002) { bus += (to - bus) * Math.min(1, dt * (quiet ? 2.4 : duckT > 0 ? 14 : 2)); musicBus.gain.value = bus; }
    for (const [h, v] of leaks) {
      v.t += dt; const u = Math.min(1, h.t / (h.dur || 3.5)), p = Math.sqrt(Math.max(0, 1 - u)), wob = Math.sin(v.t * 23) * 0.05 + Math.sin(v.t * 7.3) * 0.06, sp = Math.min(1.3, Math.hypot(h.vx || 0, h.vy || 0) / 900);
      v.s.playbackRate.value = v.base * (0.62 + 0.52 * p + 0.12 * sp + wob * (0.5 + u)) * (h.sq > 0.12 ? 1.12 : 1);
      const gate = u > 0.72 ? (Math.sin((u - 0.72) * (h.dur || 3.5) * 40) > -0.25 - (1 - u) * 2 ? 1 : 0.08) : 1; v.g.gain.value = v.vol * Math.min(1, v.t * 40) * (0.4 + 0.6 * p) * gate;      // 最后几口：噗、噗、噗
    }
  },
  play(name, v = 0) {
    turn++; const r = 0.96 + Math.random() * 0.08;
    switch (name) {
      case 'press': return clip('press', { gain: 0.5, rate: r });
      case 'pop': return clip('pop' + turn % 3, { gain: 0.85, rate: r });
      case 'pump': return clip('pump' + Math.min(6, v), { gain: 0.42, rate: r });
      case 'full': return clip('full' + turn % 2, { gain: 0.22, rate: r });
      case 'boing': return v < 0.12 ? undefined : clip('boing' + turn % 3, { gain: Math.min(0.55, 0.16 + v * 0.4), rate: r });
      case 'land': clip('land' + turn % 3, { gain: 0.6, rate: r }); return clip('sigh' + turn % 4, { gain: 0.5, rate: r * (v === 'elephant' || v === 'boss' ? 0.78 : v === 'mosq' || v === 'cat' ? 1.3 : 1), delay: 0.16 });
      case 'gasp': return clip('gasp', { gain: 0.5, rate: r });
      case 'who': return clip('w_' + v, { gain: 0.62, rate: r, delay: 0.03 });
      case 'chain': return clip('note' + Math.min(9, v - 2), { gain: 0.5 });
      case 'all': duck(0.2, 1.4); return clip('all', { gain: 0.7, delay: 0.12 });
      case 'inhale': duck(0, 0.3); return clip('press', { gain: 0.6, rate: 0.6 });
      case 'nudge': return clip('squish0', { gain: 0.22, rate: 0.7 });
      case 'thud': return clip('land' + turn % 3, { gain: 0.95, rate: 0.7 });
      case 'plop': return clip('squish' + v % 2, { gain: 0.4, rate: 0.85 + v * 0.09 });
      case 'snore': return clip('sigh2', { gain: 0.55, rate: 0.62 });
      case 'rumble': return clip('rumble', { gain: 0.9 });
      case 'bigpop': return clip('bigpop', { gain: 0.95 });
      case 'hush': return clip('hush', { gain: 0.75 });
      case 'dawn': return clip('dawn', { gain: 0.6 });
      case 'blow': return clip('blow', { gain: 1 });
      case 'squish': return clip('squish' + turn % 2, { gain: 0.6, rate: r });
      default: return clip(name, { gain: 0.4, rate: r });
    }
  },
};
