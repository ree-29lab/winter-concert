# Winter Concert Project

两个纯静态站点，零依赖、无构建步骤，直接由 GitHub Pages 提供。

| 站点 | 地址 | 内容 |
|---|---|---|
| 剧情站 | https://ree-29lab.github.io/winter-concert/01-plot-site/ | 《查理和巧克力工厂》（2005）剧情时间线：17 个剧情节点、9 位角色、中英双语切换 |
| 票站 | https://ree-29lab.github.io/winter-concert/02-concert-site/ | Wonka's Winter Factory Concert：输入名字，一键生成并下载金色门票 |

导航页：https://ree-29lab.github.io/winter-concert/

## 本地运行

进入任一站点目录，起一个静态服务即可：

```bash
cd 01-plot-site && node server.cjs      # 或 python3 server.py
cd 02-concert-site && node server.cjs
```

也可以直接双击该目录下的 `index.html` —— 页面功能完整，只是没有本地服务（手机无法扫码访问）。

仓库里不含启动脚本：它们和二维码、使用文档一起放在项目主目录的 `启动/`、`二维码/`、`文档/` 里。

## 目录

```
01-plot-site/     剧情站
02-concert-site/  票站
qr.cjs            二维码编码器（本地启动脚本用它生成手机扫码图）
```

## 技术说明

- 两个站点都是纯静态 HTML/CSS/JS，无框架、无打包、无外部 CDN 依赖
- 剧情站的 3D 场景使用本地放置的 three.js r128
- 票站的金色门票由 Canvas 在浏览器内绘制并下载，不上传任何数据

## 版权

剧情站的剧照与海报取自百度百科词条图册，影片及角色形象版权归华纳兄弟影片公司及相关权利人所有。本仓库为影迷向学习作品，与华纳兄弟无关联，非商业用途。
