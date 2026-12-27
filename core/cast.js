// 出场名单：谁在生气、消了气说什么、气嘴在哪、怎么飞、漏气是什么音色。只有数据。
// 坐标以身体中心为原点、半径 150 为单位；nz 是气嘴尖的位置和朝向：0 朝右、顺时针。它总是往气嘴的反方向飞
const D = Math.PI / 2, A = Math.PI;
const def = (name, say, o) => ({ name, short: name, say, nz: [0, 145, D], eye: [40, -12, 21, 0], mouth: [44, 34, 0], loop: 'pu', fly: 'curl', size: 1, ...o });
export const CAST = {
  clock:   def('闹钟', ['再睡五分钟', '今天不用早起', '闹钟自己睡着了', '十点再叫我', '周末愉快'], { loop: 'pu', fly: 'spin', eye: [40, 0, 22, 0], mouth: [54, 34, 0] }),
  phone:   def('工作群', ['群消息免打扰', '已读不用回', '不用回“收到”了', '群里终于安静了', '这条不是发给我的'], { loop: 'zi', fly: 'pulse', eye: [34, -10, 20, 0], mouth: [44, 30, 0] }),
  car:     def('堵车', ['一路绿灯', '不赶时间', '前面都让开了', '今天有车位', '到家刚好开饭'], { loop: 'ba', fly: 'drive', nz: [-156, 52, A], eye: [36, -46, 21, 14], mouth: [40, 34, 14] }),
  monday:  def('周一', ['周一放假一天', '快进到周五', '这周只上三天', '其实今天是周六', '周一改名叫周末'], { loop: 'pu', fly: 'curl', eye: [38, 34, 18, 0], mouth: [76, 28, 0] }),
  kettle:  def('茶壶', ['喝口茶，不急', '凉一凉再说', '水温刚刚好', '火关小一点', '泡杯枸杞'], { loop: 'wu', fly: 'rocket', nz: [138, -78, -0.56], eye: [36, 8, 20, -4], mouth: [58, 30, -4] }),
  light:   def('红灯', ['红灯变绿灯', '慢点走也行', '一路都是绿的', '停下来看看云', '再等也就三秒'], { loop: 'ba', fly: 'curl', nz: [131, -31, 0], eye: [26, -74, 17, 0], mouth: [-34, 24, 0] }),
  boss:    def('老板', ['今天不开会', '方案一次就过', '大家早点下班', '奖金下午到账', '周末不用回消息'], { loop: 'bo', fly: 'heavy', size: 1.1, eye: [36, -26, 19, 0], mouth: [36, 34, 0] }),
  pc:      def('电脑', ['终于有响应了', '文件都保存了', '更新改天再说', '不转圈了', '蓝屏变蓝天'], { loop: 'zi', fly: 'curl', nz: [-157, -20, A], eye: [40, -24, 21, 0], mouth: [28, 32, 0] }),
  printer: def('打印机', ['再也不卡纸', '一次就打好', '墨还多着呢', '学会双面了', '纸自己会加'], { loop: 'pu', fly: 'pulse', nz: [153, 46, 0], eye: [44, 14, 19, 0], mouth: [58, 28, 0] }),
  exam:    def('卷子', ['59 也挺好', '下次一定', '这题不考', '老师说及格了', '家长不用签字'], { loop: 'zi', fly: 'spiral', nz: [0, -149, -D], eye: [34, 14, 18, 0], mouth: [62, 28, 0] }),
  scale:   def('体重秤', ['这数不算数', '吃饱了再说', '衣服占了五斤', '晚上称的不算', '瘦了，真的'], { loop: 'bo', fly: 'heavy', eye: [42, 36, 20, 0], mouth: [80, 30, 0] }),
  bill:    def('账单', ['都还完了', '这个月有结余', '原来是寄错了', '免单了', '钱够花'], { loop: 'pu', fly: 'spiral', nz: [-86, 58, A], eye: [31, -14, 17, 0], mouth: [34, 26, 0] }),
  mosq:    def('蚊子', ['不咬你了', '改吃素了', '去隔壁看看', '今晚不上班', '嗡完就睡'], { loop: 'zi', fly: 'zig', size: 0.92, nz: [-83, 134, D + 0.61], eye: [36, -30, 26, 0], mouth: null }),
  slipper: def('楼上的拖鞋', ['楼上睡着了', '脚步轻轻的', '换成棉拖了', '地毯铺好了', '不跳绳了'], { short: '拖鞋', loop: 'pu', fly: 'spin', nz: [-134, 142, D + 0.785], eye: [30, 34, 19, -30], mouth: [74, 26, -30] }),
  cat:     def('炸毛的猫', ['毛撸顺了', '给摸肚皮了', '不挠沙发了', '罐头开好了', '呼噜呼噜'], { short: '炸毛猫', loop: 'zi', fly: 'zig', eye: [44, -4, 23, 0], mouth: [48, 26, 0] }),
  puffer:  def('河豚', ['我不鼓了', '气完就好了', '刺也收起来了', '就是有点饿', '瘪着更好看'], { loop: 'pu', fly: 'spiral', nz: [0, -139, -D], eye: [56, -26, 25, 0], mouth: [34, 28, 0], spike: true }),
  elephant:def('大象', ['大事化小', '这事翻篇了', '鼻子也松了', '小事一桩', '不往心里去'], { loop: 'bo', fly: 'heavy', size: 1.1, nz: [148, 71, 0.314], eye: [52, -38, 18, 0], mouth: null }),
  wifi:    def('没信号', ['信号满格', '网速飞快', '视频不转圈了', '电梯里也有网', '密码都不用输'], { short: '路由器', loop: 'wu', fly: 'curl', nz: [-148, 56, A], eye: [38, 26, 19, 0], mouth: [68, 28, 0] }),
  earth:   def('地球', ['世界清静了'], { loop: 'mega', fly: 'spiral', eye: [44, -8, 23, 0], mouth: [52, 38, 0] }),
  sun:     def('太阳', ['总算凉快了'], { loop: 'mega', fly: 'spiral', eye: [40, -10, 21, 0], mouth: [44, 34, 0] }),
  moon:    def('月亮', ['今晚睡个好觉'], { loop: 'mega', fly: 'spiral', eye: [44, -8, 22, 0], mouth: [48, 34, 0] }),
};
export const SMALL = Object.keys(CAST).slice(0, 18), BIG = ['earth', 'moon', 'sun'];
// 稀有款：偶尔顶替本尊出场
export const RARE = { monday: 'sunday', boss: 'boss2', clock: 'clock2' }, RARES = Object.values(RARE);
CAST.sunday = { ...CAST.monday, name: '调休的周日', short: '周日', say: ['不调了，都放假', '周日还给你'], base: 'monday' };
CAST.boss2 = { ...CAST.boss, name: '凌晨的老板', short: '老板', say: ['我也睡了', '明早也不开会'], base: 'boss' };
CAST.clock2 = { ...CAST.clock, name: '五点的闹钟', short: '闹钟', say: ['设错了，接着睡', '天还没亮呢'], base: 'clock' };
export const voiceOf = id => CAST[id].base || id;
const ALL = [...SMALL, ...BIG, ...RARES];
export const bit = id => 1 << ALL.indexOf(id);
// 跟着现实时间走：周日晚上和周一早上先来周一，深夜先来楼上的拖鞋，下班路上先来堵车
export function today(d = new Date()) { const h = d.getHours(), w = d.getDay(); return (w === 0 && h >= 17) || (w === 1 && h < 12) ? 'monday' : h >= 23 || h < 5 ? 'slipper' : h >= 17 && h < 20 ? 'car' : w && w < 6 && h >= 9 && h < 18 ? 'boss' : 'phone'; }
// 第一轮只用每天都见的东西。之后每轮多一件新鲜事，开头说一句
export const ORDER = [['clock'], ['car', 'kettle', 'phone'], ['boss', 'monday', 'light', 'exam', 'cat', 'bill', 'phone']];
export const MUST = { 2: ['light', 'printer', 'pc'], 3: ['boss'], 4: ['puffer'] };
export const TIP = { 2: '气嘴长哪边，就往反方向飞', 3: '老板话多，要放两次', 4: '河豚有刺，碰谁谁漏', 5: '拴在一起的，一漏漏俩' };
// 飞法：sp 快慢、turn 拐弯多猛、hz 拐弯多勤、pulse 一顿一顿、m 分量
export const FLY = {
  curl:   { sp: 1, turn: 6.5, hz: 6, pulse: 0, m: 1 },
  spin:   { sp: 1.02, turn: 9, hz: 4.4, pulse: 0, m: 1 },
  pulse:  { sp: 1.12, turn: 7, hz: 7, pulse: 1, m: 0.9 },
  drive:  { sp: 1.1, turn: 4.2, hz: 5, pulse: 0, m: 1.1 },
  rocket: { sp: 1.18, turn: 3.6, hz: 8, pulse: 0, m: 1 },
  heavy:  { sp: 0.8, turn: 4.4, hz: 4.2, pulse: 0, m: 1.7 },
  zig:    { sp: 1.16, turn: 15, hz: 15, pulse: 0, m: 0.7 },
  spiral: { sp: 1.05, turn: 5, hz: 2.2, pulse: 0, m: 0.9, bias: 5.5 },
};
