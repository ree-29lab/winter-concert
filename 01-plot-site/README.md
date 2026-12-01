# 查理和巧克力工厂 · 2005 剧情时间线

> **本包为提交用副本**：只保留前台页面（`index.html`、`css/`、`js/`、`assets/`）、3D 页与启动脚本；
> `bin/`、`admin/`、`scripts/`、`docs/`、`config/`、`logs/`、`data/` 等开发与运维工具未收录。
>
> **This copy is for submission**: it contains the front-end pages, the 3D page and the launchers only.
> Development and operations tooling (`bin/`, `admin/`, `scripts/`, `docs/`, `config/`, `logs/`, `data/`)
> is not included.

> English edition: [README.en.md](README.en.md)

一个基于 2005 年蒂姆·波顿（Tim Burton）执导电影《查理和巧克力工厂》（Charlie and the Chocolate Factory）的剧情时间线展示页。

- 横向滚动时间线，覆盖全片 17 个剧情节点（四幕：序幕 / 金券热潮 / 工厂奇遇 / 终局）
- 每个节点配情节剧照；点击照片弹出「场景视图」：左侧剧照（可切换缩略图），右侧该情节的文本描述
- 9 位角色在各剧情处登场；点击人物名字或头像弹出人物介绍（中英文名、2005 版饰演者、人物小传、来源链接）
- 全站支持 **中文 / English 切换**（页头按钮，选择会记住）
- **不操作就自动演示**：5 秒没有鼠标 / 滚轮 / 键盘操作，时间线自己开始播——每个剧情节点停 **30 秒**（该格滑到正中并自动打开它的剧照弹窗，窗里 3 张剧照每 10 秒换一张），跑完 17 个节点回到第 1 个继续循环；一有操作立刻停下交还控制权，再闲置 5 秒重新开始

## 运行方式

纯静态页面，无构建、无依赖，两种方式均可：

```sh
# 方式一：直接打开
open index.html          # 双击 index.html 也可以

# 方式二：本地服务器（推荐，任意静态服务器均可）
python3 -m http.server 8765
# 浏览器访问 http://127.0.0.1:8765/
```

## 目录结构

```
charlie-chocolate-factory/
├── index.html          # 页面骨架
├── css/style.css       # 样式（金券票根风、横向时间线、双栏场景弹窗）
├── js/data.js          # 数据：界面文案 / 电影信息 / 角色 / 剧情节点（中英双语）
├── js/app.js           # 交互：渲染、语言切换、弹窗、横向滚动、自动播放
├── assets/img/
│   ├── chars/          # 9 位角色概述图
│   ├── scenes/         # 51 张情节剧照（每节点 3 张）
│   └── poster.jpg      # 电影海报
├── scripts/
│   ├── assets-manifest.json  # 图片下载清单（来源、文件路径）
│   └── fetch_assets.sh       # 重新下载并压缩全部图片
└── README.md
```

## 内容来源

剧情与人物资料整理自百度百科词条，并以维基百科交叉参照：

| 内容 | 链接 |
|---|---|
| 电影词条（剧情简介等） | https://baike.baidu.com/item/查理和巧克力工厂/85490 |
| 威利·旺卡 | https://baike.baidu.com/item/威利·旺卡/61185718 |
| 查理·巴克特 | https://baike.baidu.com/item/查理·巴克特/61185428 |
| 约瑟夫（乔爷爷） | https://baike.baidu.com/item/约瑟夫/61185427 |
| 奥古斯特斯·格卢普 | https://baike.baidu.com/item/奥古斯特斯·格卢普/61185722 |
| 薇露卡·索尔特 | https://baike.baidu.com/item/薇露卡·索尔特/61185725 |
| 紫罗兰·博雷加德 | https://baike.baidu.com/item/紫罗兰·博雷加德/67723901 |
| 迈克·蒂维 | https://baike.baidu.com/item/迈克·蒂维/61185724 |
| 奥帕·伦帕人 | https://baike.baidu.com/item/奥帕·伦帕人/67845827 |
| 威尔伯·旺卡（2005 版原创角色） | https://baike.baidu.com/item/威尔伯·旺卡/61185803 |
| 维基百科（交叉参照） | https://zh.wikipedia.org/wiki/查理和巧克力工厂 |

注：维基百科正文在抓取环境中无法访问，页内仅保留其链接作为交叉参照来源，正文未引用维基内容。

## 图片来源与版权

- 所有照片取自百度百科词条图册：角色概述图、电影剧照与海报（2005 年影片）。
- 电影、角色形象及剧照版权归 **华纳兄弟影片公司（Warner Bros. Pictures）** 及相关权利人所有。
- 本页为影迷向**非商业**展示，不做任何盈利用途；如需商用请自行取得授权。
- 如需更换图片：修改 `scripts/assets-manifest.json` 后重新运行 `bash scripts/fetch_assets.sh`。

## 已知限制

- 每节点的照片按「角色相册优先」自动映射（从对应角色词条的图册取图，不足时用电影剧照补），个别情节的配图可能与剧情并非精确对应，人工核对后可替换。
- 奥帕·伦帕人词条同时覆盖 2023 年电影《旺卡》，其概述图若为《旺卡》造型，可在 `scripts/assets-manifest.json` 中替换为电影剧照。
- 英文内容为中文资料的完整对照翻译（按同一事实重写，非机器翻译）。
- 本项目只覆盖 2005 年版剧情，不含 1971 年《欢乐糖果屋》与 2023 年《旺卡》。

## 公网访问

站点是纯静态的，直接托管在 GitHub Pages，不需要任何服务器：

- 剧情站：`https://ree-29lab.github.io/winter-concert/01-plot-site/`
- 导航页：`https://ree-29lab.github.io/winter-concert/`

本机预览不受影响：双击项目根目录 `启动/启动剧情站.command`，或在本目录 `python3 -m http.server`。

## 3D 场景（2026-10-19 起已下线）

- **不再对外提供**：主站页头的「◈ 3D 场景」按钮、后台工具栏的 3D 入口均已移除；`scene3d.html` 与 `js/scene3d.js` 文件仍保留在目录里，只是站点没有入口指向它，直接输网址仍可打开。
- 恢复上线：把本目录 `.backup/3doff-2026-10-19/` 里的 `index.html`、`js/app.js`、`admin/index.html` 三份原文件拷回原位即可。
- 以下为该页面的历史说明（对应届时的代码状态）：

- 页面：`scene3d.html`
- 现状：**阶段 3 —— 查理家（外观 + 一层起居室 + 阁楼 + 七个人）**。外观：木墙、塌陷屋顶、歪烟囱、墙根积雪、门洞；一层：大床 / 桌 / 两椅 / 柜 / 炉子 / 柴火 / 挂衣杆 / 煤油灯，外加站立的父亲母亲与躺在床上只露头肩的四位祖父母；阁楼：薄垫、牙膏盖、牙膏盖堆出的微缩工厂、屋架、后山墙，以及站立的查理。室内灯从门洞与东墙缺板缝漏到屋外。**工厂内外景、厂前小镇尚未建模**。材质一律纯色，无贴图。
- 怎么往上加：见 `js/scene3d.js` 顶部注释。可挂载的空组为 `house`（含 `frontGroup` / `roofGroup` / `interiorGroup` / `atticGroup`，后三者随模式自动隐藏）、`factory`（含 `factoryExt` / `factoryInt`，世界坐标 (18, 0, -2)）、`townGroup`。
- 三张表决定行为：`MOVE_BOUNDS` / `MOVE_SPEED`（各模式的移动盒与速度）、`STATIONS`（工厂内房间站位，配 `#stations` 按钮）、`TOUR`（巡览点位顺序，配底部按钮与「▶ 自动巡览」）。
- 镜头：底部「巡览」按钮按 `TOUR` 顺序切换（示例 4 条：外观 / 屋内 / 阁楼 / 车间），`▶ 自动巡览` 自动推进；URL 加 `?view=<点位 key>` 可直接落到某个点位；控制台可用 `window.__CCTF3D` 调试。
- 实现：three.js r128（已放 `js/lib/`，离线可用），无构建、无外部依赖。

## 换图后台（本地）

- 启动：`bash bin/admin.sh start`（或双击桌面「🍫巧克力工厂」里的「网站-换图后台」），浏览器打开 `http://127.0.0.1:8770/`
- 停止：`bash bin/admin.sh stop`；状态：`bash bin/admin.sh status`
- 功能：列出 61 个可替换槽位（海报 / 9 个角色 / 51 张情节剧照），界面与所有槽位名称、说明均为**中英同屏**；上传新图自动转成 JPEG（最长边 1200px）覆盖站点文件；首次替换自动备份原图，可一键「还原」；替换后刷新网站生效。
- 安全：后台只绑定 127.0.0.1，公网访客访问不到；写接口要求 `x-cctf-admin` 头（防其它网页跨站提交）。
- 改了 `js/data.js` 里的图片路径后，重跑 `node scripts/gen-slots.cjs` 更新槽位清单。
