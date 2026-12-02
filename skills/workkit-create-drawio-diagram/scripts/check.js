#!/usr/bin/env node
// draw.io 檔案結構檢查
//
// 用法：
//   node check.js <檔案> [--max-image-kb <KB>]     檢查單一檔案
//   node check.js --compare <檔案A> <檔案B>         比對兩個檔案的圖形內容
//
// 輸入可為 .drawio ( 壓縮或未壓縮 )、draw.io 匯出的 .xml，或只有 <mxGraphModel> 的檔案。
// 檢查前一律正規化為未壓縮的 XML 樹，不依賴空白、縮排或屬性順序。
// 結束代碼：有錯誤 ( 檢查 ) 或有差異 ( 比對 ) 時為 1，否則為 0。
"use strict";

const fs = require("fs");
const zlib = require("zlib");

// ---------------------------------------------------------------------------
// XML 解析 ( 涵蓋 draw.io 檔案用到的語法：元素、屬性、文字、註解、宣告、CDATA )
// ---------------------------------------------------------------------------

function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|lt|gt|amp|quot|apos);/g, (m, e) => {
    if (e[0] === "#") return String.fromCodePoint(e[1] === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" }[e];
  });
}

function parseXml(text) {
  const doc = { name: "#document", attrs: {}, children: [], text: "" };
  const stack = [doc];
  const re = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>|<!\[CDATA\[([\s\S]*?)\]\]>|<(\/?)([A-Za-z_][\w:.-]*)((?:\s+[A-Za-z_][\w:.-]*\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
  let m;
  let pos = 0;
  while ((m = re.exec(text))) {
    if (m.index !== pos) throw new Error(`XML 無法解析：位置 ${pos} 附近 "${text.slice(pos, pos + 30)}"`);
    pos = re.lastIndex;
    const top = stack[stack.length - 1];
    if (m[1] !== undefined) { top.text += m[1]; continue; }
    if (m[3] !== undefined) {
      if (m[2] === "/") {
        if (top.name !== m[3]) throw new Error(`XML 結構錯誤：預期 </${top.name}>，實際為 </${m[3]}>`);
        stack.pop();
        continue;
      }
      const attrs = {};
      for (const a of m[4].matchAll(/([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
        attrs[a[1]] = decodeEntities(a[2] !== undefined ? a[2] : a[3]);
      }
      const node = { name: m[3], attrs, children: [], text: "" };
      top.children.push(node);
      if (m[5] !== "/") stack.push(node);
      continue;
    }
    if (m[6] !== undefined) top.text += decodeEntities(m[6]);
  }
  if (pos !== text.length) throw new Error(`XML 無法解析：位置 ${pos} 附近 "${text.slice(pos, pos + 30)}"`);
  if (stack.length !== 1) throw new Error(`XML 結構錯誤：<${stack[stack.length - 1].name}> 未關閉`);
  return doc;
}

const child = (node, name) => node.children.find(c => c.name === name);
const childrenOf = (node, name) => node.children.filter(c => c.name === name);

// ---------------------------------------------------------------------------
// 正規化：檔案 → 分頁清單 ( 每頁為未壓縮的 mxGraphModel )
// ---------------------------------------------------------------------------

function inflateDiagram(raw) {
  const inflated = zlib.inflateRawSync(Buffer.from(raw, "base64")).toString("utf8");
  try { return decodeURIComponent(inflated); } catch { return inflated; }
}

function loadFile(file) {
  const doc = parseXml(fs.readFileSync(file, "utf8").replace(/^﻿/, ""));
  const top = doc.children[0];
  if (!top) throw new Error("檔案沒有任何 XML 元素");
  if (top.name === "mxGraphModel") {
    return { file, mxfileAttrs: {}, pages: [{ id: "(none)", name: "(單頁)", compressed: false, model: top }] };
  }
  if (top.name !== "mxfile") throw new Error(`最外層元素為 <${top.name}>，預期 <mxfile> 或 <mxGraphModel>`);
  const pages = childrenOf(top, "diagram").map((d, i) => {
    let model = child(d, "mxGraphModel");
    let compressed = false;
    if (!model) {
      const raw = d.text.trim();
      if (!raw) throw new Error(`第 ${i + 1} 頁沒有內容`);
      const inner = parseXml(inflateDiagram(raw));
      model = child(inner, "mxGraphModel");
      if (!model) throw new Error(`第 ${i + 1} 頁解壓後找不到 <mxGraphModel>`);
      compressed = true;
    }
    return { id: d.attrs.id || "(none)", name: d.attrs.name || `Page-${i + 1}`, compressed, model };
  });
  if (pages.length === 0) throw new Error("<mxfile> 內沒有 <diagram> 分頁");
  return { file, mxfileAttrs: top.attrs, pages };
}

function parseStyle(style) {
  const map = {};
  for (const part of (style || "").split(";")) {
    if (!part) continue;
    const i = part.indexOf("=");
    if (i < 0) map[part] = true; else map[part.slice(0, i)] = part.slice(i + 1);
  }
  return map;
}

function collectCells(model) {
  const root = child(model, "root");
  if (!root) throw new Error("<mxGraphModel> 內沒有 <root>");
  const cells = [];
  root.children.forEach((el, order) => {
    let cellEl = el;
    let wrapper = null;
    if (el.name === "UserObject" || el.name === "object") {
      wrapper = el;
      cellEl = child(el, "mxCell") || { attrs: {}, children: [] };
    } else if (el.name !== "mxCell") {
      return;
    }
    const a = cellEl.attrs;
    const geoEl = child(cellEl, "mxGeometry");
    const geo = geoEl ? geoEl.attrs : null;
    const pointAs = as => geoEl && geoEl.children.find(c => c.name === "mxPoint" && c.attrs.as === as);
    const arr = geoEl && geoEl.children.find(c => c.name === "Array" && c.attrs.as === "points");
    const pt = p => (p ? { x: Number(p.attrs.x || 0), y: Number(p.attrs.y || 0) } : null);
    cells.push({
      order,
      id: wrapper ? wrapper.attrs.id : a.id,
      wrapperAttrs: wrapper ? Object.fromEntries(Object.entries(wrapper.attrs).filter(([k]) => k !== "id")) : null,
      attrs: a,
      parent: a.parent,
      vertex: a.vertex === "1",
      edge: a.edge === "1",
      source: a.source,
      target: a.target,
      style: a.style || "",
      styleMap: parseStyle(a.style),
      geo,
      rect: geo && geo.relative !== "1" && geo.width !== undefined
        ? { x: Number(geo.x || 0), y: Number(geo.y || 0), w: Number(geo.width), h: Number(geo.height || 0) }
        : null,
      sourcePoint: pt(pointAs("sourcePoint")),
      targetPoint: pt(pointAs("targetPoint")),
      offset: pt(pointAs("offset")),
      points: arr ? arr.children.filter(c => c.name === "mxPoint").map(pt) : [],
    });
  });
  return cells;
}

// ---------------------------------------------------------------------------
// 檢查項目
// ---------------------------------------------------------------------------

const LEVEL = { error: "✖ 錯誤", warn: "⚠ 警告", info: "ℹ 資訊" };

function encloses(a, b) {
  return a.x <= b.x && a.y <= b.y && a.x + a.w >= b.x + b.w && a.y + a.h >= b.y + b.h && a.w * a.h > b.w * b.h;
}

function coversContent(cell) {
  // 未指定 fillColor 的方框預設為白底，同樣會蓋住後方內容
  const fill = cell.styleMap.fillColor;
  return fill !== "none" && cell.styleMap.shape !== "image" && !("image" in cell.styleMap) && !cell.styleMap.text;
}

function checkPage(page, opts) {
  const findings = [];
  const add = (level, code, msg) => findings.push({ level, code, msg });
  const cells = collectCells(page.model);
  const byId = new Map();

  if (page.compressed) add("info", "C0", "分頁內容為壓縮格式，已解壓後檢查；需逐行 diff 時請存為未壓縮 XML");

  // C2 id 唯一
  const dup = new Set();
  for (const c of cells) {
    if (!c.id) { add("error", "C2", `第 ${c.order + 1} 個元素缺少 id`); continue; }
    if (byId.has(c.id)) dup.add(c.id); else byId.set(c.id, c);
  }
  for (const id of dup) add("error", "C2", `id 重複：${id}`);

  // C1 根節點與圖層 ( 不假設 id 為 0、1 )
  const roots = cells.filter(c => c.id && c.parent === undefined);
  if (roots.length !== 1) {
    add("error", "C1", `沒有 parent 的根節點應為 1 個，實際為 ${roots.length} 個：${roots.map(r => r.id).join(", ")}`);
  }
  const root = roots[0];
  const layers = root ? cells.filter(c => c.parent === root.id) : [];
  if (root && layers.length === 0) add("error", "C1", `根節點 ${root.id} 底下沒有圖層`);
  if (root && (root.id !== "0" || layers.some(l => l.id !== "1"))) {
    add("info", "C1", `根節點 id 為 ${root.id}、圖層 id 為 ${layers.map(l => l.id).join(", ")}，非 0、1，屬 draw.io 存檔的正常結果`);
  }
  const structural = new Set([root && root.id, ...layers.map(l => l.id)]);

  // C3 參照存在
  for (const c of cells) {
    for (const k of ["parent", "source", "target"]) {
      if (c[k] !== undefined && !byId.has(c[k])) add("error", "C3", `${c.id} 的 ${k}="${c[k]}" 不存在`);
    }
  }

  // C4 vertex / edge 類型
  const shapes = cells.filter(c => !structural.has(c.id));
  for (const c of shapes) {
    if (c.vertex && c.edge) add("error", "C4", `${c.id} 同時為 vertex 與 edge`);
    else if (!c.vertex && !c.edge) add("warn", "C4", `${c.id} 既非 vertex 也非 edge`);
  }

  // C5 箭頭端點
  const edges = shapes.filter(c => c.edge && !c.vertex); // 同時為 vertex 的已於 C4 報錯
  let leftover = 0;
  for (const e of edges) {
    if (!e.source && !e.sourcePoint) add("error", "C5", `箭頭 ${e.id} 沒有 source，也沒有 sourcePoint，起點無法定位`);
    if (!e.target && !e.targetPoint) add("error", "C5", `箭頭 ${e.id} 沒有 target，也沒有 targetPoint，終點無法定位`);
    if ((e.source && e.sourcePoint) || (e.target && e.targetPoint)) leftover++;
  }
  if (leftover) add("info", "C5", `${leftover} 條箭頭已連接節點但殘留 sourcePoint / targetPoint；draw.io 不使用這些座標，檢查與比對時忽略`);

  // C6 繪製順序：分區必須排在它包住的節點之前；箭頭不可排在包住其端點的分區之前
  const vertices = shapes.filter(c => c.vertex && c.rect);
  const zones = vertices.filter(z => coversContent(z) && vertices.some(v => v !== z && v.parent === z.parent && encloses(z.rect, v.rect)));
  for (const z of zones) {
    for (const v of vertices) {
      if (v !== z && v.parent === z.parent && encloses(z.rect, v.rect) && z.order > v.order) {
        add("error", "C6", `分區 ${z.id} 排在它包住的 ${v.id} 之後，會蓋住 ${v.id}`);
      }
    }
    for (const e of edges) {
      const ends = [e.source, e.target].map(id => byId.get(id)).filter(v => v && v.rect && v.parent === z.parent);
      if (e.parent === z.parent && ends.some(v => encloses(z.rect, v.rect)) && e.order < z.order) {
        add("warn", "C6", `箭頭 ${e.id} 排在分區 ${z.id} 之前，可能被分區蓋住`);
      }
    }
  }
  if (zones.length) {
    add("info", "C6", `${zones.length} 個視覺分區只以座標包住其他節點，未設為容器 ( 子節點 parent 未指向分區 )；搬動分區時內容不會跟著移動：${zones.map(z => z.id).join(", ")}`);
  }

  // C7 內嵌圖片
  let imageBytes = 0;
  let images = 0;
  for (const c of shapes) {
    if (/image=data:image\/[\w.+-]+;base64,/.test(c.style)) {
      add("error", "C7", `${c.id} 的 data URI 含 ";base64,"，會被樣式分隔符號 ";" 切斷；draw.io 格式為 image=data:image/png,<base64>`);
    }
    const img = c.styleMap.image;
    if (typeof img === "string" && img.startsWith("data:")) { images++; imageBytes += img.length; }
  }
  if (images) {
    const kb = imageBytes / 1024;
    const msg = `${images} 個內嵌圖片，合計 ${kb.toFixed(1)} KB`;
    if (kb > opts.maxImageKb) add("warn", "C7", `${msg}，超過 ${opts.maxImageKb} KB；建議改用 draw.io 內建圖庫 ( mxgraph.* 圖形或 img/lib/... )`);
    else add("info", "C7", msg);
  }

  return { cells, findings, stats: { vertices: shapes.filter(c => c.vertex).length, edges: edges.length } };
}

function runCheck(file, opts) {
  const doc = loadFile(file);
  console.log(`檔案 : ${file}`);
  console.log(`分頁 : ${doc.pages.length}`);
  let errors = 0;
  let warns = 0;
  doc.pages.forEach((page, i) => {
    const { findings, stats } = checkPage(page, opts);
    console.log(`\n[分頁 ${i + 1}] ${page.name} ( id=${page.id} )：節點 ${stats.vertices}、箭頭 ${stats.edges}`);
    const order = { error: 0, warn: 1, info: 2 };
    findings.sort((a, b) => order[a.level] - order[b.level] || a.code.localeCompare(b.code));
    if (!findings.some(f => f.level !== "info")) console.log("  ✔ C1–C7 無錯誤、無警告");
    for (const f of findings) console.log(`  ${LEVEL[f.level]} ${f.code} ${f.msg}`);
    errors += findings.filter(f => f.level === "error").length;
    warns += findings.filter(f => f.level === "warn").length;
  });
  console.log(`\n結果 : 錯誤 ${errors}、警告 ${warns}`);
  return errors ? 1 : 0;
}

// ---------------------------------------------------------------------------
// 比對：只比圖形內容，忽略存檔資訊與排版
// ---------------------------------------------------------------------------

const IGNORED_MODEL_ATTRS = new Set(["dx", "dy"]); // 編輯器捲動位置
// <mxfile> 的屬性 ( modified、etag、agent、host、version、type ) 皆為存檔資訊，不比對

function comparable(c) {
  const geo = c.geo ? { ...c.geo } : null;
  return {
    attrs: Object.fromEntries(Object.entries(c.attrs).filter(([k]) => k !== "style" && k !== "id")),
    wrapper: c.wrapperAttrs,
    style: c.styleMap,
    geo,
    sourcePoint: c.source ? null : c.sourcePoint, // 已連接節點時 draw.io 不使用
    targetPoint: c.target ? null : c.targetPoint,
    offset: c.offset,
    points: c.points,
  };
}

function diffObjects(a, b, pathPrefix, out) {
  if (JSON.stringify(a) === JSON.stringify(b)) return;
  const isObj = v => v && typeof v === "object" && !Array.isArray(v);
  if (isObj(a) && isObj(b)) {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) diffObjects(a[k], b[k], `${pathPrefix}.${k}`, out);
    return;
  }
  const show = v => {
    const s = v === undefined ? "(無)" : JSON.stringify(v);
    return s.length > 80 ? `${s.slice(0, 60)}…(${s.length} 字元)` : s;
  };
  out.push(`${pathPrefix}: ${show(a)} → ${show(b)}`);
}

function runCompare(fileA, fileB) {
  const A = loadFile(fileA);
  const B = loadFile(fileB);
  const diffs = [];
  if (A.pages.length !== B.pages.length) diffs.push(`分頁數：${A.pages.length} → ${B.pages.length}`);
  const n = Math.min(A.pages.length, B.pages.length);
  for (let i = 0; i < n; i++) {
    const pa = A.pages[i];
    const pb = B.pages[i];
    const label = `分頁 ${i + 1}`;
    if (pa.id !== pb.id) diffs.push(`${label} id：${pa.id} → ${pb.id}`);
    if (pa.name !== pb.name) diffs.push(`${label} 名稱：${pa.name} → ${pb.name}`);
    const ma = Object.fromEntries(Object.entries(pa.model.attrs).filter(([k]) => !IGNORED_MODEL_ATTRS.has(k)));
    const mb = Object.fromEntries(Object.entries(pb.model.attrs).filter(([k]) => !IGNORED_MODEL_ATTRS.has(k)));
    diffObjects(ma, mb, `${label} mxGraphModel`, diffs);
    const ca = collectCells(pa.model);
    const cb = collectCells(pb.model);
    const ia = new Map(ca.map(c => [c.id, c]));
    const ib = new Map(cb.map(c => [c.id, c]));
    for (const c of ca) if (!ib.has(c.id)) diffs.push(`${label} 只存在於 A：${c.id}`);
    for (const c of cb) if (!ia.has(c.id)) diffs.push(`${label} 只存在於 B：${c.id}`);
    const orderA = ca.filter(c => ib.has(c.id)).map(c => c.id);
    const orderB = cb.filter(c => ia.has(c.id)).map(c => c.id);
    if (orderA.join("\n") !== orderB.join("\n")) diffs.push(`${label} 繪製順序不同 ( 會影響圖層前後 )`);
    for (const c of ca) {
      if (ib.has(c.id)) diffObjects(comparable(c), comparable(ib.get(c.id)), `${label} ${c.id}`, diffs);
    }
  }
  console.log(`A : ${fileA}${A.pages.some(p => p.compressed) ? " ( 壓縮 )" : ""}`);
  console.log(`B : ${fileB}${B.pages.some(p => p.compressed) ? " ( 壓縮 )" : ""}`);
  console.log("忽略 : <mxfile> 屬性 ( modified、etag 等存檔資訊 )、mxGraphModel 的 dx / dy、已連接箭頭的 sourcePoint / targetPoint、空白與屬性順序");
  if (diffs.length === 0) {
    console.log("\n結果 : 圖形內容相同");
    return 0;
  }
  console.log("");
  for (const d of diffs) console.log(`  ≠ ${d}`);
  console.log(`\n結果 : ${diffs.length} 處差異`);
  return 1;
}

// ---------------------------------------------------------------------------

function main(argv) {
  const opts = { maxImageKb: 100 };
  const files = [];
  let compare = false;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--compare") compare = true;
    else if (argv[i] === "--max-image-kb") opts.maxImageKb = Number(argv[++i]);
    else files.push(argv[i]);
  }
  if (compare ? files.length !== 2 : files.length !== 1) {
    console.error("用法：node check.js <檔案> [--max-image-kb <KB>]\n      node check.js --compare <檔案A> <檔案B>");
    return 2;
  }
  try {
    return compare ? runCompare(files[0], files[1]) : runCheck(files[0], opts);
  } catch (err) {
    console.error(`✖ ${err.message}`);
    return 1;
  }
}

process.exitCode = main(process.argv.slice(2));
