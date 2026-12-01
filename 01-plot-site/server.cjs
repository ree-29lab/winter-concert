#!/usr/bin/env node
/* Local web server for the concert site. No dependencies — plain Node.
 * Run:  node server.cjs   (or double-click the launcher in this folder) */

const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { exec } = require("child_process");

const ROOT = __dirname;
const START_PORT = 8900;
const MAX_TRIES = 12;
// 默认监听所有网卡，同一 Wi-Fi 下的手机才能访问；只想本机用就设 HOST=127.0.0.1
const HOST = process.env.HOST || "0.0.0.0";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
};

function siteTitle() {
  try {
    const m = fs.readFileSync(path.join(ROOT, "index.html"), "utf8").match(/<title[^>]*>([^<]*)<\/title>/i);
    return (m && m[1].trim()) || path.basename(ROOT);
  } catch (err) {
    return path.basename(ROOT);
  }
}

function openBrowser(url) {
  const cmd =
    process.platform === "darwin" ? `open "${url}"` :
    process.platform === "win32" ? `start "" "${url}"` :
    `xdg-open "${url}"`;
  exec(cmd, () => {});
}

function serve(req, res) {
  let rel = decodeURIComponent(req.url.split("?")[0]);
  if (rel === "/") rel = "/index.html";

  // path traversal guard: resolve and require the result to stay under ROOT
  const target = path.join(ROOT, path.normalize(rel).replace(/^(\.\.[/\\])+/, ""));
  if (!target.startsWith(ROOT)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(target, (err, buf) => {
    if (err) {
      res.writeHead(404, { "content-type": "text/html; charset=utf-8" });
      res.end("<h1>404</h1><p>Not found: " + rel.replace(/[<>&]/g, "") + "</p>");
      return;
    }
    const type = MIME[path.extname(target).toLowerCase()] || "application/octet-stream";
    res.writeHead(200, { "content-type": type, "cache-control": "no-cache" });
    res.end(buf);
  });
}

function qrModule() {
  try {
    return require("../qr.cjs");
  } catch (err) {
    return null; // 站点文件夹被单独拷走时没有 qr.cjs，照常启动
  }
}

function qrTerminal(text) {
  const qr = qrModule();
  if (!qr) return "  (扫上面那行网址即可；二维码模块不在，不影响使用)";
  return qr.terminal(text);
}

// 手机访问地址：优先用「固定名」（macOS 的 Bonjour 名，如 reeee.local）。
// 校园网这类 DHCP 会时不时换 IP，用固定名就不会因为 IP 变了而打不开。
function stableUrl(port) {
  const name = os.hostname();
  if (!name || !name.endsWith(".local")) return null;
  return `http://${name}:${port}/`;
}

// Terminal cells are not square, so the terminal QR is stretched ~10%; keep a
// pixel-exact PNG as fallback. LAN codes land in lan/, tunnel codes in public/.
const LAN_QR_DIR = path.join(__dirname, "..", "lan");
const PUBLIC_QR_DIR = path.join(__dirname, "..", "public");
const SITE_SHORT = /plot/i.test(path.basename(ROOT)) ? "plot-site" : "concert-site";

function saveQrPng(text, dir, fileName) {
  const qr = qrModule();
  if (!qr) return null;
  try {
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, fileName);
    fs.writeFileSync(file, qr.toPng(text, 12));
    return file;
  } catch (err) {
    return null;
  }
}

// 取「实际走默认路由」的那张网卡的地址：装了 VPN、Docker、虚拟网卡时，
// 直接遍历网卡很容易挑到不能用的那一个，手机就连不上。
function primaryAddress() {
  const dgram = require("dgram");
  return new Promise((resolve) => {
    const socket = dgram.createSocket("udp4");
    let done = false;
    const finish = (value) => {
      if (done) return;
      done = true;
      try { socket.close(); } catch (err) { /* 已关闭 */ }
      resolve(value);
    };
    socket.on("error", () => finish(null));
    try {
      socket.connect(53, "8.8.8.8", () => finish(socket.address().address));
    } catch (err) {
      finish(null);
    }
    setTimeout(() => finish(null), 1000); // 没有默认路由时不至于卡住启动
  });
}

function anyLanAddress() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === "IPv4" && !net.internal) return net.address;
    }
  }
  return null;
}

// ---------------- 公网通道（给不在同一 WiFi 的手机用）----------------
// 校园网通常封掉 UDP，Cloudflare 隧道默认走 QUIC 会连不上，必须强制 http2。
// 实测建立要 20 秒以上，所以期间必须给反馈，不能让窗口看着像卡死。
function startTunnel(port) {
  const { spawn } = require("child_process");
  console.log("");
  console.log("  正在建立公网通道（校园网封 UDP，只能走 http2，约 20 秒）…");
  console.log("  连上之前这个窗口会安静一会儿，别关它。");

  let child;
  try {
    child = spawn("cloudflared", ["tunnel", "--url", `http://127.0.0.1:${port}`, "--protocol", "http2", "--no-autoupdate"]);
  } catch (err) {
    console.log("  [失败] 起不来 cloudflared，先 brew install cloudflared");
    return;
  }
  if (!child || !child.stdout) return;

  let done = false;
  let announced = false;
  const recent = [];

  const handle = (chunk) => {
    for (const line of chunk.toString().split("\n")) {
      if (!line.trim()) continue;
      recent.push(line);
      if (recent.length > 12) recent.shift();

      if (!announced && line.includes("Registered tunnel connection")) {
        announced = true;
        console.log("  已连上 Cloudflare，正在分配公网地址…");
      }
      if (done) continue;
      const url = (line.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/) || [])[0];
      if (!url) continue;
      done = true;
      console.log("");
      console.log("  ★ 任何手机都能打开（不用连同一个 WiFi）：");
      console.log("    " + url);
      console.log("");
      console.log(qrTerminal(url));
      console.log("");
      const png = saveQrPng(url, PUBLIC_QR_DIR, `qr-tunnel-${SITE_SHORT}.png`);
      if (png) console.log("  二维码图片：  " + png);
      console.log("");
      console.log("  关掉这个窗口地址就失效；下次启动会换成新地址。");
      console.log("");
    }
  };
  child.stdout.on("data", handle);
  child.stderr.on("data", handle);

  child.on("error", () => {
    console.log("  [失败] 找不到 cloudflared，先执行 brew install cloudflared");
  });
  child.on("exit", () => {
    if (!done) {
      console.log("");
      console.log("  [失败] 公网通道没建起来。cloudflared 最后的输出：");
      for (const line of recent) console.log("    " + line);
    } else {
      console.log("  [公网通道已关闭，上面的地址随之失效]");
    }
  });

  const kill = () => {
    try { child.kill(); } catch (err) { /* 已退出 */ }
  };
  process.on("exit", kill);
}

function start(port, tries) {
  const server = http.createServer(serve);

  server.on("error", (err) => {
    if (err.code === "EADDRINUSE" && tries < MAX_TRIES) {
      start(port + 1, tries + 1);
      return;
    }
    console.error("Server error:", err.message);
    process.exit(1);
  });

  primaryAddress().then((primary) => {
    const address = primary || anyLanAddress();
    server.listen(port, HOST, () => {
      const url = `http://127.0.0.1:${port}/`;
      const lan = address ? `http://${address}:${port}/` : null;
      const stable = stableUrl(port);
      console.log("");
      console.log("  " + siteTitle());
      console.log("  Running at:  " + url);
      if (lan) console.log("  手机（同一个 Wi-Fi）: " + lan);
      if (stable) console.log("  固定名（换 IP 也不失效）: " + stable);
      console.log("  Serving:     " + ROOT);
      console.log("");
      console.log("  Keep this window open while the site is in use.");
      console.log("  Close the window (or press Ctrl+C) to stop the server.");
      console.log("");
      // 二维码用 IP：实测 iPhone 解析 .local 会失败，扫了是白屏。
      // .local 只作为文字备注，能用的手机上比 IP 更稳（IP 会变）。
      const phoneUrl = lan || stable;
      if (phoneUrl) {
        console.log("  ↓ 手机扫这个（和电脑连同一个 Wi-Fi）");
        console.log(qrTerminal(phoneUrl));
        console.log("");
        const main = saveQrPng(phoneUrl, LAN_QR_DIR, `qr-lan-${SITE_SHORT}.png`);
        if (main) {
          console.log("  扫不动就双击这张清晰版：");
          console.log("  " + main);
          console.log("");
        }
        if (stable) {
          console.log("  IP 变了的话，也可以手打这个名字地址：http://" + os.hostname() + ":" + port + "/");
          console.log("");
        }
      }
      openBrowser(url);
      if (process.argv.includes("--tunnel")) startTunnel(port);
    });
  });

  const stop = () => {
    console.log("\n  Server stopped.");
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

start(START_PORT, 0);
