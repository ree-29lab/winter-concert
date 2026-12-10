# 查理和巧克力工厂 · 演出剧情导览

学校冬季音乐会舞台版《Charlie and the Chocolate Factory》的**剧情图文导览**：
19 场戏排在一条横向时间线上，每场配连排剧照与中英双语说明。

> English edition: [README.en.md](README.en.md)

## 站点是什么

- **五个部分的说明卡 + 19 张金券卡**：每个部分开头一块紫色说明卡（段名照节目单 + 这一段讲了什么 + 共几场），后面跟该部分的场次卡；卡片编号 01–19 连续，右上角还挂着小段标
  （Part One 旺卡的公告与金奖券热潮 / Part Two 认识金奖券得主 / Part Three 查理的金奖券 /
  Part Four 工厂之旅 / Part Five 旺卡的密码与终场）
- 每场配 2–5 张剧照（共 51 张）；点照片弹出「场景视图」：左侧剧照（可切缩略图），右侧该场的长说明
- **默认中文**：任何人打开的第一屏都是中文；页头按钮切英文（只在本页有效，刷新回到中文）
- **不操作就自动演示**：**25 秒**无鼠标 / 滚轮 / 键盘操作，时间线自己开播——每张卡停多久按它有几张剧照算：**26 秒起步，每多一张加 6 秒**（1 张 32 秒、5 张 56 秒），够读完说明再看完照片
  （滑到正中并自动打开剧照弹窗），跑完 19 张回到第 1 张循环；一有操作立刻停下交还控制权

## 运行方式

纯静态页面，无构建、无依赖：

```sh
open index.html                       # 直接打开
python3 -m http.server 8765           # 或起个本地服务器，访问 http://127.0.0.1:8765/
```

## 目录结构

```
01-plot-site/
├── index.html          # 页面骨架
├── css/style.css       # 样式（金券票根风、横向时间线、双栏场景弹窗）
├── js/data.js          # 数据：界面文案 / 19 场剧情（中英双语）
├── js/app.js           # 交互：渲染、语言切换、弹窗、横向滚动、自动播放
├── assets/img/
│   ├── scenes/         # 51 张连排剧照
│   └── poster.jpg      # 首屏竖幅大图（工厂门口）
├── PHOTO-MAP.md        # 剧照 ↔ 场次对照表（原始文件名可回溯）
├── scene3d.html        # 3D 场景页（2026-10-19 起站内已无入口，直接输网址仍可打开）
├── js/scene3d.js
└── README.md
```

## 内容来源

- **脚本**：`CCF Official Script V2`（Mr. Matt 导演版演出本），场次内容按脚本正文整理。
- **段名**：照节目单原文（五个 Part 的英文与中文标题）。
- **剧照**：2026-12-09 连排现场，两批共 60 张原始照片，站内选入 51 张；
  原图压到 1280px 宽（`sips -Z 1280 -s format jpeg -s formatOptions 70`）后入库。
- **时长**：脚本自带的 Estimated time 合计约 67 分钟。

## 图片与版权

- 剧照为本校演出连排实拍，肖像使用请遵循学校与家长的相关约定。
- 角色与故事源自 Roald Dahl 的 *Charlie and the Chocolate Factory*，权利归相关权利人；
  本站为非商业的校内演出导览。

## 换图 / 换文案

两种方式：

1. 在项目根目录双击 `04-editor/start-editor.command`，浏览器里可视化改（保存前自动校验与备份）。
2. 直接改 `js/data.js`（整份就是 JSON），改完刷新页面。

> 编辑器里**不要点「按顺序重排编号」**——它会把卡面编号重排成 01…19 之外的顺序。

## 公网访问

站点纯静态，托管在 GitHub Pages：

- 剧情站：`https://ree-29lab.github.io/winter-concert/01-plot-site/`
- 导航页：`https://ree-29lab.github.io/winter-concert/`

本机预览：在项目根目录双击 `lan/start-plot-site.command`。

## 历史

- 本站早期是「2005 年蒂姆·波顿电影 17 个剧情节点」的时间线，为 EAP AI Foundations 课程作业；
  2026-12-10 起改为本校演出的 19 场导览。旧版内容可从 git 标签 `pre-production-rework` 取回。
- `scene3d.html` 与 `js/scene3d.js` 是那次作业留下的 3D 场景页，站内已无入口，保留未删。
