#!/usr/bin/env node
/* 无依赖二维码生成器：把网址渲染成终端里可扫的二维码。
 *
 * 只做这件事，所以只实现真正需要的一小部分 QR 标准：
 *   - 字节模式（UTF-8）
 *   - 纠错等级 M
 *   - 版本 1~6（内容最多 108 字节，网址绰绰有余）
 *
 * 放在两个站的外层目录，站点文件夹里只在存在时引用，缺了也照常工作。
 *
 * 用法：
 *   node qr.cjs http://10.0.0.5:8899/          # 终端显示
 *   node qr.cjs http://10.0.0.5:8899/ out.png  # 另存 PNG
 */

"use strict";

/* ---------------------------------------------------------------- GF(256) */

const EXP = new Array(512);
const LOG = new Array(256);

(function buildGalois() {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d; // QR 的本原多项式
  }
  for (let i = 255; i < 512; i += 1) EXP[i] = EXP[i - 255];
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return EXP[LOG[a] + LOG[b]];
}

function rsGenerator(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i += 1) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], EXP[i]);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data, degree) {
  const gen = rsGenerator(degree);
  const rem = new Array(degree).fill(0);
  for (const byte of data) {
    const factor = byte ^ rem[0];
    rem.shift();
    rem.push(0);
    if (factor !== 0) {
      for (let i = 0; i < degree; i += 1) rem[i] ^= gfMul(gen[i + 1], factor);
    }
  }
  return rem;
}

/* ------------------------------------------------------- 版本容量（M 级） */

// [总码字数, 每块纠错码字数, 块数]，取自 ISO/IEC 18004 表 9
const VERSIONS_M = {
  1: { total: 26, ec: 10, blocks: 1 },
  2: { total: 44, ec: 16, blocks: 1 },
  3: { total: 70, ec: 26, blocks: 1 },
  4: { total: 100, ec: 18, blocks: 2 },
  5: { total: 134, ec: 24, blocks: 2 },
  6: { total: 172, ec: 16, blocks: 4 },
};

const ALIGNMENT = {
  1: [],
  2: [6, 18],
  3: [6, 22],
  4: [6, 26],
  5: [6, 30],
  6: [6, 34],
};

function dataCapacity(version) {
  const spec = VERSIONS_M[version];
  return spec.total - spec.ec * spec.blocks;
}

function pickVersion(byteLength) {
  for (const version of Object.keys(VERSIONS_M).map(Number)) {
    // 4 位模式指示 + 8 位长度 + 数据
    if (dataCapacity(version) * 8 >= 12 + byteLength * 8) return version;
  }
  throw new Error(`内容太长（${byteLength} 字节），这个精简版最多支持 108 字节`);
}

/* ------------------------------------------------------------ 位流与分块 */

function buildCodewords(bytes, version) {
  const spec = VERSIONS_M[version];
  const capacityBits = dataCapacity(version) * 8;
  const bits = [];

  const push = (value, length) => {
    for (let i = length - 1; i >= 0; i -= 1) bits.push((value >>> i) & 1);
  };

  push(0b0100, 4); // 字节模式
  push(bytes.length, 8); // 版本 1~9 用 8 位记录长度
  for (const byte of bytes) push(byte, 8);

  const terminator = Math.min(4, capacityBits - bits.length);
  for (let i = 0; i < terminator; i += 1) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const data = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j += 1) byte = (byte << 1) | bits[i + j];
    data.push(byte);
  }
  const padBytes = [0xec, 0x11];
  let padIndex = 0;
  while (data.length < dataCapacity(version)) {
    data.push(padBytes[padIndex % 2]);
    padIndex += 1;
  }

  const perBlock = data.length / spec.blocks;
  const blocks = [];
  for (let b = 0; b < spec.blocks; b += 1) {
    const chunk = data.slice(b * perBlock, (b + 1) * perBlock);
    blocks.push({ data: chunk, ecc: rsRemainder(chunk, spec.ec) });
  }

  const out = [];
  for (let i = 0; i < perBlock; i += 1) {
    for (const block of blocks) out.push(block.data[i]);
  }
  for (let i = 0; i < spec.ec; i += 1) {
    for (const block of blocks) out.push(block.ecc[i]);
  }
  return out;
}

/* -------------------------------------------------------------- 矩阵构建 */

function makeMatrix(version) {
  const size = 17 + version * 4;
  const modules = Array.from({ length: size }, () => new Array(size).fill(false));
  const reserved = Array.from({ length: size }, () => new Array(size).fill(false));

  const setFunction = (row, col, dark) => {
    modules[row][col] = dark;
    reserved[row][col] = true;
  };

  const drawFinder = (row, col) => {
    for (let r = -1; r <= 7; r += 1) {
      for (let c = -1; c <= 7; c += 1) {
        const rr = row + r;
        const cc = col + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        const inRing = (r >= 0 && r <= 6 && (c === 0 || c === 6)) ||
                       (c >= 0 && c <= 6 && (r === 0 || r === 6));
        const inCore = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        setFunction(rr, cc, inRing || inCore);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // 定位图形
  for (let i = 8; i < size - 8; i += 1) {
    setFunction(6, i, i % 2 === 0);
    setFunction(i, 6, i % 2 === 0);
  }

  // 校正图形
  const centres = ALIGNMENT[version];
  for (const row of centres) {
    for (const col of centres) {
      if (reserved[row][col]) continue; // 和定位图形重叠的跳过
      for (let r = -2; r <= 2; r += 1) {
        for (let c = -2; c <= 2; c += 1) {
          const dark = Math.max(Math.abs(r), Math.abs(c)) !== 1;
          setFunction(row + r, col + c, dark);
        }
      }
    }
  }

  // 固定深色模块 + 预留格式信息区
  setFunction(size - 8, 8, true);
  for (let i = 0; i <= 8; i += 1) {
    if (!reserved[8][i]) reserved[8][i] = true;
    if (!reserved[i][8]) reserved[i][8] = true;
  }
  for (let i = 0; i < 8; i += 1) {
    if (!reserved[8][size - 1 - i]) reserved[8][size - 1 - i] = true;
    if (!reserved[size - 1 - i][8]) reserved[size - 1 - i][8] = true;
  }

  return { modules, reserved, size };
}

function placeData(modules, reserved, size, codewords) {
  const bits = [];
  for (const byte of codewords) {
    for (let i = 7; i >= 0; i -= 1) bits.push((byte >>> i) & 1);
  }

  let index = 0;
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5; // 跳过竖直定时图形所在列
    for (let step = 0; step < size; step += 1) {
      const row = upward ? size - 1 - step : step;
      for (let k = 0; k < 2; k += 1) {
        const col = right - k;
        if (reserved[row][col]) continue;
        modules[row][col] = index < bits.length ? bits[index] === 1 : false;
        index += 1;
      }
    }
    upward = !upward;
  }
}

const MASKS = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

function applyMask(modules, reserved, size, maskIndex) {
  const mask = MASKS[maskIndex];
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      if (reserved[row][col]) continue;
      if (mask(row, col)) modules[row][col] = !modules[row][col];
    }
  }
}

function formatBits(maskIndex) {
  // 纠错等级 M 的编码是 00
  const data = (0b00 << 3) | maskIndex;
  let value = data << 10;
  for (let i = 4; i >= 0; i -= 1) {
    if ((value >>> (i + 10)) & 1) value ^= 0x537 << i;
  }
  return ((data << 10) | value) ^ 0x5412;
}

function drawFormat(modules, size, maskIndex) {
  const bits = formatBits(maskIndex);
  const bit = (i) => ((bits >>> i) & 1) === 1;

  // 第一份：绕着左上角定位图形，先竖条（第 8 列）再横条（第 8 行）
  for (let i = 0; i <= 5; i += 1) modules[i][8] = bit(i);
  modules[7][8] = bit(6);
  modules[8][8] = bit(7);
  modules[8][7] = bit(8);
  for (let i = 9; i <= 14; i += 1) modules[8][14 - i] = bit(i);

  // 第二份：右上角横条 + 左下角竖条
  for (let i = 0; i <= 7; i += 1) modules[8][size - 1 - i] = bit(i);
  for (let i = 8; i <= 14; i += 1) modules[size - 15 + i][8] = bit(i);
}

function penalty(modules, size) {
  let score = 0;

  const runs = (getter) => {
    for (let a = 0; a < size; a += 1) {
      let run = 1;
      for (let b = 1; b < size; b += 1) {
        if (getter(a, b) === getter(a, b - 1)) run += 1;
        else {
          if (run >= 5) score += 3 + (run - 5);
          run = 1;
        }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
  };
  runs((a, b) => modules[a][b]);
  runs((a, b) => modules[b][a]);

  for (let r = 0; r < size - 1; r += 1) {
    for (let c = 0; c < size - 1; c += 1) {
      const v = modules[r][c];
      if (v === modules[r][c + 1] && v === modules[r + 1][c] && v === modules[r + 1][c + 1]) {
        score += 3;
      }
    }
  }

  const pattern = [true, false, true, true, true, false, true, false, false, false, false];
  const reversed = pattern.slice().reverse();
  const matches = (get) => {
    for (let a = 0; a < size; a += 1) {
      for (let b = 0; b + pattern.length <= size; b += 1) {
        let hit = true;
        for (let k = 0; k < pattern.length; k += 1) {
          if (get(a, b + k) !== pattern[k]) {
            hit = false;
            break;
          }
        }
        if (hit) score += 40;
        hit = true;
        for (let k = 0; k < reversed.length; k += 1) {
          if (get(a, b + k) !== reversed[k]) {
            hit = false;
            break;
          }
        }
        if (hit) score += 40;
      }
    }
  };
  matches((a, b) => modules[a][b]);
  matches((a, b) => modules[b][a]);

  let dark = 0;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) if (modules[r][c]) dark += 1;
  }
  const ratio = (dark * 100) / (size * size);
  score += Math.floor(Math.abs(ratio - 50) / 5) * 10;
  return score;
}

/** 把文本编码成二维码矩阵。返回 [[bool]]，true 表示深色模块。
 *  forcedMask 只在自检时用，正常成品会自动选掩码。 */
function encode(text, forcedMask) {
  const bytes = Array.from(Buffer.from(text, "utf8"));
  const version = pickVersion(bytes.length);
  const codewords = buildCodewords(bytes, version);
  const base = makeMatrix(version);
  placeData(base.modules, base.reserved, base.size, codewords);

  let best = null;
  const candidates = forcedMask === undefined ? MASKS.map((_, i) => i) : [forcedMask];
  for (const maskIndex of candidates) {
    const modules = base.modules.map((row) => row.slice());
    applyMask(modules, base.reserved, base.size, maskIndex);
    drawFormat(modules, base.size, maskIndex);
    const score = penalty(modules, base.size);
    if (!best || score < best.score) best = { score, modules };
  }
  return best.modules;
}

/* ------------------------------------------------------------ 输出格式 */

/** 终端二维码：半块字符，两行模块压成一行，黑白用 ANSI 底色，跟终端主题无关。
 *
 *  quietZone 取标准要求的 4 个模块（留白不够摄像头容易对不上）。
 *  输出行数补成偶数：否则最后一行只有上半块，底部会被啃掉半行，看着像被削平了。
 */
function terminal(text, quietZone = 4) {
  const matrix = encode(text);
  let size = matrix.length + quietZone * 2;
  const extraRow = size % 2 === 1 ? 1 : 0; // 补一行白边，让每个字符格的上下两半都落在网格里
  const dark = (row, col) => {
    const r = row - quietZone;
    const c = col - quietZone;
    if (r < 0 || c < 0 || r >= matrix.length || c >= matrix.length) return false;
    return matrix[r][c];
  };

  const lines = [];
  for (let row = 0; row < size + extraRow; row += 2) {
    let line = "";
    for (let col = 0; col < size; col += 1) {
      const top = row < size && dark(row, col);
      const bottom = row + 1 < size && dark(row + 1, col);
      line += `\x1b[${top ? 30 : 37}m\x1b[${bottom ? 40 : 47}m▀`;
    }
    lines.push(line + "\x1b[0m");
  }
  return lines.join("\n");
}

/* ------------------------------------------------------------ PNG 输出 */

const CRC_TABLE = (() => {
  const table = new Array(256).fill(0);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

/** 生成 PNG（灰度、8 位），scale 是每个模块占几个像素。 */
function toPng(text, scale = 8, quietZone = 4) {
  const matrix = encode(text);
  const modules = matrix.length + quietZone * 2;
  const size = modules * scale;

  const raw = Buffer.alloc((size + 1) * size, 0);
  for (let y = 0; y < size; y += 1) {
    raw[y * (size + 1)] = 0; // 每行过滤类型 0
    for (let x = 0; x < size; x += 1) {
      const row = Math.floor(y / scale) - quietZone;
      const col = Math.floor(x / scale) - quietZone;
      const inside = row >= 0 && col >= 0 && row < matrix.length && col < matrix.length;
      const dark = inside && matrix[row][col];
      raw[y * (size + 1) + 1 + x] = dark ? 0 : 255;
    }
  }

  const zlib = require("zlib");
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // 位深
  ihdr[9] = 0; // 灰度
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

module.exports = { encode, terminal, toPng };
module.exports._debug = { formatBits, buildCodewords, makeMatrix, VERSIONS_M };

if (require.main === module) {
  const text = process.argv[2];
  if (!text) {
    console.log("用法：node qr.cjs <网址> [输出.png]");
    process.exit(1);
  }
  if (process.argv[3]) {
    require("fs").writeFileSync(process.argv[3], toPng(text));
    console.log("已保存 " + process.argv[3]);
  } else {
    console.log("");
    console.log(terminal(text));
    console.log("");
  }
}
