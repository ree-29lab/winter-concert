#!/bin/bash
# 给不在同一 WiFi 的手机用：建立公网通道，窗口里会打印可直接扫的二维码。
# 关掉这个窗口 = 公网地址失效。Mac 不能睡眠。
cd "$(dirname "$0")" || exit 1
if ! command -v cloudflared >/dev/null 2>&1; then
  echo "[错误] 没装 cloudflared，先执行：brew install cloudflared"
  read -n 1 -s -r -p "按任意键关闭…"
  exit 1
fi
exec node server.cjs --tunnel
