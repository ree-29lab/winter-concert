Charlie and the Chocolate Factory — plot timeline site + submission document
============================================================================

这个文件夹里有两样东西：

1. 网站本体
   index.html          剧情时间线主页面（17 个剧情节点、9 位角色、中英切换）
   css/ js/ assets/    样式、数据与交互、61 张图片
   scene3d.html        3D 场景页（已从主站下线，直接输入网址仍可打开）
   README.md / README.en.md   网站的中英文说明

2. 提交文档
   “Winter Concert AI Project - Submission.pdf”   英文正式版（6 页）

--------------------------------------------------------

怎么打开网站
------------

Mac：     双击上一级目录的 启动/启动剧情站.command
          （首次若提示「身份不明的开发者」，右键点它 → 打开 → 再确认一次）

Windows： 双击上一级目录的 启动/启动剧情站.bat

浏览器会自动打开 http://127.0.0.1:8900/ ，这台电脑就是网站的主机。
关掉那个黑色的命令行窗口，网站就停止。

没有 Node.js 也没有 Python 的电脑，脚本会直接用浏览器打开 index.html，
功能照样完整，只是地址变成 file:// 开头。

本包里没有的开发工具
--------------------

bin/、admin/、scripts/、docs/、config/、logs/、data/ 属于开发与运维用途
（公网隧道、换图后台、图片抓取脚本等），没有放进提交包。
README.md 里提到它们的地方，指的是完整工作目录，不是本包。
