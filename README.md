# 消消气

全世界都气鼓鼓的，你点一下，帮它把气放掉。

抖音小站互动作品，竖屏，单击就能玩。

## 玩法

点一下，它就从气嘴喷气，往气嘴的反方向飞，撞到谁谁也漏气。没有失败，也没有倒计时。

## 本地运行

1. 安装 Node.js 20.11 以上和[抖音小站 CLI](https://creator.douyin.com/doubridge/interact_bridge_cli/install.md)。
2. 补齐官方文件，只需要做一次：

```
node setup.mjs
```

3. 起一个静态服务器，再用浏览器打开 http://localhost:8000 ，把窗口调成竖屏：

```
python -m http.server 8000
```

直接双击 `index.html` 打不开，因为用了 ES 模块。云存档、震动这类功能只在抖音里有效。

## 目录

- `main.js`：入口，管画布、安全区和场景切换
- `core/`：玩法、画面和声音
- `scenes/`：信息流和详情页两个场景
- `assets/`、`fonts/`：图片、声音和字体

## 素材和第三方内容

- 字体：思源黑体（Noto Sans SC）的子集，SIL OFL 1.1，见 `fonts/OFL-NotoSansSC.txt`。
- 画面和声音：全部由程序生成，没有用别人的图片和录音。
- `douyin-interact-bridge-sdk.js` 等官方文件归抖音所有，没有放进仓库，由 `setup.mjs` 从官方 CLI 的模板里取。
