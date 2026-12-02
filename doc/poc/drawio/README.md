# PoC : draw.io 圖檔產出

本目錄原為驗證「依關聯圖技能的繪製原則產出 draw.io 檔案」的 PoC，結論衍生出技能 `skills/workkit-create-drawio-diagram`。目前保留：

+ PoC 的結論摘要，作為技能直接產出 draw.io XML 與 `export.js` 匯出參數的依據
+ 架構圖技能的測試案例 ( `architecture/` )
+ 結構檢查腳本 `check.js` 的測試檔 ( `fixtures/` )

關聯圖技能 `workkit-create-relationship-diagram` 未改為產出 draw.io；PoC 當時的提示詞範本、關聯圖產出與匯出腳本已移除。

---

## 1. 檔案

| 檔案 | 說明 |
|---|---|
| `architecture/input.md` | 架構圖技能的測試輸入 |
| `architecture/icons/*.svg` | 自行繪製的測試圖示；技能 `references/syntax.md` 第 5 節的範例也引用這些路徑 |
| `architecture/output/diagram.drawio` | 產出的圖檔，作為回歸比對的基準 |
| `architecture/output/diagram.png` / `.jpg` | 匯出結果 |
| `fixtures/compressed.drawio` | 3 個分頁的壓縮 draw.io 檔 ( PoC 產出的關聯圖 )，測試 `check.js` 的解壓縮 |
| `fixtures/invalid.drawio` | 反例，每個 cell 刻意違反一條檢查，檔案註解標示預期結果 |

測試使用的腳本皆位於 `skills/workkit-create-drawio-diagram/scripts/`：`build.js` 產生圖檔、`check.js` 結構檢查與比對、`export.js` 匯出 PNG、JPG。

---

## 2. PoC 結論

### 2.1 產出格式

| 格式 | 匯入 draw.io | 結論 |
|---|---|---|
| Mermaid flowchart | 編輯器 Arrange > Insert > Mermaid | 外觀依 Mermaid 預設；官方手冊說明轉為圖形後無法再編輯 Mermaid 原始碼 |
| draw.io CSV | 編輯器 Arrange > Insert > Advanced > CSV | 樣式可於 `# style` 帶入，但座標由自動版面決定 |
| draw.io XML ( `.drawio` ) | 直接開啟 | 可完整控制座標、樣式與分頁；官方 AI 生成指引建議產出未壓縮 XML |

+ draw.io desktop CLI 只有匯出，沒有 Mermaid、CSV 匯入；兩者僅能於編輯器操作，技能無法直接產出可開啟的檔案。
+ 因此技能以腳本直接寫出未壓縮的 draw.io XML，座標與樣式由技能決定。

### 2.2 draw.io CLI 實測

draw.io desktop 14.1.8 ( Windows ) 的實測結果，為 `export.js` 匯出參數的依據：

+ 圖片格式每次只匯出一頁 ( `--all-pages` 僅適用 PDF )。
+ `--page-index` 為 0 起算；頁碼超出範圍不會報錯，會匯出最後一頁。`export.js` 以 `-p 1` 匯出單頁圖檔，在 0 起算與 1 起算的版本都會得到唯一的那頁。
+ 未指定 `--page-index` 時，匯出的圖片會包含捲軸。
+ `--format xml` 一律輸出所有分頁，預設為壓縮格式；加 `--uncompressed` 輸出未壓縮 XML。
+ PowerShell 以 `&` 呼叫 `draw.io.exe` 不會等待匯出完成；`export.js` 以 Node.js 同步呼叫，不受影響。

---

## 3. 架構圖技能測試

### 3.1 測試內容

`architecture/input.md` 宣告 6 個圖示、1 個文字框、4 個群組與 11 條連結，涵蓋：

+ 巢狀群組：雲端包含後端服務與資料層
+ `(欄,列)` 指定位置：STOCK 指定為 `(1,2)`
+ 文字框：BACKUP
+ 非正方形圖示置中於 50 × 50pt 方格：WEB、QUEUE、DB
+ 文字不同的雙向關聯畫成兩條單箭頭線：WEB 與 GATEWAY 的「HTTPS 請求」、「回應」
+ 文字相同的雙向關聯合併為一條雙箭頭線：ORDER 與 STOCK 的「同步」
+ 起點共用主幹：GATEWAY 連往 ORDER、STOCK
+ 終點同側多條線以 5pt 排開：ORDER、STOCK 連往 DB 的兩條線
+ 循環連結：ORDER → QUEUE → STOCK → ORDER

### 3.2 步驟

於專案根目錄執行。先產生到暫存檔並與基準比對，版面有意改變時才覆寫基準：

```bash
node skills/workkit-create-drawio-diagram/scripts/build.js doc/poc/drawio/architecture/input.md <暫存目錄>/diagram.drawio --base .
node skills/workkit-create-drawio-diagram/scripts/check.js --compare doc/poc/drawio/architecture/output/diagram.drawio <暫存目錄>/diagram.drawio
```

重新產生基準，並檢查結構、匯出圖片：

```bash
node skills/workkit-create-drawio-diagram/scripts/build.js doc/poc/drawio/architecture/input.md doc/poc/drawio/architecture/output/diagram.drawio --base .
node skills/workkit-create-drawio-diagram/scripts/check.js doc/poc/drawio/architecture/output/diagram.drawio --max-image-kb 102400
node skills/workkit-create-drawio-diagram/scripts/export.js doc/poc/drawio/architecture/output/diagram.drawio
```

### 3.3 結果

| 項目 | 結果 |
|---|---|
| `build.js` | 圖示 6、文字框 1、群組 4、連結 11 ( 線條 10，「同步」合併為一條 )；5 欄 × 2 列，577 × 249pt；無提醒 |
| 圖示縮放 | WEB 64×52 → 50×40.63、QUEUE 64×44 → 50×34.38、DB 52×60 → 43.33×50；GATEWAY、ORDER、STOCK 60×60 → 50×50 |
| 與基準比對 | 圖形內容相同 |
| `check.js` | 錯誤 0、警告 0；C6 資訊 ( `background` 不是容器，預期結果 )、C7 資訊 ( 6 個內嵌圖片，合計 3.1 KB ) |
| `export.js` | PNG、JPG 皆 1159 × 502px ( 2 倍解析度 ) |

![架構圖測試結果](architecture/output/diagram.png)

---

## 4. check.js 測試

### 4.1 檢查項目

| 代碼 | 項目 | 等級 | 規則 |
|---|---|---|---|
| C0 | 壓縮格式 | 資訊 | 分頁內容為壓縮格式時提示；需逐行 diff 時存為未壓縮 XML |
| C1 | 根節點與圖層 | 錯誤 | 沒有 parent 的根節點恰為 1 個，其下至少 1 個圖層；id 不限 `0`、`1`，非 `0`、`1` 時列為資訊 |
| C2 | id 唯一 | 錯誤 | 同一分頁內 id 不重複 |
| C3 | 參照存在 | 錯誤 | `parent`、`source`、`target` 指向存在的 id |
| C4 | 類型 | 錯誤 / 警告 | 同時為 vertex 與 edge → 錯誤；兩者皆非 → 警告 |
| C5 | 箭頭端點 | 錯誤 / 資訊 | 未連接節點的端點須有 `sourcePoint` / `targetPoint`；已連接卻殘留座標 → 資訊，檢查與比對時忽略 |
| C6 | 繪製順序 | 錯誤 / 警告 / 資訊 | 有填色的分區排在它包住的節點之後 → 錯誤；箭頭排在包住其端點的分區之前 → 警告；分區只以座標包住、未設為容器 → 資訊 |
| C7 | 內嵌圖片 | 錯誤 / 警告 | data URI 含 `;base64,` → 錯誤 ( draw.io 格式為 `image=data:image/png,<base64>` )；合計超過 `--max-image-kb` ( 預設 100 ) → 警告 |

+ 有錯誤時結束代碼為 1；只有警告或資訊時為 0。
+ C6 的「包住」只比較同一 parent 下的座標：矩形完全落在分區內且面積較小。未指定 `fillColor` 的方框預設為白底，視同有填色；圖片與純文字不視為分區。

### 4.2 正規化與比對

+ 輸入可為 `.drawio` ( 壓縮或未壓縮 )、draw.io 匯出的 `.xml`，或只有 `<mxGraphModel>` 的檔案。
+ 壓縮的分頁依 base64 解碼 → raw deflate 解壓 → URL 解碼還原，再以 XML 解析後逐 cell 檢查，不依賴空白、縮排或屬性順序。
+ `--compare` 依分頁順序與 cell id 比對屬性、樣式、座標、轉折點，以及繪製順序 ( 影響圖層前後 )；有差異時結束代碼為 1。
+ 比對時忽略：`<mxfile>` 的屬性 ( `modified`、`etag` 等存檔資訊 )、`mxGraphModel` 的 `dx` / `dy`、已連接箭頭殘留的 `sourcePoint` / `targetPoint`、空白、屬性順序與樣式鍵的順序。

### 4.3 步驟

於專案根目錄執行；draw.io 執行檔路徑依本機安裝位置調整：

```bash
node skills/workkit-create-drawio-diagram/scripts/check.js doc/poc/drawio/fixtures/invalid.drawio
node skills/workkit-create-drawio-diagram/scripts/check.js doc/poc/drawio/fixtures/compressed.drawio
"/c/Program Files (x86)/draw.io/draw.io.exe" -x -f xml -u -o <暫存目錄>/compressed.xml doc/poc/drawio/fixtures/compressed.drawio
node skills/workkit-create-drawio-diagram/scripts/check.js --compare doc/poc/drawio/fixtures/compressed.drawio <暫存目錄>/compressed.xml
```

比對的靈敏度以架構圖基準 `architecture/output/diagram.drawio` 的暫存複本測試：依第 4.4 節表中的修改各做一份複本，再與基準比對。

### 4.4 結果

| 測試 | 結果 |
|---|---|
| `fixtures/invalid.drawio` | 錯誤 6 ( C2–C7 各 1 )、警告 1 ( C6 )，皆對應檔案註解標示的 cell；結束代碼 1 |
| `fixtures/compressed.drawio` | 錯誤 0、警告 0；3 頁皆列出 C0 資訊 |
| 比對 `compressed.drawio` 與 draw.io CLI 解壓的未壓縮 XML | 圖形內容相同，`check.js` 的解壓結果與 draw.io 一致 |
| 比對：只改存檔資訊、`dx` / `dy`、屬性順序與空白 | 圖形內容相同；結束代碼 0 |
| 比對：移動 1 個圖示 ( `icon-1` 的 x 加 10 ) | 1 處差異 ( `icon-1.geo.x` )；結束代碼 1 |
| 比對：對調 2 個 cell 的順序 ( `icon-1` 與 `group-2` ) | 1 處差異 ( 繪製順序 )；結束代碼 1 |

---

## 5. 驗證範圍

已驗證：

+ 架構圖技能依 `architecture/input.md` 產生、檢查與匯出圖檔，結果與基準相同 ( 第 3 節 )。
+ `check.js` 的檢查項目、解壓縮與比對 ( 第 4 節 )。

未驗證：

+ Mermaid、CSV 的編輯器匯入未實測，第 2.1 節的結論依官方手冊。
+ draw.io CLI 只實測 14.1.8 ( Windows )，其他版本與平台未確認。
+ 未以官方 `mxfile.xsd` 執行結構驗證。
+ 產出的圖檔未以 draw.io 編輯器手動開啟並編輯。
+ `check.js` 的 XML 解析只涵蓋 draw.io 檔案用到的語法 ( 元素、屬性、文字、註解、宣告、CDATA )，不是完整的 XML 解析器。
+ C6 不處理旋轉 ( `rotation` ) 的圖形，也不換算不同 parent 之間的相對座標。

---

## 6. 參考

+ [Generate and validate draw.io diagrams with AI](https://www.drawio.com/docs/reference/diagram-generation/)
+ [draw.io file format](https://www.drawio.com/docs/reference/file-format/)
+ [Insert from CSV](https://www.drawio.com/docs/manual/insert/insert-from-csv/)
+ [Insert Mermaid](https://www.drawio.com/docs/manual/insert/insert-mermaid/)
+ [draw.io MCP server](https://www.drawio.com/docs/manual/generate/drawio-mcp-server/)
