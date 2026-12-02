#!/usr/bin/env node
// 依架構圖描述 ( 宣告、群組、連結 ) 產生未壓縮的 draw.io 檔案。
//
// 用法：
//   node build.js <描述.md> <輸出.drawio> [--base <目錄>] [--title <名稱>]
//
//   --base <目錄>   圖示相對路徑的基準目錄，預設為目前目錄
//   --title <名稱>  draw.io 分頁名稱，預設 architecture
//
// 樣式為技能固定，數值集中於 STYLE，與 references/style.md 第 1 節一致；不提供樣式選項。
//
// 結束代碼：成功為 0；描述有誤或圖示無法讀取時為 1，並列出所有問題。
"use strict";

const fs = require("fs");
const path = require("path");

const STYLE = {
  iconSize: 50, // 圖示方格邊長，圖示長邊縮放為此值並置中於方格
  linkGap: 2, // 連結線端點與物件的距離
  colGap: 40, // 物件水平間距
  rowGap: 20, // 物件垂直間距 ( 圖示有文字時由文字下緣起算 )
  fontSize: 12,
  textColor: "#333333", // 圖示文字與連結文字
  lineColor: "#333333", // 連結線
  box: { w: 100, h: 50, radius: 2, fill: "#FFFFFF", stroke: "#000000", text: "#000000", maxLines: 3 },
  group: { padding: 10, radius: 2, fill: "#FFFFFF", opacity: 50, stroke: "#666666", text: "#666666" },
  bg: { padding: 10, color: "#E6E6E6" },
  portGap: 5, // 終點同側多條線、雙向兩條線的間距
  bendRatio: 0.3, // 非同欄同列時，由起點走到此比例的距離後轉彎
  lineRadius: 1, // 連結線轉角圓弧半徑
  labelRatio: 0.8, // 連結文字寬度上限佔線段距離的比例
  arrowSize: 4,
};

const LINE_H = 15; // 一行 12pt 文字的高度
const ICON_LABEL_H = 17; // 圖示下方文字的高度 ( 間距 2 + 一行文字 )
const GROUP_HEADER = 16; // 群組名稱列的高度，位於內距之上
const BOX_TEXT_W = 92; // 文字框內可排文字的寬度 ( 扣除左右留白 )
const LABEL_GAP = 2; // 雙向兩條線的文字與線的距離
const LABEL_MARGIN = 2; // 連結文字與群組邊框的最小距離
const DETOUR_RISE = 15; // 繞行時與途經物件的距離
const BENDS = [0.3, 0.2, 0.4, 0.5, 0.6, 0.7, 0.8, 0.15, 0.85]; // 轉彎位置候選，0.3 為規格值
const NO_RESERVE = Object.freeze({ north: 0, south: 0, east: 0, west: 0 }); // 群組為繞行路線預留的空間

// ---------------------------------------------------------------------------
// 參數
// ---------------------------------------------------------------------------

function parseArgs(argv) {
  const opts = { base: process.cwd(), title: "architecture" };
  const files = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--base" || a === "--title") {
      if (i + 1 >= argv.length) throw new Error(`${a} 缺少參數值`);
      opts[a.slice(2)] = argv[++i];
    } else if (a.startsWith("--")) {
      throw new Error(`不支援的選項：${a}`);
    } else {
      files.push(a);
    }
  }
  if (files.length !== 2) throw new Error("用法：node build.js <描述.md> <輸出.drawio> [--base <目錄>] [--title <名稱>]");
  return { opts, input: files[0], output: files[1] };
}

// ---------------------------------------------------------------------------
// 描述解析
// ---------------------------------------------------------------------------

const SECTIONS = { 宣告: "decl", 群組: "group", 連結: "link", 格式: "format" };
const POS = "(?:[(（]\\s*(\\d+)\\s*[,，]\\s*(\\d+)\\s*[)）])?";

function cleanName(s) {
  return s.trim().replace(/^[`"']|[`"']$/g, "").trim();
}

function parseDescription(text) {
  const leaves = [];
  const groups = [];
  const links = [];
  const errors = [];
  const ignored = []; // 不解讀的 ## 章節名稱，樣式由技能固定，格式章節也在此列
  let section = null;
  text.split(/\r?\n/).forEach((raw, idx) => {
    const line = idx + 1;
    const heading = raw.match(/^\s*##(?!#)\s*(.+?)\s*$/);
    if (heading) {
      section = SECTIONS[heading[1].replace(/\s/g, "")] || "other";
      if ((section === "format" || section === "other") && !ignored.includes(heading[1])) ignored.push(heading[1]);
      return;
    }
    const item = raw.match(/^\s*[+*-]\s+(.*\S)\s*$/);
    if (!item || !section || section === "format" || section === "other") return;
    const body = item[1];

    if (section === "decl") {
      const m = body.match(/^(.+?)\s*[:：]\s*(.+)$/);
      if (!m) { errors.push(`第 ${line} 行：宣告格式應為「名稱 : 圖示路徑」或「名稱 : [文字]」`); return; }
      if (/^[[［]/.test(m[2])) {
        const box = m[2].match(new RegExp(`^[[［](.*)[\\]］]\\s*${POS}$`));
        if (!box) { errors.push(`第 ${line} 行：文字框格式應為「名稱 : [文字] [(欄,列)]」`); return; }
        leaves.push({
          kind: "box",
          name: cleanName(m[1]),
          text: box[1].trim(),
          col: box[2] ? Number(box[2]) : null,
          row: box[3] ? Number(box[3]) : null,
          line,
        });
        return;
      }
      const rest = m[2].match(new RegExp(`^(?:\`([^\`]+)\`|"([^"]+)"|'([^']+)'|([^|｜(（]+?))\\s*${POS}\\s*(?:[|｜]\\s*(.*))?$`));
      if (!rest) { errors.push(`第 ${line} 行：無法解析圖示路徑、(欄,列) 或顯示文字`); return; }
      leaves.push({
        kind: "icon",
        name: cleanName(m[1]),
        file: (rest[1] || rest[2] || rest[3] || rest[4]).trim(),
        col: rest[5] ? Number(rest[5]) : null,
        row: rest[6] ? Number(rest[6]) : null,
        label: rest[7] !== undefined && rest[7].trim() ? rest[7].trim() : null,
        line,
      });
      return;
    }

    if (section === "group") {
      const m = body.match(new RegExp(`^(.+?)\\s*[:：]\\s*(.+?)\\s*${POS}$`));
      if (!m) { errors.push(`第 ${line} 行：群組格式應為「群組名稱 : 成員, 成員 [(欄,列)]」`); return; }
      groups.push({
        kind: "group",
        name: cleanName(m[1]),
        members: m[2].split(/[,，、]/).map(cleanName).filter(Boolean),
        col: m[3] ? Number(m[3]) : null,
        row: m[4] ? Number(m[4]) : null,
        line,
      });
      return;
    }

    if (section === "link") {
      const patterns = [
        { re: /^(.+?)\s+<--\s+(.+?)\s+-->\s+(.+)$/, both: true, labelled: true },
        { re: /^(.+?)\s*<-->\s*(.+)$/, both: true, labelled: false },
        { re: /^(.+?)\s+--\s+(.+?)\s+-->\s+(.+)$/, both: false, labelled: true },
        { re: /^(.+?)\s*-->\s*(.+)$/, both: false, labelled: false },
      ];
      for (const p of patterns) {
        const m = body.match(p.re);
        if (!m) continue;
        links.push({
          from: cleanName(m[1]),
          to: cleanName(p.labelled ? m[3] : m[2]),
          label: p.labelled ? m[2].trim() : null,
          both: p.both,
          line,
        });
        return;
      }
      errors.push(`第 ${line} 行：連結格式應為「A -- 文字 --> B」、「A --> B」、「A <-- 文字 --> B」或「A <--> B」`);
    }
  });
  return { leaves, groups, links, errors, ignored };
}

// ---------------------------------------------------------------------------
// 圖示讀取
// ---------------------------------------------------------------------------

function svgLength(v) {
  if (!v) return null;
  const m = String(v).trim().match(/^([\d.]+)\s*(px|pt)?$/);
  if (!m) return null;
  return Number(m[1]) * (m[2] === "pt" ? 4 / 3 : 1);
}

function readImage(file) {
  const buf = fs.readFileSync(file);
  const sig = buf.subarray(0, 8);
  if (sig.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { mime: "image/png", w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), buf };
  }
  if (/^GIF8[79]a$/.test(buf.subarray(0, 6).toString("latin1"))) {
    return { mime: "image/gif", w: buf.readUInt16LE(6), h: buf.readUInt16LE(8), buf };
  }
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    const sof = [0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf];
    let p = 2;
    while (p + 9 < buf.length) {
      if (buf[p] !== 0xff) { p++; continue; }
      const marker = buf[p + 1];
      if (marker === 0xff) { p++; continue; }
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) { p += 2; continue; }
      const len = buf.readUInt16BE(p + 2);
      if (sof.includes(marker)) return { mime: "image/jpeg", h: buf.readUInt16BE(p + 5), w: buf.readUInt16BE(p + 7), buf };
      p += 2 + len;
    }
    throw new Error("JPEG 檔案找不到尺寸資訊");
  }
  const text = buf.toString("utf8");
  const svg = text.match(/<svg\b[^>]*>/i);
  if (svg) {
    const attr = k => { const m = svg[0].match(new RegExp(`\\s${k}\\s*=\\s*["']([^"']*)["']`, "i")); return m ? m[1] : null; };
    let w = svgLength(attr("width"));
    let h = svgLength(attr("height"));
    const vb = (attr("viewBox") || "").trim().split(/[\s,]+/).map(Number);
    if ((!w || !h) && vb.length === 4 && vb[2] > 0 && vb[3] > 0) {
      if (w && !h) h = (w * vb[3]) / vb[2];
      else if (h && !w) w = (h * vb[2]) / vb[3];
      else { w = vb[2]; h = vb[3]; }
    }
    if (!w || !h) throw new Error("SVG 沒有可用的 width / height 或 viewBox");
    return { mime: "image/svg+xml", w, h, buf };
  }
  throw new Error("不支援的圖片格式 ( 支援 PNG、JPEG、GIF、SVG )");
}

// ---------------------------------------------------------------------------
// 文字量測與換行 ( 估算值，略大於 Helvetica 的字寬；中日韓文字為 1 字寬 )
// ---------------------------------------------------------------------------

const isLatin = ch => /[\u0000-\u024f]/.test(ch);

function charWidth(ch) {
  if (!isLatin(ch)) return 1;
  if (/[A-Z]/.test(ch)) return 0.7;
  if (/[a-z0-9]/.test(ch)) return 0.56;
  if (ch === " ") return 0.28;
  return 0.4;
}

function textWidth(s) {
  let w = 0;
  for (const ch of s || "") w += charWidth(ch) * STYLE.fontSize;
  return w;
}

// 拉丁字元連續組成的單字不拆開，其他字元可逐字換行
function tokenize(s) {
  const tokens = [];
  let word = "";
  let space = false;
  const flush = () => {
    if (!word) return;
    tokens.push({ text: word, w: textWidth(word), space });
    word = "";
    space = false;
  };
  for (const ch of String(s || "")) {
    if (/\s/.test(ch)) { flush(); space = tokens.length > 0; continue; }
    if (isLatin(ch)) { word += ch; continue; }
    flush();
    tokens.push({ text: ch, w: textWidth(ch), space });
    space = false;
  }
  flush();
  return tokens;
}

function greedyWrap(tokens, maxW) {
  const spaceW = textWidth(" ");
  const lines = [];
  let cur = null;
  for (const t of tokens) {
    const sep = cur && t.space ? spaceW : 0;
    if (cur && cur.w + sep + t.w > maxW + 0.01) { lines.push(cur); cur = null; }
    if (!cur) cur = { text: t.text, w: t.w };
    else { cur.text += (t.space ? " " : "") + t.text; cur.w += sep + t.w; }
  }
  if (cur) lines.push(cur);
  return lines;
}

// 先以最大寬度決定行數，再找出行數不變的最小寬度，使各行長度接近
function wrapText(s, maxW) {
  const tokens = tokenize(s);
  const maxToken = Math.max(0, ...tokens.map(t => t.w));
  let lines = greedyWrap(tokens, maxW);
  if (lines.length > 1 && Number.isFinite(maxW)) {
    let lo = maxToken;
    let hi = Math.max(maxW, maxToken);
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (greedyWrap(tokens, mid).length <= lines.length) hi = mid;
      else lo = mid;
    }
    lines = greedyWrap(tokens, hi);
  }
  return {
    lines: lines.map(l => l.text),
    w: Math.max(0, ...lines.map(l => l.w)),
    h: lines.length * LINE_H,
    maxToken,
  };
}

// ---------------------------------------------------------------------------
// 模型檢查
// ---------------------------------------------------------------------------

const round2 = v => Math.round(v * 100) / 100;

function buildModel(desc, opts) {
  const errors = [...desc.errors];
  const byName = new Map();
  let order = 0;
  for (const n of [...desc.leaves, ...desc.groups]) {
    if (!n.name) { errors.push(`第 ${n.line} 行：名稱不可為空`); continue; }
    if (byName.has(n.name)) { errors.push(`第 ${n.line} 行：名稱重複：${n.name}`); continue; }
    if (n.col === 0 || n.row === 0) errors.push(`第 ${n.line} 行：${n.name} 的 (欄,列) 由 1 起算`);
    n.order = order++;
    n.parent = null;
    byName.set(n.name, n);
  }
  if (desc.leaves.length === 0) errors.push("## 宣告 章節沒有任何項目");

  for (const g of desc.groups) {
    if (g.members.length === 0) errors.push(`第 ${g.line} 行：群組 ${g.name} 沒有成員`);
    for (const m of g.members) {
      const node = byName.get(m);
      if (!node) { errors.push(`第 ${g.line} 行：群組 ${g.name} 的成員 ${m} 未宣告`); continue; }
      if (node === g) { errors.push(`第 ${g.line} 行：群組 ${g.name} 不可包含自己`); continue; }
      if (node.parent) { errors.push(`第 ${g.line} 行：${m} 同時屬於群組 ${node.parent.name} 與 ${g.name}`); continue; }
      node.parent = g;
    }
  }
  for (const g of desc.groups) {
    const seen = new Set();
    for (let p = g; p; p = p.parent) {
      if (seen.has(p)) { errors.push(`第 ${g.line} 行：群組 ${g.name} 形成循環包含`); break; }
      seen.add(p);
    }
  }
  for (const l of desc.links) {
    for (const end of [l.from, l.to]) if (!byName.has(end)) errors.push(`第 ${l.line} 行：連結的 ${end} 未宣告`);
    if (l.from === l.to) errors.push(`第 ${l.line} 行：連結的起點與終點相同：${l.from}`);
    const a = byName.get(l.from);
    const b = byName.get(l.to);
    if (!a || !b || a === b) continue;
    for (const [outer, inner] of [[a, b], [b, a]]) {
      // 深度上限避免群組循環包含時無限迴圈 ( 循環已另行列為錯誤 )
      let p = inner.parent;
      for (let depth = 0; p && depth <= desc.groups.length; depth++, p = p.parent) {
        if (p === outer) { errors.push(`第 ${l.line} 行：群組 ${outer.name} 不可與自己的成員 ${inner.name} 相連`); break; }
      }
    }
  }
  for (const leaf of desc.leaves) {
    if (leaf.kind === "box") {
      if (!leaf.text) { errors.push(`第 ${leaf.line} 行：文字框 ${leaf.name} 的文字不可為空`); continue; }
      const lines = wrapText(leaf.text, BOX_TEXT_W).lines.length;
      if (lines > STYLE.box.maxLines) {
        errors.push(`第 ${leaf.line} 行：文字框 ${leaf.name} 的文字約需 ${lines} 行，超過 ${STYLE.box.maxLines} 行，請縮短文字`);
      }
      continue;
    }
    const file = path.resolve(opts.base, leaf.file.split("\\").join("/"));
    if (!fs.existsSync(file)) { errors.push(`第 ${leaf.line} 行：圖示檔案不存在：${leaf.file}`); continue; }
    try {
      const img = readImage(file);
      const scale = STYLE.iconSize / Math.max(img.w, img.h);
      leaf.image = img;
      leaf.iw = round2(img.w * scale);
      leaf.ih = round2(img.h * scale);
    } catch (err) {
      errors.push(`第 ${leaf.line} 行：${leaf.file}：${err.message}`);
    }
  }
  return { errors, byName, leaves: desc.leaves, groups: desc.groups, links: desc.links };
}

// 連結合併為線條：
//   A <--> B、A <-- 文字 --> B → 一條雙箭頭線
//   A --> B 與 B --> A 各只有一條時：文字相同 ( 含皆無文字 ) → 一條雙箭頭線；文字不同 → 兩條單箭頭線 ( pair )
function buildLines(links) {
  const lines = [];
  const used = new Set();
  const samePair = (k, a, b) => (k.from === a && k.to === b) || (k.from === b && k.to === a);
  links.forEach((l, i) => {
    if (used.has(i)) return;
    used.add(i);
    if (!l.both) {
      const same = links.filter(k => !k.both && k.from === l.from && k.to === l.to);
      const rev = links.filter(k => !k.both && k.from === l.to && k.to === l.from);
      const anyBoth = links.some(k => k.both && samePair(k, l.from, l.to));
      if (same.length === 1 && rev.length === 1 && !anyBoth) {
        used.add(links.indexOf(rev[0]));
        const kind = (l.label || "") === (rev[0].label || "") ? "double" : "pair";
        lines.push({ kind, from: l.from, to: l.to, label: l.label, links: [l, rev[0]] });
        return;
      }
    }
    lines.push({ kind: l.both ? "double" : "single", from: l.from, to: l.to, label: l.label, links: [l] });
  });
  return lines;
}

// ---------------------------------------------------------------------------
// 格線：每一層 ( 整張圖或一個群組 ) 依連結方向由左至右分欄，群組在上一層佔多欄多列；
// 最後展開為整張圖共用的欄與列，同一欄、同一列的物件中心線對齊
// ---------------------------------------------------------------------------

function planGrid(model) {
  const all = [...model.leaves, ...model.groups];
  const errors = [];
  const firstOrder = n => (n.kind === "group" ? Math.min(n.order, ...childrenOf(n).map(firstOrder)) : n.order);
  const childrenOf = parent => all.filter(n => n.parent === parent).sort((a, b) => firstOrder(a) - firstOrder(b));
  const levelMember = (node, members) => {
    for (let n = node; n; n = n.parent) if (members.has(n)) return n;
    return null;
  };
  // 連結端點在所屬項目內的列位置 ( 端點為群組時取其中間列 )
  const relRow = (node, item) => {
    if (node === item) return item.kind === "group" ? (item.span.h - 1) / 2 : 0;
    let child = node;
    while (child.parent !== item) child = child.parent;
    return item.inner.place.get(child).row + relRow(node, child);
  };

  function layoutLevel(items) {
    for (const it of items) {
      if (it.kind === "group") {
        it.inner = layoutLevel(childrenOf(it));
        it.span = { w: it.inner.cols, h: it.inner.rows };
      } else {
        it.span = { w: 1, h: 1 };
      }
    }
    const members = new Set(items);
    const succ = new Map(items.map(n => [n, []]));
    const pred = new Map(items.map(n => [n, []]));
    for (const ln of model.lines) {
      const s = model.byName.get(ln.from);
      const t = model.byName.get(ln.to);
      const a = levelMember(s, members);
      const b = levelMember(t, members);
      if (a && b && a !== b) {
        const e = { a, b, s, t };
        succ.get(a).push(e);
        pred.get(b).push(e);
      }
    }

    // 以宣告順序深度優先走訪，標記形成循環的反向邊
    const back = new Set();
    const state = new Map();
    const visit = n => {
      state.set(n, 1);
      for (const e of succ.get(n)) {
        if (state.get(e.b) === 1) back.add(e);
        else if (!state.get(e.b)) visit(e.b);
      }
      state.set(n, 2);
    };
    items.forEach(n => { if (!state.get(n)) visit(n); });

    // 分欄：最長路徑，指定欄者優先
    const indeg = new Map(items.map(n => [n, pred.get(n).filter(e => !back.has(e)).length]));
    const queue = items.filter(n => indeg.get(n) === 0);
    const layer = new Map();
    while (queue.length) {
      const n = queue.shift();
      const fromPred = Math.max(-1, ...pred.get(n).filter(e => !back.has(e)).map(e => layer.get(e.a)));
      layer.set(n, n.col ? n.col - 1 : fromPred + 1);
      for (const e of succ.get(n)) {
        if (back.has(e)) continue;
        indeg.set(e.b, indeg.get(e.b) - 1);
        if (indeg.get(e.b) === 0) queue.push(e.b);
      }
    }

    // 分列：指定列者固定；其餘對齊已放置的相連項目 ( 取平均 )，同一目標列的多個項目以該列為中心排開
    const place = new Map();
    let colCursor = 0;
    const layers = [...new Set(items.map(n => layer.get(n)))].sort((a, b) => a - b);
    for (const L of layers) {
      const col = items.filter(n => layer.get(n) === L);
      const occupied = [];
      const overlap = (r, h) => occupied.find(o => r < o.r + o.h && o.r < r + h);
      // 只對齊其他欄已放置的項目；同一欄的項目無法同列
      const placedElsewhere = m => place.has(m) && layer.get(m) !== L;
      const desired = n => {
        const ds = pred.get(n).filter(e => placedElsewhere(e.a)).map(e => place.get(e.a).row + relRow(e.s, e.a) - relRow(e.t, n));
        if (!ds.length) {
          for (const e of succ.get(n)) if (placedElsewhere(e.b)) ds.push(place.get(e.b).row + relRow(e.t, e.b) - relRow(e.s, n));
        }
        return ds.length ? Math.round(ds.reduce((x, y) => x + y, 0) / ds.length) : null;
      };
      for (const n of col.filter(it => it.row)) {
        const r = n.row - 1;
        const hit = overlap(r, n.span.h);
        if (hit) errors.push(`第 ${n.line} 行：${n.name} 指定的位置與 ${hit.n.name} 重疊`);
        occupied.push({ r, h: n.span.h, n });
        place.set(n, { row: r });
      }
      const free = col.filter(it => !it.row).map(n => ({ n, d: desired(n) }))
        .sort((p, q) => (p.d === null ? Infinity : p.d) - (q.d === null ? Infinity : q.d) || firstOrder(p.n) - firstOrder(q.n));
      let cursor = -Infinity;
      for (let i = 0; i < free.length;) {
        let j = i;
        while (j < free.length && free[j].d === free[i].d) j++;
        const cluster = free.slice(i, j);
        const total = cluster.reduce((s, c) => s + c.n.span.h, 0);
        let target = free[i].d === null ? 0 : free[i].d - (cluster.length > 1 ? Math.floor((total - 1) / 2) : 0);
        for (const c of cluster) {
          let r = Math.max(target, cursor);
          while (overlap(r, c.n.span.h)) r++;
          occupied.push({ r, h: c.n.span.h, n: c.n });
          place.set(c.n, { row: r });
          cursor = r + c.n.span.h;
          target = cursor;
        }
        i = j;
      }
      const S = Math.max(...col.map(n => n.span.w));
      for (const n of col) place.get(n).col = colCursor + Math.floor((S - n.span.w) / 2);
      colCursor += S;
    }

    // 移除空白的列，列號由 0 起算
    const usedRows = new Set();
    for (const [n, p] of place) for (let k = 0; k < n.span.h; k++) usedRows.add(p.row + k);
    const remap = new Map([...usedRows].sort((a, b) => a - b).map((r, i) => [r, i]));
    for (const p of place.values()) p.row = remap.get(p.row);
    return { cols: colCursor, rows: usedRows.size, place };
  }

  const top = layoutLevel(childrenOf(null));
  const assign = (level, c0, r0) => {
    for (const [n, p] of level.place) {
      const c = c0 + p.col;
      const r = r0 + p.row;
      if (n.kind === "group") {
        Object.assign(n, { c0: c, c1: c + n.span.w - 1, r0: r, r1: r + n.span.h - 1 });
        assign(n.inner, c, r);
      } else {
        Object.assign(n, { gc: c, gr: r });
      }
    }
  };
  assign(top, 0, 0);
  return { cols: top.cols, rows: top.rows, errors, childrenOf, nameExtra: new Array(top.cols).fill(0) };
}

// ---------------------------------------------------------------------------
// 座標：欄寬、列高取該欄、該列最大的物件；間距加上相鄰群組的內距與名稱列
// ---------------------------------------------------------------------------

const unionBox = (...boxes) => {
  const bs = boxes.filter(Boolean);
  const x0 = Math.min(...bs.map(b => b.x));
  const y0 = Math.min(...bs.map(b => b.y));
  const x1 = Math.max(...bs.map(b => b.x + b.w));
  const y1 = Math.max(...bs.map(b => b.y + b.h));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
};

function computeGeometry(model, grid, labelExtra) {
  const { cols, rows } = grid;
  const p = STYLE.group.padding;
  const half = STYLE.iconSize / 2;
  const hw = new Array(cols).fill(0);
  const above = new Array(rows).fill(0);
  const below = new Array(rows).fill(0);
  for (const n of model.leaves) {
    n.labelW = n.kind === "icon" && n.label ? textWidth(n.label) + 4 : 0;
    const h = n.kind === "box" ? STYLE.box.w / 2 : Math.max(half, n.labelW / 2);
    const up = n.kind === "box" ? STYLE.box.h / 2 : half;
    const down = n.kind === "box" ? STYLE.box.h / 2 : Math.max(half, n.label ? n.ih / 2 + ICON_LABEL_H : 0);
    hw[n.gc] = Math.max(hw[n.gc], h);
    above[n.gr] = Math.max(above[n.gr], up);
    below[n.gr] = Math.max(below[n.gr], down);
  }
  const covers = (g, r, c) => g.c0 <= c && c <= g.c1 && g.r0 <= r && r <= g.r1;
  const occ = (r, c) => model.leaves.some(n => n.gc === c && n.gr === r) || model.groups.some(g => covers(g, r, c));
  // 群組邊框所需的空間：內距 ( 上側再加名稱列 ) 與繞行路線預留的空間
  const res = g => labelExtra.reserve.get(g) || NO_RESERVE;
  const frameSpace = (f, side) => model.groups.filter(f)
    .reduce((s, g) => s + p + (side === "north" ? GROUP_HEADER : 0) + res(g)[side], 0);
  // 相鄰兩欄 ( 列 ) 在同一列 ( 欄 ) 都有內容時，間距加上兩者之間的群組邊框所需的空間
  const colGap = [];
  for (let c = 0; c + 1 < cols; c++) {
    let extra = 0;
    for (let r = 0; r < rows; r++) {
      if (!occ(r, c) || !occ(r, c + 1)) continue;
      extra = Math.max(extra, frameSpace(g => g.c1 === c && covers(g, r, c), "east") + frameSpace(g => g.c0 === c + 1 && covers(g, r, c + 1), "west"));
    }
    colGap.push(STYLE.colGap + extra + labelExtra.col[c]);
  }
  const rowGap = [];
  for (let r = 0; r + 1 < rows; r++) {
    let extra = 0;
    for (let c = 0; c < cols; c++) {
      if (!occ(r, c) || !occ(r + 1, c)) continue;
      extra = Math.max(extra, frameSpace(g => g.r1 === r && covers(g, r, c), "south") + frameSpace(g => g.r0 === r + 1 && covers(g, r + 1, c), "north"));
    }
    rowGap.push(STYLE.rowGap + extra + labelExtra.row[r]);
  }

  // 群組名稱比框寬時，框往右加寬，並加大右側欄距；加寬只取決於群組內部的欄，重算數次即穩定
  let xc;
  let yc;
  for (let pass = 0; pass < 8; pass++) {
    xc = [];
    yc = [];
    for (let c = 0; c < cols; c++) xc[c] = c === 0 ? hw[0] : xc[c - 1] + hw[c - 1] + colGap[c - 1] + grid.nameExtra[c - 1] + hw[c];
    for (let r = 0; r < rows; r++) yc[r] = r === 0 ? above[0] : yc[r - 1] + below[r - 1] + rowGap[r - 1] + above[r];

    for (const n of model.leaves) {
      const cx = xc[n.gc];
      const cy = yc[n.gr];
      Object.assign(n, { cx, cy });
      if (n.kind === "icon") {
        n.box = { x: cx - n.iw / 2, y: cy - n.ih / 2, w: n.iw, h: n.ih };
        n.labelBox = n.label ? { x: cx - n.labelW / 2, y: cy + n.ih / 2, w: n.labelW, h: ICON_LABEL_H } : null;
        n.foot = unionBox({ x: cx - half, y: cy - half, w: 2 * half, h: 2 * half }, n.labelBox);
      } else {
        n.box = { x: cx - STYLE.box.w / 2, y: cy - STYLE.box.h / 2, w: STYLE.box.w, h: STYLE.box.h };
        n.labelBox = null;
        n.foot = n.box;
      }
    }
    let changed = false;
    const frameOf = g => {
      const u = unionBox(...grid.childrenOf(g).map(k => (k.kind === "group" ? frameOf(k) : k.foot)));
      const rv = res(g);
      const f = {
        x: u.x - p - rv.west,
        y: u.y - p - GROUP_HEADER - rv.north,
        w: u.w + 2 * p + rv.west + rv.east,
        h: u.h + 2 * p + GROUP_HEADER + rv.north + rv.south,
      };
      const need = textWidth(g.name) + 2 * p;
      if (f.w < need) {
        const d = need - f.w;
        f.w = need;
        if (g.c1 + 1 < cols && grid.nameExtra[g.c1] < d - 0.01) { grid.nameExtra[g.c1] = d; changed = true; }
      }
      Object.assign(g, { box: f, foot: f, cx: f.x + f.w / 2, cy: f.y + f.h / 2 });
      return f;
    };
    grid.childrenOf(null).filter(n => n.kind === "group").forEach(frameOf);
    if (!changed) break;
  }
  return { xc, yc };
}

// ---------------------------------------------------------------------------
// 連結線
// ---------------------------------------------------------------------------

const southExtra = n => (n.kind === "icon" && n.label ? ICON_LABEL_H : 0);
const crossOf = (n, o) => (o === "H" ? n.cy : n.cx);
const mainOf = (pt, o) => (o === "H" ? pt.x : pt.y);
const crossPt = (pt, o) => (o === "H" ? pt.y : pt.x);

function portPoint(n, side, cross) {
  const g = STYLE.linkGap;
  const b = n.box;
  if (side === "east") return { x: b.x + b.w + g, y: cross };
  if (side === "west") return { x: b.x - g, y: cross };
  if (side === "south") return { x: cross, y: b.y + b.h + g + southExtra(n) };
  return { x: cross, y: b.y - g };
}

// draw.io 以外擴 perimeterSpacing 後的方框換算出入點比例；圖示下方有文字時，下側出入點移到文字下方
function portStyle(prefix, n, side, cross) {
  const g = STYLE.linkGap;
  const b = n.box;
  const ratio = (v, start, size) => Number(Math.min(1, Math.max(0, (v - start) / size)).toFixed(4));
  const rx = ratio(cross, b.x - g, b.w + 2 * g);
  const ry = ratio(cross, b.y - g, b.h + 2 * g);
  const xy = { east: [1, ry], west: [0, ry], north: [rx, 0], south: [rx, 1] }[side];
  const extra = side === "south" ? southExtra(n) : 0;
  return `${prefix}X=${xy[0]};${prefix}Y=${xy[1]};${prefix}Dx=0;${prefix}Dy=${extra};` + (extra ? `${prefix}Perimeter=0;` : "");
}

function segmentsOf(pts) {
  const out = [];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    if (Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01) continue;
    if (Math.abs(a.y - b.y) < 0.01) out.push({ o: "H", c: a.y, a: Math.min(a.x, b.x), b: Math.max(a.x, b.x) });
    else out.push({ o: "V", c: a.x, a: Math.min(a.y, b.y), b: Math.max(a.y, b.y) });
  }
  return out;
}

function hitsBox(sg, box) {
  const [c0, c1, a0, a1] = sg.o === "H"
    ? [box.y, box.y + box.h, box.x, box.x + box.w]
    : [box.x, box.x + box.w, box.y, box.y + box.h];
  return sg.c > c0 + 0.5 && sg.c < c1 - 0.5 && sg.a < a1 - 0.5 && sg.b > a0 + 0.5;
}
const collinear = (s, t, tol) => s.o === t.o && Math.abs(s.c - t.c) < tol && Math.min(s.b, t.b) - Math.max(s.a, t.a) > 1;
const crosses = (s, t) => s.o !== t.o && t.c > s.a + 0.5 && t.c < s.b - 0.5 && s.c > t.a + 0.5 && s.c < t.b - 0.5;

function zPath(p0, p1, o, m) {
  return o === "H"
    ? [p0, { x: m, y: p0.y }, { x: m, y: p1.y }, p1]
    : [p0, { x: p0.x, y: m }, { x: p1.x, y: m }, p1];
}

// 與 draw.io 相同的方式取折線長度的中點 ( 連結文字的基準位置 )
function pathMidpoint(pts) {
  const segs = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    segs.push(d);
    total += d;
  }
  const dist = Math.round(total / 2);
  let length = 0;
  let index = 1;
  let segment = segs[0];
  while (dist >= Math.round(length + segment) && index < pts.length - 1) {
    length += segment;
    segment = segs[index++];
  }
  const factor = segment === 0 ? 0 : (dist - length) / segment;
  const a = pts[index - 1];
  const b = pts[index];
  return { x: a.x + (b.x - a.x) * factor, y: a.y + (b.y - a.y) * factor };
}

// 線段上被群組邊框切開後最長的一段，連結文字放在這一段的中間，避免壓在邊框上
function corridor(seg, frames) {
  const cuts = [];
  for (const f of frames) {
    const [c0, c1, e0, e1] = seg.o === "H" ? [f.y, f.y + f.h, f.x, f.x + f.w] : [f.x, f.x + f.w, f.y, f.y + f.h];
    if (seg.c <= c0 || seg.c >= c1) continue;
    for (const e of [e0, e1]) if (e > seg.a + 0.5 && e < seg.b - 0.5) cuts.push(e);
  }
  const pts = [seg.a, ...cuts.sort((x, y) => x - y), seg.b];
  let best = null;
  for (let i = 1; i < pts.length; i++) {
    if (!best || pts[i] - pts[i - 1] > best.len) best = { a: pts[i - 1], b: pts[i], len: pts[i] - pts[i - 1] };
  }
  return best;
}

// 水平線段的文字換行使寬度不超過線段的 labelRatio；壓在線上 ( side 為 0 ) 時兩端再留出箭頭的長度。
// 垂直線段的文字不換行，壓在線上時高度不超過線段的 labelRatio，放在線旁時不超出線段。
// 單字無法換行或文字太長時回報不足的長度，由呼叫端加大間距
function placeLabel(text, seg, side, frames) {
  const len = seg.b - seg.a;
  const cor = corridor(seg, frames);
  // 壓在線上且可用的一段到達線的端點時，該端留出箭頭的長度
  const arrowPad = STYLE.arrowSize + 2;
  const padA = side === 0 && cor.a <= seg.a + 0.5 ? arrowPad : LABEL_MARGIN;
  const padB = side === 0 && cor.b >= seg.b - 0.5 ? arrowPad : LABEL_MARGIN;
  const room = cor.len - padA - padB;
  let wrap;
  let shortfall;
  if (seg.o === "H") {
    wrap = wrapText(text, Math.max(1, Math.min(STYLE.labelRatio * len, room)));
    shortfall = Math.max(0, wrap.maxToken / STYLE.labelRatio - len, wrap.maxToken - room);
  } else {
    wrap = wrapText(text, Infinity);
    shortfall = Math.max(0, side === 0 ? wrap.h / STYLE.labelRatio - len : 0, wrap.h - room);
  }
  const along = cor.a + padA + room / 2;
  const off = side * (LABEL_GAP + (seg.o === "H" ? wrap.h : wrap.w) / 2);
  const center = seg.o === "H" ? { x: along, y: seg.c + off } : { x: seg.c + off, y: along };
  return { lines: wrap.lines, w: wrap.w, h: wrap.h, center, shortfall };
}

function routeLinks(model, grid) {
  const g = STYLE.linkGap;
  const p = STYLE.group.padding;
  const frames = model.groups.map(gr => gr.box);
  const frameEdges = frames.flatMap(f => segmentsOf([
    { x: f.x, y: f.y }, { x: f.x + f.w, y: f.y }, { x: f.x + f.w, y: f.y + f.h }, { x: f.x, y: f.y + f.h }, { x: f.x, y: f.y },
  ]));
  const headers = model.groups.map(gr => ({ x: gr.box.x + p - 2, y: gr.box.y, w: textWidth(gr.name) + 4, h: GROUP_HEADER + 4 }));
  const obstaclesFor = st => model.leaves.filter(n => n !== st.from && n !== st.to).map(n => n.foot)
    .concat([st.from, st.to].filter(n => n.labelBox).map(n => n.labelBox));
  const overlapX = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w;

  // 線條 → 筆畫：單向與雙箭頭為一筆；文字不同的雙向為兩筆 ( 左或上方節點 P 往 Q 的一筆在上方或左方 )
  const strokes = [];
  model.lines.forEach((ln, li) => {
    const s = model.byName.get(ln.from);
    const t = model.byName.get(ln.to);
    const o = overlapX(s.box, t.box) ? "V" : "H";
    if (ln.kind === "pair") {
      const sFirst = o === "H" ? s.cx <= t.cx : s.cy <= t.cy;
      const [P, Q] = sFirst ? [s, t] : [t, s];
      const [fwd, bwd] = sFirst ? ln.links : [ln.links[1], ln.links[0]];
      const unit = { P, Q, o, li };
      unit.strokes = [
        { li, line: ln, from: P, to: Q, label: fwd.label, both: false, o, pair: unit, slot: 0 },
        { li, line: ln, from: Q, to: P, label: bwd.label, both: false, o, pair: unit, slot: 1 },
      ];
      strokes.push(...unit.strokes);
    } else {
      strokes.push({ li, line: ln, from: s, to: t, label: ln.label, both: ln.kind === "double", o });
    }
  });
  for (const st of strokes) {
    const fwd = st.o === "H" ? st.from.cx < st.to.cx : st.from.cy < st.to.cy;
    st.fromSide = st.o === "H" ? (fwd ? "east" : "west") : (fwd ? "south" : "north");
    st.toSide = st.o === "H" ? (fwd ? "west" : "east") : (fwd ? "north" : "south");
  }

  // 1. 以中心出入點檢查：直線或任一轉彎位置都會穿過其他物件時改為繞行
  for (const st of strokes) {
    if (st.pair && st.slot === 1) { st.detour = st.pair.strokes[0].detour; continue; }
    const p0 = portPoint(st.from, st.fromSide, crossOf(st.from, st.o));
    const p1 = portPoint(st.to, st.toSide, crossOf(st.to, st.o));
    const obs = obstaclesFor(st);
    const clear = pts => !segmentsOf(pts).some(sg => obs.some(b => hitsBox(sg, b)));
    const m0 = mainOf(p0, st.o);
    const m1 = mainOf(p1, st.o);
    st.detour = Math.abs(crossPt(p0, st.o) - crossPt(p1, st.o)) < 0.5
      ? !clear([p0, p1])
      : !BENDS.some(f => clear(zPath(p0, p1, st.o, m0 + f * (m1 - m0))));
  }

  // 2. 出入點：起點一律由中心線出發 ( 同側的起點共用 )；終點同側多條線以 portGap 排開；
  //    與另一端同列 ( 同欄 ) 者維持在中心線；文字不同的雙向兩條線佔相鄰兩個位置
  const sideUnits = new Map();
  const addUnit = (n, side, unit) => {
    const k = `${n.name}\u0000${side}`;
    if (!sideUnits.has(k)) sideUnits.set(k, { n, side, units: [] });
    sideUnits.get(k).units.push(unit);
    return unit;
  };
  const tails = new Map();
  for (const st of strokes) {
    if (st.detour) continue;
    if (st.pair) {
      if (st.slot === 0) {
        const u = st.pair;
        addUnit(u.P, st.fromSide, { type: "pair", size: 2, other: u.Q, strokes: u.strokes, end: "P" });
        addUnit(u.Q, st.toSide, { type: "pair", size: 2, other: u.P, strokes: u.strokes, end: "Q" });
      }
      continue;
    }
    if (st.both) {
      addUnit(st.from, st.fromSide, { type: "head", size: 1, other: st.to, stroke: st, end: "from" });
    } else {
      const k = `${st.from.name}\u0000${st.fromSide}`;
      if (!tails.has(k)) tails.set(k, addUnit(st.from, st.fromSide, { type: "tail", size: 1, strokes: [] }));
      tails.get(k).strokes.push(st);
    }
    addUnit(st.to, st.toSide, { type: "head", size: 1, other: st.from, stroke: st, end: "to" });
  }
  // 有起點的側面先排 ( 起點固定在中心線 )；其餘側面讓同列 ( 同欄 ) 的線對齊另一端已決定的出入點，畫成直線
  const sideList = [...sideUnits.values()];
  const ordered = [...sideList.filter(e => e.units.some(u => u.type === "tail")), ...sideList.filter(e => !e.units.some(u => u.type === "tail"))];
  const otherEnd = u => {
    if (u.type === "head") return u.stroke[u.end === "to" ? "fromCross" : "toCross"];
    const [a, b] = u.strokes;
    const pair = u.end === "P" ? [a.toCross, b.fromCross] : [a.fromCross, b.toCross];
    return pair.some(v => v === undefined) ? undefined : (pair[0] + pair[1]) / 2;
  };
  for (const { n, side, units } of ordered) {
    const o = side === "east" || side === "west" ? "H" : "V";
    const own = crossOf(n, o);
    for (const u of units) {
      if (u.type === "tail") {
        u.key = round2(own);
        const m = u.strokes.reduce((s, st) => s + crossOf(st.to, o), 0) / u.strokes.length;
        u.sec = Math.sign(round2(m - own)); // 起點與同高的終點並存時，終點排在起點線條去向的另一側
        u.idx = u.strokes[0].li;
      } else {
        u.key = round2(crossOf(u.other, o));
        u.sec = 0;
        u.idx = (u.stroke || u.strokes[0]).li;
      }
    }
    units.sort((a, b) => a.key - b.key || a.sec - b.sec || a.idx - b.idx);
    let slot = 0;
    for (const u of units) { u.slot = slot; slot += u.size; }
    const tail = units.find(u => u.type === "tail");
    const aligned = units.find(u => u.type !== "tail" && Math.abs(u.key - own) < 0.5);
    let anchor = tail ? tail.slot : aligned ? aligned.slot + (aligned.size - 1) / 2 : (slot - 1) / 2;
    const far = Math.max(anchor, slot - 1 - anchor);
    const len = o === "H" ? n.box.h : n.box.w;
    const step = far > 0 ? Math.min(STYLE.portGap, (len / 2 - 1) / far) : STYLE.portGap;
    if (!tail && aligned && otherEnd(aligned) !== undefined) {
      const shifted = anchor - (otherEnd(aligned) - own) / step;
      if (Math.max(Math.abs(shifted), Math.abs(slot - 1 - shifted)) * step <= len / 2 - 1) anchor = shifted;
    }
    const at = k => round2(own + (k - anchor) * step);
    for (const u of units) {
      if (u.type === "tail") for (const st of u.strokes) st.fromCross = at(u.slot);
      else if (u.type === "head") u.stroke[u.end === "from" ? "fromCross" : "toCross"] = at(u.slot);
      else if (u.end === "P") { u.strokes[0].fromCross = at(u.slot); u.strokes[1].toCross = at(u.slot + 1); }
      else { u.strokes[0].toCross = at(u.slot); u.strokes[1].fromCross = at(u.slot + 1); }
    }
  }

  // 3. 路徑：同列 ( 同欄 ) 為直線；否則由起點走 bendRatio 的距離後轉彎，
  //    轉彎位置與已畫的線重疊、穿過物件或群組名稱時改用其他候選位置
  const placed = [];
  const sameTrunk = (a, b) => !a.both && !b.both && !a.pair && !b.pair && a.from === b.from && a.fromSide === b.fromSide;
  const pathCost = (st, pts, others) => {
    let cost = 0;
    const obs = obstaclesFor(st);
    for (const sg of segmentsOf(pts)) {
      for (const b of obs) if (hitsBox(sg, b)) cost += 1000;
      for (const h of headers) if (hitsBox(sg, h)) cost += 200;
      for (const e of frameEdges) if (collinear(sg, e, 3)) cost += 50;
      for (const other of others) {
        if (sameTrunk(st, other.st)) continue;
        for (const os of other.segs) {
          if (collinear(sg, os, 4)) cost += 100;
          else if (crosses(sg, os)) cost += 1;
        }
      }
    }
    return cost;
  };
  const fix = (st, pts) => { st.pts = pts; placed.push({ st, segs: segmentsOf(pts) }); };

  const zUnits = [];
  const shortfalls = [];
  const ancestorsOf = n => {
    const out = [];
    for (let a = n.parent; a; a = a.parent) out.push(a);
    return out;
  };
  const edgeOf = (b, dir) => ({ north: b.y, south: b.y + b.h, west: b.x, east: b.x + b.w })[dir];
  for (const st of strokes) {
    if (st.detour) {
      if (st.pair && st.slot === 1) continue;
      const list = st.pair ? st.pair.strokes : [st];
      const fromUp = ancestorsOf(st.from);
      const toUp = ancestorsOf(st.to);
      const ancestors = new Set([...fromUp, ...toUp]);
      const blockers = [...model.leaves.map(n => n.foot), st.from.foot, st.to.foot, ...headers,
        ...model.groups.filter(gr => !ancestors.has(gr) && gr !== st.from && gr !== st.to).map(gr => gr.box)];
      // 兩端共同所屬的最內層群組；繞行路線留在其中，途經只屬於一端的群組邊框時保持距離，文字不壓在邊框上
      const common = fromUp.find(a => toUp.includes(a)) || null;
      const upTo = up => (common ? up.slice(0, up.indexOf(common)) : up);
      const leave = [...upTo(fromUp), ...upTo(toUp)];
      // 水平連結由上方或下方、垂直連結由右側或左側繞過途經的物件，取穿過物件與線條較少的一側；
      // 兩條線時外側一條離物件較遠，兩端各往外移，互不交叉
      const H = st.o === "H";
      const lo = Math.min(crossOf(st.from, H ? "V" : "H"), crossOf(st.to, H ? "V" : "H"));
      const hi = Math.max(crossOf(st.from, H ? "V" : "H"), crossOf(st.to, H ? "V" : "H"));
      const inRange = b => (H ? b.x < hi && b.x + b.w > lo : b.y < hi && b.y + b.h > lo);
      const half = Math.max(0, ...list.filter(k => k.label).map(k => {
        const w = wrapText(k.label, H ? Math.max(1, STYLE.labelRatio * (hi - lo)) : Infinity);
        return (H ? w.h : w.w) / 2 + LABEL_MARGIN;
      }));
      const clr = Math.max(half, STYLE.portGap) + (list.length === 2 ? STYLE.portGap / 2 : 0);
      let best = null;
      for (const dir of H ? ["north", "south"] : ["east", "west"]) {
        const sign = dir === "north" || dir === "west" ? -1 : 1;
        const near = blockers.filter(inRange).map(b => edgeOf(b, dir));
        const extreme = sign < 0 ? Math.min(...near) : Math.max(...near);
        let level = extreme + sign * (g + DETOUR_RISE);
        for (const f of leave) {
          const e = edgeOf(f.box, dir);
          if (inRange(f.box) && sign * (level - e) < clr) level = e + sign * clr;
        }
        const others = [...placed];
        let cost = sign < 0 ? 0 : 0.5;
        const paths = list.map((k, i) => {
          const d = list.length === 2 ? (i === 0 ? -2.5 : 2.5) : 0;
          const first = H ? (k.from.cx < k.to.cx ? k.from : k.to) : (k.from.cy < k.to.cy ? k.from : k.to);
          const fc = crossOf(k.from, H ? "V" : "H") + (k.from === first ? d : -d);
          const tc = crossOf(k.to, H ? "V" : "H") + (k.to === first ? d : -d);
          const p0 = portPoint(k.from, dir, fc);
          const p1 = portPoint(k.to, dir, tc);
          const lv = level - sign * d;
          const pts = H ? [p0, { x: fc, y: lv }, { x: tc, y: lv }, p1] : [p0, { x: lv, y: fc }, { x: lv, y: tc }, p1];
          cost += pathCost(k, pts, others);
          others.push({ st: k, segs: segmentsOf(pts) });
          return { k, dir, fc, tc, pts };
        });
        if (!best || cost < best.cost) best = { cost, paths, dir, sign, level, extreme };
      }
      for (const { k, dir, fc, tc, pts } of best.paths) {
        Object.assign(k, { fromSide: dir, toSide: dir, fromCross: fc, toCross: tc });
        fix(k, pts);
      }
      // 途經的物件都在共同群組內時，繞行路線應留在群組內；邊框離路線不足 clr 時，群組往該側預留空間
      if (common) {
        const e = edgeOf(common.box, best.dir);
        const lack = best.sign * (best.level - e) + clr;
        if (best.sign * (e - best.extreme) > 0 && lack > 0.5) shortfalls.push({ axis: "reserve", group: common, side: best.dir, amount: lack });
      }
      continue;
    }
    st.p0 = portPoint(st.from, st.fromSide, st.fromCross);
    st.p1 = portPoint(st.to, st.toSide, st.toCross);
  }
  for (const st of strokes) {
    if (st.detour) continue;
    if (Math.abs(crossPt(st.p0, st.o) - crossPt(st.p1, st.o)) < 0.01 && (!st.pair || st.pair.strokes.every(k =>
      Math.abs(crossPt(k.p0, k.o) - crossPt(k.p1, k.o)) < 0.01))) {
      fix(st, [st.p0, st.p1]);
    } else if (!st.pair || st.slot === 0) {
      zUnits.push(st.pair ? st.pair.strokes : [st]);
    }
  }
  for (const list of zUnits) {
    const o = list[0].o;
    // 雙向兩條線共用轉彎位置 ( 由 P 起算 )，兩條直行段相距 portGap 且不交叉
    const base = list[0];
    const mP = mainOf(base.p0, o);
    const mQ = mainOf(base.p1, o);
    let sc = Math.sign(crossOf(base.to, o) - crossOf(base.from, o));
    if (!sc) sc = Math.sign(crossPt(base.p1, o) - crossPt(base.p0, o)) || 1;
    const sm = Math.sign(mQ - mP) || 1;
    let best = null;
    for (const f of BENDS) {
      const m = mP + f * (mQ - mP);
      const others = [...placed];
      let cost = 3 * Math.abs(f - STYLE.bendRatio);
      const paths = list.map((k, i) => {
        const shift = list.length === 2 ? (i === 0 ? 1 : -1) * (STYLE.portGap / 2) * sc * sm : 0;
        const pts = Math.abs(crossPt(k.p0, o) - crossPt(k.p1, o)) < 0.01 ? [k.p0, k.p1] : zPath(k.p0, k.p1, o, m + shift);
        cost += pathCost(k, pts, others);
        others.push({ st: k, segs: segmentsOf(pts) });
        return pts;
      });
      if (!best || cost < best.cost - 1e-9) best = { cost, paths };
    }
    list.forEach((k, i) => fix(k, best.paths[i]));
  }

  // 4. 連結文字
  const labels = [];
  const gapOf = st => {
    if (st.o === "H") {
      const L = st.from.cx < st.to.cx ? st.from : st.to;
      return { axis: "col", index: L.kind === "group" ? L.c1 : L.gc };
    }
    const U = st.from.cy < st.to.cy ? st.from : st.to;
    return { axis: "row", index: U.kind === "group" ? U.r1 : U.gr };
  };
  // 候選位置依序為規格位置與替代位置，取與其他線條、文字、物件衝突最少者；同分時取前面的候選
  const blockers = [...model.leaves.map(n => n.foot), ...headers];
  const overlapBox = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  // 文字方框碰到的其他線條、文字、物件 ( 含群組名稱 ) 與群組邊框；共用主幹的線段視為同一條線
  const labelHits = (st, box) => {
    const hit = { lines: 0, labels: 0, objects: 0, edges: 0 };
    const grow = { x: box.x - 1, y: box.y - 1, w: box.w + 2, h: box.h + 2 };
    const own = segmentsOf(st.pts);
    for (const other of placed) {
      if (other.st === st) continue;
      for (const sg of other.segs) {
        if (sameTrunk(st, other.st) && own.some(s => collinear(s, sg, 0.5))) continue;
        if (hitsBox(sg, grow)) hit.lines++;
      }
    }
    for (const lb of labels) if (overlapBox(grow, lb)) hit.labels++;
    for (const b of blockers) if (overlapBox(box, b)) hit.objects++;
    for (const e of frameEdges) if (hitsBox(e, box)) hit.edges++;
    return hit;
  };
  const labelCost = hit => 10 * hit.lines + 100 * hit.labels + 1000 * hit.objects + 20 * hit.edges;
  for (const st of strokes) {
    if (!st.label) continue;
    const segs = segmentsOf(st.pts);
    const p0 = st.pts[0];
    const p1 = st.pts[st.pts.length - 1];
    const o = st.o;
    const mains = segs.filter(sg => sg.o === o).sort((a, b) => b.b - b.a - (a.b - a.a));
    const crossSeg = segs.find(sg => sg.o !== o);
    const cands = [];
    let scale = 1;
    if (st.detour) {
      cands.push({ seg: segs[Math.floor(segs.length / 2)], side: 0 });
    } else if (st.pair) {
      // 文字不同的雙向兩條線：文字分別在上方 ( 左方 ) 線的外側與下方 ( 右方 ) 線的外側；轉彎時取較長的主方向線段
      const side = st.slot === 0 ? -1 : 1;
      cands.push({ seg: mains[0], side });
      if (segs.length > 1) {
        scale = (mains[0].b - mains[0].a) / Math.abs(mainOf(p1, o) - mainOf(p0, o));
        // 替代位置：另一段主方向線段外側，或轉彎線段外側 ( 遠離另一條線的一側 )
        if (mains[1]) cands.push({ seg: mains[1], side });
        const partner = segmentsOf(st.pair.strokes[1 - st.slot].pts).find(sg => sg.o !== o);
        if (crossSeg && partner) cands.push({ seg: crossSeg, side: crossSeg.c >= partner.c ? 1 : -1 });
      }
    } else {
      if (segs.length > 1) {
        // 轉彎的單線：規格位置為兩端之間空白的中間、轉彎線段的中點
        cands.push({ seg: { o, a: Math.min(mainOf(p0, o), mainOf(p1, o)), b: Math.max(mainOf(p0, o), mainOf(p1, o)), c: (crossPt(p0, o) + crossPt(p1, o)) / 2 }, side: 0 });
      }
      // 垂直直線的列距短，文字放在線的右側或左側，不壓在線上遮住箭頭
      if (segs.length === 1 && o === "V") cands.push({ seg: mains[0], side: 1 }, { seg: mains[0], side: -1 }, { seg: mains[0], side: 0 });
      else cands.push({ seg: mains[0], side: 0 }, { seg: mains[0], side: -1 }, { seg: mains[0], side: 1 });
      if (crossSeg && crossSeg.b - crossSeg.a > 1) cands.push({ seg: crossSeg, side: -1 }, { seg: crossSeg, side: 1 });
    }
    let best = null;
    let first = null;
    cands.forEach((c, i) => {
      const lab = placeLabel(st.label, c.seg, c.side, frames);
      const box = { x: lab.center.x - lab.w / 2, y: lab.center.y - lab.h / 2, w: lab.w, h: lab.h };
      const hit = labelHits(st, box);
      const cost = labelCost(hit) + i * 0.5;
      if (i === 0) first = lab;
      if (!best || cost < best.cost) best = { lab, box, cost, hit };
    });
    if (first.shortfall > 0.5 && !st.detour) shortfalls.push({ ...gapOf(st), amount: first.shortfall / scale });
    // 所有候選位置都有衝突時記錄下來，由 main 輸出提醒
    st.labelConflict = labelCost(best.hit) > 0 ? best.hit : null;
    const lab = best.lab;
    const mid = pathMidpoint(st.pts);
    const depth = frames.filter(f => lab.center.x > f.x && lab.center.x < f.x + f.w && lab.center.y > f.y && lab.center.y < f.y + f.h).length;
    let shade = parseInt(STYLE.bg.color.slice(1, 3), 16);
    for (let i = 0; i < depth; i++) shade += ((255 - shade) * STYLE.group.opacity) / 100;
    const hex = Math.round(shade).toString(16).padStart(2, "0").toUpperCase();
    st.labelInfo = { ...lab, offset: { x: lab.center.x - mid.x, y: lab.center.y - mid.y }, background: `#${hex}${hex}${hex}` };
    labels.push(best.box);
  }
  return { strokes, labels, shortfalls };
}

// ---------------------------------------------------------------------------
// 輸出 draw.io XML
// ---------------------------------------------------------------------------

const xmlEscape = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const htmlLabel = s => (s ? xmlEscape(xmlEscape(s).replace(/\n/g, "<br>")) : "");
const num = v => String(round2(v));

function render(model, grid, routed, opts) {
  const p = STYLE.bg.padding;
  const g = STYLE.linkGap;
  const fs12 = STYLE.fontSize;
  const content = unionBox(...model.leaves.map(n => n.foot), ...model.groups.map(gr => gr.box), ...routed.labels,
    ...routed.strokes.filter(st => st.detour).flatMap(st => st.pts.map(pt => ({ x: pt.x, y: pt.y, w: 0, h: 0 }))));
  const dx = p - content.x;
  const dy = p - content.y;
  const size = { w: content.w + 2 * p, h: content.h + 2 * p };
  const cells = [
    `<mxCell id="background" value="" style="rounded=0;fillColor=${STYLE.bg.color};strokeColor=none;html=1;" vertex="1" parent="1">\n` +
    `  <mxGeometry x="0" y="0" width="${num(size.w)}" height="${num(size.h)}" as="geometry" />\n</mxCell>`,
  ];
  const ids = new Map();
  const counter = { icon: 0, box: 0, group: 0 };
  const geometry = (b, parent) => {
    const ox = parent ? parent.box.x : -dx;
    const oy = parent ? parent.box.y : -dy;
    return `  <mxGeometry x="${num(b.x - ox)}" y="${num(b.y - oy)}" width="${num(b.w)}" height="${num(b.h)}" as="geometry" />`;
  };
  const emit = parent => {
    for (const n of grid.childrenOf(parent)) {
      const id = `${n.kind}-${++counter[n.kind]}`;
      ids.set(n, id);
      const parentId = parent ? ids.get(parent) : "1";
      if (n.kind === "icon") {
        const data = `data:${n.image.mime},${n.image.buf.toString("base64")}`;
        cells.push(
          `<mxCell id="${id}" value="${htmlLabel(n.label)}" style="shape=image;html=1;aspect=fixed;imageAspect=0;perimeterSpacing=${g};verticalLabelPosition=bottom;verticalAlign=top;labelBackgroundColor=none;fontSize=${fs12};fontColor=${STYLE.textColor};image=${data};" vertex="1" parent="${parentId}">\n` +
          `${geometry(n.box, parent)}\n</mxCell>`,
        );
      } else if (n.kind === "box") {
        const b = STYLE.box;
        cells.push(
          `<mxCell id="${id}" value="${htmlLabel(n.text)}" style="rounded=1;absoluteArcSize=1;arcSize=${2 * b.radius};whiteSpace=wrap;html=1;fillColor=${b.fill};strokeColor=${b.stroke};fontColor=${b.text};fontSize=${fs12};align=center;verticalAlign=middle;perimeterSpacing=${g};" vertex="1" parent="${parentId}">\n` +
          `${geometry(n.box, parent)}\n</mxCell>`,
        );
      } else {
        const s = STYLE.group;
        cells.push(
          `<mxCell id="${id}" value="${htmlLabel(n.name)}" style="rounded=1;absoluteArcSize=1;arcSize=${2 * s.radius};fillColor=${s.fill};fillOpacity=${s.opacity};strokeColor=${s.stroke};fontColor=${s.text};fontSize=${fs12};html=1;whiteSpace=nowrap;align=left;verticalAlign=top;spacingLeft=${s.padding - 2};spacingTop=2;perimeterSpacing=${g};container=1;collapsible=0;recursiveResize=0;" vertex="1" parent="${parentId}">\n` +
          `${geometry(n.box, parent)}\n</mxCell>`,
        );
        emit(n);
      }
    }
  };
  emit(null);

  routed.strokes.forEach((st, i) => {
    const arrows = st.both ? `startArrow=classic;startFill=1;startSize=${STYLE.arrowSize};` : "startArrow=none;";
    const info = st.labelInfo;
    const style = `edgeStyle=orthogonalEdgeStyle;rounded=1;arcSize=${2 * STYLE.lineRadius};html=1;endArrow=classic;endFill=1;endSize=${STYLE.arrowSize};${arrows}` +
      `strokeColor=${STYLE.lineColor};fontColor=${STYLE.textColor};fontSize=${fs12};labelBackgroundColor=${info ? info.background : "none"};` +
      portStyle("exit", st.from, st.fromSide, st.fromCross) + portStyle("entry", st.to, st.toSide, st.toCross) +
      `sourcePortConstraint=${st.fromSide};targetPortConstraint=${st.toSide};`;
    const inner = [];
    const way = st.pts.slice(1, -1);
    if (way.length) {
      inner.push('    <Array as="points">');
      for (const pt of way) inner.push(`      <mxPoint x="${num(pt.x + dx)}" y="${num(pt.y + dy)}" />`);
      inner.push("    </Array>");
    }
    if (info) inner.push(`    <mxPoint x="${num(info.offset.x)}" y="${num(info.offset.y)}" as="offset" />`);
    const geom = inner.length ? `  <mxGeometry relative="1" as="geometry">\n${inner.join("\n")}\n  </mxGeometry>` : '  <mxGeometry relative="1" as="geometry" />';
    const value = info ? htmlLabel(info.lines.join("\n")) : "";
    cells.push(
      `<mxCell id="link-${i + 1}" value="${value}" style="${style}" edge="1" parent="1" source="${ids.get(st.from)}" target="${ids.get(st.to)}">\n${geom}\n</mxCell>`,
    );
  });

  const indent = s => s.split("\n").map(x => `        ${x}`).join("\n");
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<mxfile host="workkit-create-drawio-diagram" type="device">',
    `  <diagram id="architecture" name="${xmlEscape(opts.title)}">`,
    '    <mxGraphModel grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="0" pageScale="1" math="0" shadow="0">',
    "      <root>",
    '        <mxCell id="0" />',
    '        <mxCell id="1" parent="0" />',
    ...cells.map(indent),
    "      </root>",
    "    </mxGraphModel>",
    "  </diagram>",
    "</mxfile>",
    "",
  ].join("\n");
  return { xml, size };
}

// ---------------------------------------------------------------------------

function main(argv) {
  let args;
  try {
    args = parseArgs(argv);
  } catch (err) {
    console.error(`✖ ${err.message}`);
    return 1;
  }
  const { opts, input, output } = args;
  if (!fs.existsSync(input)) { console.error(`✖ 描述檔不存在：${input}`); return 1; }
  const desc = parseDescription(fs.readFileSync(input, "utf8").replace(/^﻿/, ""));
  const model = buildModel(desc, opts);
  const fail = errors => {
    console.error("✖ 描述有誤：");
    for (const e of errors) console.error(`  - ${e}`);
    return 1;
  };
  if (model.errors.length) return fail(model.errors);
  model.lines = buildLines(model.links);
  const grid = planGrid(model);
  if (grid.errors.length) return fail(grid.errors);

  // 連結文字的單字過長或垂直線段放不下文字時加大間距，繞行路線離群組邊框太近時群組預留空間，重算到穩定為止
  const labelExtra = { col: new Array(grid.cols).fill(0), row: new Array(grid.rows).fill(0), reserve: new Map() };
  let routed;
  for (let iter = 0; iter < 8; iter++) {
    computeGeometry(model, grid, labelExtra);
    routed = routeLinks(model, grid);
    const need = new Map();
    for (const s of routed.shortfalls) {
      const k = s.axis === "reserve" ? `reserve:${model.groups.indexOf(s.group)}:${s.side}` : `${s.axis}:${s.index}`;
      need.set(k, Math.max(need.get(k) || 0, s.amount));
    }
    if (!need.size) break;
    for (const [k, v] of need) {
      const [axis, index, side] = k.split(":");
      const amount = Math.ceil(v * 2) / 2;
      if (axis === "reserve") {
        const gr = model.groups[Number(index)];
        labelExtra.reserve.set(gr, { ...(labelExtra.reserve.get(gr) || NO_RESERVE), [side]: (labelExtra.reserve.get(gr) || NO_RESERVE)[side] + amount });
      } else {
        labelExtra[axis][Number(index)] += amount;
      }
    }
  }
  const { xml, size } = render(model, grid, routed, opts);
  fs.mkdirSync(path.dirname(path.resolve(output)), { recursive: true });
  fs.writeFileSync(output, xml);

  const icons = model.leaves.filter(n => n.kind === "icon");
  const boxes = model.leaves.filter(n => n.kind === "box");
  console.log(`輸出 : ${output}`);
  console.log(`圖示 ${icons.length}、文字框 ${boxes.length}、群組 ${model.groups.length}、連結 ${model.links.length} ( 線條 ${routed.strokes.length} )`);
  for (const n of model.leaves) {
    if (n.kind === "icon") {
      const orig = `${round2(n.image.w)}×${round2(n.image.h)}`;
      const now = `${n.iw}×${n.ih}`;
      console.log(`  ${n.name} : ${n.file} ${orig}${orig === now ? "" : ` → ${now}`}${n.label ? ` | ${n.label}` : ""} ( 第 ${n.gc + 1} 欄第 ${n.gr + 1} 列 )`);
    } else {
      console.log(`  ${n.name} : [${n.text}] ( 第 ${n.gc + 1} 欄第 ${n.gr + 1} 列 )`);
    }
  }
  console.log(`樣式 : 圖示 ${STYLE.iconSize}pt、物件間距水平 ${STYLE.colGap}pt 垂直 ${STYLE.rowGap}pt、連結線距離 ${STYLE.linkGap}pt、群組內距 ${STYLE.group.padding}pt、底圖外擴 ${STYLE.bg.padding}pt`);
  console.log(`版面 : ${grid.cols} 欄 × ${grid.rows} 列`);
  console.log(`尺寸 : ${Math.round(size.w)}×${Math.round(size.h)}pt`);
  for (const name of desc.ignored) {
    console.log(SECTIONS[name.replace(/\s/g, "")] === "format"
      ? `提醒 : 樣式由技能固定，已忽略章節 ## ${name}`
      : `提醒 : 不解讀的章節，已忽略 ## ${name}`);
  }
  const seen = new Set();
  for (const st of routed.strokes) {
    if (!st.detour || seen.has(st.li)) continue;
    seen.add(st.li);
    const ln = st.line;
    console.log(`提醒 : 連結 ${ln.from} → ${ln.to} 會穿過其他物件，已改由${{ north: "上方", south: "下方", east: "右側", west: "左側" }[st.fromSide]}繞行，可用 (欄,列) 調整位置`);
  }
  for (const st of routed.strokes) {
    const hit = st.labelConflict;
    if (!hit) continue;
    const what = [hit.lines && "其他連結線", hit.labels && "其他連結文字", hit.objects && "物件或群組名稱", hit.edges && "群組邊框"].filter(Boolean).join("、");
    console.log(`提醒 : 連結 ${st.from.name} → ${st.to.name} 的文字「${st.label}」壓在${what}上，可用 (欄,列) 調整位置或縮短文字`);
  }
  return 0;
}

process.exitCode = main(process.argv.slice(2));
