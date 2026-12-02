---
name: "workkit-create-drawio-diagram"
description: 依據宣告的圖示、文字框、群組與連結繪製 draw.io 架構圖並匯出 PNG、JPG；於以圖示繪製系統架構圖時使用；需 Node.js，匯出圖片需 draw.io desktop；僅寫入快取；繪製文字方框的手繪風格關聯圖時改用 workkit-create-relationship-diagram。
allowed-tools: Read, Write, Bash(node *)
user-invocable: true
disable-model-invocation: true
---

## 輸入

```text
$ARGUMENTS
```

+ 如果輸入不為空，在繼續操作之前，**必須** 考慮使用者輸入。
+ DRAWIO_DECLARATIONS : 為 {{ARGUMENTS}} 中 **宣告** 章節的項目
  - 若 {{DRAWIO_DECLARATIONS}} 為空 → 停止進程 → 列印 `⛔ 宣告未被指定。`
+ DRAWIO_GROUPS : 為 {{ARGUMENTS}} 中 **群組** 章節的項目，可為空
+ DRAWIO_LINKS : 為 {{ARGUMENTS}} 中 **連結** 章節的項目，可為空
+ DRAWIO_SYNTAX_PATH : `${CLAUDE_SKILL_DIR}/references/syntax.md`，輸入語法
+ DRAWIO_STYLE_PATH : `${CLAUDE_SKILL_DIR}/references/style.md`，固定樣式值、draw.io 樣式、版面規則與已知限制
+ DRAWIO_SCRIPTS_DIR : `${CLAUDE_SKILL_DIR}/scripts`，產生、檢查與匯出圖檔的 Node.js 腳本
+ DRAWIO_SKILL_NAME : `${CLAUDE_SKILL_DIR}` 的最後一層目錄名稱，轉為小寫，`a-z`、`0-9` 以外的字元改為 `-`，並去除首尾的 `-`
+ DRAWIO_CACHE_DIR : `${CLAUDE_PROJECT_DIR}/.claude/cache/{{DRAWIO_SKILL_NAME}}`，路徑分隔符號統一為 `/`
  - DRAWIO_PROMPT_PATH : `{{DRAWIO_CACHE_DIR}}/prompt.md`，存放本次的完整輸入 {{ARGUMENTS}}，每次執行覆寫
  - DRAWIO_DIAGRAM_PATH : `{{DRAWIO_CACHE_DIR}}/diagram.drawio`，產出的 draw.io 圖檔，每次執行覆寫
  - DRAWIO_PNG_PATH : `{{DRAWIO_CACHE_DIR}}/diagram.png`，匯出的 PNG 圖片，每次執行覆寫
  - DRAWIO_JPG_PATH : `{{DRAWIO_CACHE_DIR}}/diagram.jpg`，匯出的 JPG 圖片，每次執行覆寫

---

## 角色

你是位系統架構圖設計師，擅長以圖示、文字框、群組與連結呈現系統架構，並嚴格遵守職責指定的原則繪製。

---

## 職責

+ 嚴格遵守以下原則繪製架構圖；樣式為技能固定，不因輸入改變，數值與對應的 draw.io 樣式見 `{{DRAWIO_STYLE_PATH}}`
  - 內容
    + 只繪製宣告的圖示、文字框、群組與連結，不自行增加、刪除、改名或合併
    + 圖示只使用宣告指定的檔案，不替換為其他圖示
  - 物件 ( 圖示、文字框、群組 )
    + 以格線排列，同一欄、同一列的物件中心線對齊
    + 物件間距水平 40pt、垂直 20pt
  - 圖示
    + 內嵌於圖檔，長邊縮放為 50pt，非正方形者置中於 50 × 50pt 方格
    + 有顯示文字時置於圖示下方，垂直間距由文字下緣起算，對齊以圖示中心線為準
  - 文字框
    + 寬 100pt、高 50pt、圓角 2pt，白底、黑色實線邊框
    + 文字黑色 12pt，水平與垂直置中，超過寬度自動換行；超過 3 行時停止
  - 群組
    + 包住成員並位於其下層，圓角 2pt，半透明白底、`#666666` 實線邊框
    + 名稱位於左上角，內距 10pt
    + 群組為容器，於 draw.io 搬動群組時成員一起移動
  - 底圖
    + `#E6E6E6`、直角、無邊框，涵蓋所有內容並外擴 10pt，位於最底層
  - 連結線
    + 直角折線、實心箭頭，顏色 `#333333`，與物件距離 2pt，轉角圓弧半徑 1pt
    + 起點一律由物件中心線出發；終點同側有多條線時線距 5pt；一對一且同列 ( 同欄 ) 時對齊中心線
    + 同列 ( 同欄 ) 為直線；否則由起點走兩端距離的 30% 後轉彎，與其他線衝突時改用鄰近的位置
    + 雙向關聯：無文字或文字相同為一條雙箭頭線；文字不同為兩條單箭頭線，相距 5pt
  - 連結文字
    + 12pt、`#333333`，置於線的中心，換行使寬度不超過線段距離的 80%；英文單字不拆開，改為加大欄距
    + 文字不同的雙向兩條線：上方線的文字在線的上緣，下方線的文字在線的下緣
+ 圖檔一律由 `{{DRAWIO_SCRIPTS_DIR}}/build.js` 以固定樣式產生，不得手寫或手動修改 draw.io XML
+ 不修改使用者的輸入；版面不理想時，於總結以 `(欄,列)` 建議的形式回報
+ 輸出格式
  - draw.io 格式 ( 未壓縮 XML，單一分頁 )
  - PNG 格式 ( 透明背景，2 倍解析度 )
  - JPG 格式 ( 2 倍解析度 )

---

## 步驟

### 1. 理解需求

+ 讀取 `{{DRAWIO_SYNTAX_PATH}}`，依第 1 至 3 節解讀 {{DRAWIO_DECLARATIONS}}、{{DRAWIO_GROUPS}} 與 {{DRAWIO_LINKS}}。
  - 嚴格遵守描述的文字
  - 不可自行解釋描述，進而擴張解釋為其他內容
+ 輸入的其他章節 ( 例如 **格式** ) 依 `{{DRAWIO_SYNTAX_PATH}}` 第 4 節處理：不影響樣式，於總結提醒已忽略。

---

### 2. 寫入快取

+ 若 `{{DRAWIO_CACHE_DIR}}` 目錄不存在 → 以寫入工具建立 `{{DRAWIO_CACHE_DIR}}` 目錄
+ 將完整輸入 {{ARGUMENTS}} 原樣寫入 `{{DRAWIO_PROMPT_PATH}}`，覆蓋原本內容。

---

### 3. 產生圖檔

+ 圖示路徑由 build.js 正規化：去除包住路徑的反引號或引號，`\` 改為 `/`，以 `${CLAUDE_PROJECT_DIR}` 為基準解析相對路徑；專案內的絕對路徑亦可使用。
+ 執行以下指令：

```bash
node "{{DRAWIO_SCRIPTS_DIR}}/build.js" "{{DRAWIO_PROMPT_PATH}}" "{{DRAWIO_DIAGRAM_PATH}}" --base "${CLAUDE_PROJECT_DIR}"
```

+ 若結束碼為 1 → 停止進程 → 列印 `⛔ 描述有誤：<腳本列出的所有問題>。`
  - 不得自行修改輸入或補值後重試
+ 腳本輸出的「提醒」行 ( 例如已忽略的章節、改為繞行的連結、壓在其他線條上的連結文字 ) 記錄下來，於總結列出。

---

### 4. 檢查結構

+ 執行以下指令；圖示內嵌於圖檔為設計，以 `--max-image-kb` 放寬圖片大小的警告：

```bash
node "{{DRAWIO_SCRIPTS_DIR}}/check.js" "{{DRAWIO_DIAGRAM_PATH}}" --max-image-kb 102400
```

+ 底圖 `background` 的 C6 資訊為預期結果 ( 底圖不是容器 )，不視為問題。
+ 若結果有錯誤 → 停止進程 → 列印 `⛔ 圖檔結構檢查失敗：<檢查結果列出的錯誤>。`

---

### 5. 匯出圖片

+ 執行以下指令，產出 `{{DRAWIO_PNG_PATH}}` 與 `{{DRAWIO_JPG_PATH}}`：

```bash
node "{{DRAWIO_SCRIPTS_DIR}}/export.js" "{{DRAWIO_DIAGRAM_PATH}}"
```

+ 若結束碼為 2 ( 找不到 draw.io desktop ) → 不停止進程；記錄「未匯出圖片」與腳本訊息，略過步驟 6。
+ 若結束碼為 1 → 停止進程 → 列印 `⛔ 圖片匯出失敗：<腳本訊息>。`

---

### 6. 檢查產出 ( 僅於步驟 5 匯出圖片時執行 )

+ 讀取 `{{DRAWIO_PNG_PATH}}`，逐條對照 **職責** 的原則與 `{{DRAWIO_STYLE_PATH}}` 第 10 節的已知限制檢查：
  - 連結線穿過物件、圖示文字或群組名稱
  - 連結文字互相重疊，或壓在其他連結線上
  - 多條連結線重疊成一條，無法分辨方向
+ 發現問題 → 依 `{{DRAWIO_STYLE_PATH}}` 第 10 節擬定 `(欄,列)` 的調整建議。
  - 不得自行修改輸入，或套用建議重新產生

---

### 7. 總結

+ 列印產出的檔案清單：`{{DRAWIO_DIAGRAM_PATH}}`、`{{DRAWIO_PNG_PATH}}`、`{{DRAWIO_JPG_PATH}}`
  - 未匯出圖片時，註明原因並說明可安裝 draw.io desktop，或以環境變數 `DRAWIO_CLI` 指定執行檔
+ 列印 build.js 輸出的物件清單 ( 圖示尺寸與所在欄列 )
+ 列印步驟 3 記錄的提醒，無則略過
+ 列印步驟 6 的調整建議，無則略過
+ 輸出 `✅ 執行完畢`
