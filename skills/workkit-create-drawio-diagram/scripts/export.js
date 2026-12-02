#!/usr/bin/env node
// 以 draw.io desktop 的命令列模式，把單頁 .drawio 匯出為 PNG 與 JPG。
//
// 用法 : node export.js <圖檔.drawio> [--formats png,jpg] [--scale 2] [--quality 95] [--cli <draw.io 執行檔>]
//
// 輸出檔與圖檔同目錄、同主檔名，例如 diagram.drawio → diagram.png、diagram.jpg。
// 尋找 draw.io 的順序 : --cli → 環境變數 DRAWIO_CLI → 各平台的預設安裝位置與 PATH，
// 找到多個時採用 --version 最高者。
//
// 結束碼 : 0 成功、1 匯出失敗或參數錯誤、2 找不到 draw.io。
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

function parseArgs(argv) {
  const opts = { formats: ["png", "jpg"], scale: 2, quality: 95, cli: null };
  const files = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) throw new Error(`${a} 缺少參數值`);
      return argv[++i];
    };
    if (a === "--formats") opts.formats = next().split(",").map(s => s.trim().toLowerCase()).filter(Boolean);
    else if (a === "--scale") opts.scale = Number(next());
    else if (a === "--quality") opts.quality = Number(next());
    else if (a === "--cli") opts.cli = next();
    else if (a.startsWith("--")) throw new Error(`不支援的參數 : ${a}`);
    else files.push(a);
  }
  if (files.length !== 1) throw new Error("需要恰好一個 .drawio 檔案");
  const bad = opts.formats.filter(f => !["png", "jpg"].includes(f));
  if (bad.length || !opts.formats.length) throw new Error(`--formats 只支援 png、jpg : ${opts.formats.join(",")}`);
  if (!(opts.scale > 0)) throw new Error("--scale 必須大於 0");
  if (!(opts.quality >= 1 && opts.quality <= 100)) throw new Error("--quality 必須介於 1 到 100");
  return { opts, input: files[0] };
}

// ---------------------------------------------------------------------------
// 尋找 draw.io

function candidates() {
  const list = [];
  const add = p => { if (p && !list.includes(p)) list.push(p); };
  if (process.platform === "win32") {
    for (const base of [process.env.ProgramFiles, process.env["ProgramFiles(x86)"], process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "Programs")]) {
      if (base) add(path.join(base, "draw.io", "draw.io.exe"));
    }
  } else if (process.platform === "darwin") {
    add("/Applications/draw.io.app/Contents/MacOS/draw.io");
    add(path.join(os.homedir(), "Applications/draw.io.app/Contents/MacOS/draw.io"));
  } else {
    for (const p of ["/opt/drawio/drawio", "/usr/bin/drawio", "/usr/local/bin/drawio", "/snap/bin/drawio"]) add(p);
  }
  const names = process.platform === "win32" ? ["draw.io.exe", "drawio.exe"] : ["drawio", "draw.io"];
  for (const dir of (process.env.PATH || "").split(path.delimiter)) {
    if (dir) for (const n of names) add(path.join(dir, n));
  }
  return list.filter(p => { try { return fs.statSync(p).isFile(); } catch { return false; } });
}

function versionOf(cli) {
  const res = spawnSync(cli, ["--version"], { encoding: "utf8", timeout: 30000, windowsHide: true });
  const m = /(\d+)\.(\d+)\.(\d+)/.exec(`${res.stdout || ""}${res.stderr || ""}`);
  return m ? m.slice(1).map(Number) : null;
}

const newer = (a, b) => {
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
};

function findDrawio(explicit) {
  const forced = explicit || process.env.DRAWIO_CLI;
  if (forced) {
    if (!fs.existsSync(forced)) return { error: `指定的 draw.io 不存在 : ${forced}` };
    return { cli: forced, version: versionOf(forced) };
  }
  let best = null;
  for (const cli of candidates()) {
    const version = versionOf(cli);
    if (version && (!best || newer(version, best.version))) best = { cli, version };
  }
  return best || { error: "找不到 draw.io desktop，請安裝 https://www.drawio.com/ 或以環境變數 DRAWIO_CLI 指定執行檔" };
}

// ---------------------------------------------------------------------------
// 讀取匯出圖片的尺寸，用於確認產出

function imageSize(file) {
  const buf = fs.readFileSync(file);
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let p = 2;
    while (p + 9 < buf.length) {
      if (buf[p] !== 0xff) { p++; continue; }
      const marker = buf[p + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { h: buf.readUInt16BE(p + 5), w: buf.readUInt16BE(p + 7) };
      }
      p += 2 + buf.readUInt16BE(p + 2);
    }
  }
  return null;
}

// ---------------------------------------------------------------------------

function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(`⛔ ${e.message}`);
    console.error("用法 : node export.js <圖檔.drawio> [--formats png,jpg] [--scale 2] [--quality 95] [--cli <draw.io 執行檔>]");
    process.exit(1);
  }
  const { opts } = args;
  const input = path.resolve(args.input);
  if (!fs.existsSync(input)) {
    console.error(`⛔ 找不到圖檔 : ${input}`);
    process.exit(1);
  }

  const found = findDrawio(opts.cli);
  if (found.error) {
    console.error(`⛔ ${found.error}`);
    process.exit(2);
  }
  console.log(`draw.io : ${found.cli} ( ${found.version ? found.version.join(".") : "版本不明"} )`);

  const base = input.replace(/\.(drawio|xml)$/i, "");
  let failed = false;
  for (const format of opts.formats) {
    const output = `${base}.${format}`;
    const started = Date.now();
    // 圖檔只有一頁：-p 1 在頁碼從 0 起算的版本會落到最後一頁，在從 1 起算的版本即第一頁，兩者都是唯一的那頁；
    // 省略 -p 時部分版本匯出的圖片會多出捲軸
    const cliArgs = ["-x", "-f", format, "-s", String(opts.scale), "-b", "0", "-p", "1"];
    if (format === "png") cliArgs.push("-t");
    if (format === "jpg") cliArgs.push("-q", String(opts.quality));
    cliArgs.push("-o", output, input);
    const res = spawnSync(found.cli, cliArgs, { encoding: "utf8", timeout: 120000, windowsHide: true });
    let ok = res.status === 0 && fs.existsSync(output) && fs.statSync(output).mtimeMs >= started - 2000 && fs.statSync(output).size > 0;
    const size = ok ? imageSize(output) : null;
    if (!size) ok = false;
    if (ok) {
      console.log(`${format.toUpperCase()} : ${output} ( ${size.w}×${size.h}px )`);
    } else {
      failed = true;
      const detail = `${res.error ? res.error.message : ""}${res.stderr || ""}`.trim();
      console.error(`⛔ ${format.toUpperCase()} 匯出失敗 : ${output}${detail ? `\n${detail}` : ""}`);
    }
  }
  process.exit(failed ? 1 : 0);
}

main();
