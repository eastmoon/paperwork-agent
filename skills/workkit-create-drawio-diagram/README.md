## 架構圖繪製

使用 `/workkit-create-drawio-diagram`，依據宣告的圖示、文字框、群組與連結繪製 draw.io 架構圖並匯出 PNG、JPG，於以圖示繪製系統架構圖時使用。

```markdown
/workkit-create-drawio-diagram

## 宣告
+ [名稱] : [圖示路徑] [(欄,列)] [| 顯示文字]
+ [名稱] : [[文字]] [(欄,列)]

## 群組
+ [群組名稱] : [成員, 成員] [(欄,列)]

## 連結
+ [起點] -- [連結文字] --> [終點]
```

技能使用注意事項：

+ 此技能僅能由使用者以指令叫用，模型不會自行觸發。
+ 圖示路徑以專案根目錄開始的相對路徑表示，例如 `img/nginx.png`；支援 PNG、JPG、GIF、SVG，圖示會內嵌於圖檔。
+ **宣告** 為必要資訊不可為空；**群組**、**連結** 可省略。
+ **宣告**
  - 名稱為連結與群組引用的識別字，不可重複。
  - 值為圖示路徑時宣告圖示；值以方括號包住時宣告文字框，例如 `+ NOTE : [每日備份]`，文字超過約 3 行時停止。
  - `(欄,列)` 指定在所屬層級的欄與列，由 1 起算；未指定時依連結方向由左至右自動分欄，空白的欄與列會移除。
  - `| 顯示文字` 僅圖示可用，顯示於圖示下方；未提供時不顯示文字。
+ **群組**
  - 成員可為宣告的名稱或其他群組名稱，列出群組名稱即為巢狀群組；每個成員只能屬於一個群組。
  - 群組以半透明白底、實線圓角框住成員，於 draw.io 搬動群組時成員一起移動。
+ **連結**
  - `A --> B`、`A -- 文字 --> B` 為單箭頭線；`A <--> B`、`A <-- 文字 --> B` 為雙箭頭線。
  - `A --> B` 與 `B --> A` 同時存在時：都沒有文字或文字相同畫成一條雙箭頭線；文字不同畫成兩條單箭頭線，相距 5pt。
+ **樣式** 由技能固定，不由輸入指定，所有架構圖外觀一致：
  - 物件 : 以格線排列，同一欄、同一列的中心線對齊；物件間距水平 40pt、垂直 20pt
  - 圖示 : 長邊縮放為 50pt，置中於 50 × 50pt 方格；顯示文字在圖示下方
  - 文字框 : 100 × 50pt、圓角 2pt，白底黑框，黑色 12pt 文字置中並自動換行
  - 群組 : 半透明白底、`#666666` 實線圓角 2pt 邊框，名稱在左上角，內距 10pt
  - 底圖 : 所有內容外擴 10pt，底色 `#E6E6E6`，直角，無邊框
  - 連結線 : `#333333` 直角折線、實心箭頭，離物件 2pt；同列 ( 同欄 ) 為直線，否則由起點走 30% 的距離後轉彎
  - 連結文字 : 12pt，`#333333`，置於線的中心，寬度不超過線段距離的 80%
  - 輸入含有 `## 格式` 等其他章節時不會停止，技能於總結提醒已忽略；版面以 `(欄,列)` 調整。
+ 執行環境
  - 需 Node.js，產生與檢查圖檔不需安裝其他套件。
  - 匯出 PNG、JPG 需 draw.io desktop；技能自動尋找預設安裝位置與 `PATH`，找到多個版本時採用最新者，也可以環境變數 `DRAWIO_CLI` 指定執行檔。
  - 找不到 draw.io desktop 時仍會產出 `.drawio` 圖檔，並於總結說明未匯出圖片。
+ 產出內容依以下原則：
  - 只繪製宣告的內容，不自行增減圖示、文字框、群組或連結，不修改輸入。
  - 自動版面以規則避開重疊，無法保證所有情況都沒有交叉或擁擠；技能會檢視匯出的圖片，並於總結建議以 `(欄,列)` 調整。
+ 輸出格式：draw.io ( 未壓縮 XML，單一分頁 )、PNG ( 透明背景 )、JPG，圖片皆為 2 倍解析度。
+ 參考內容位於技能目錄：
  - `references/syntax.md`：輸入語法
  - `references/style.md`：固定樣式值、draw.io 樣式、版面規則與已知限制；要變更樣式時修改此檔第 1 節與 `scripts/build.js` 的 `STYLE`
  - `scripts/build.js`、`scripts/check.js`、`scripts/export.js`：產生、檢查與匯出圖檔
+ 快取目錄 `.claude/cache/workkit-create-drawio-diagram/`，每次執行覆寫：
  - `prompt.md`：原樣保存本次呼叫技能的完整輸入
  - `diagram.drawio`、`diagram.png`、`diagram.jpg`：產出的圖檔與圖片，需保留時請複製到其他位置

## 範例

+ 繪製反向代理與後端服務的架構圖

```
/workkit-create-drawio-diagram

## 宣告

+ NGINX : `img/nginx.png` | 反向代理
+ DOTNET : `img/dotnet.png` | 後端服務
+ DB : `img/sqlite.png` | 資料庫

## 群組

+ 伺服器 : NGINX, DOTNET, DB

## 連結

+ NGINX -- 匯入請求 --> DOTNET
+ DOTNET -- 回應請求 --> NGINX
+ DOTNET <--> DB
```

+ 以 `(欄,列)` 指定位置，並使用巢狀群組與文字框

```
/workkit-create-drawio-diagram

## 宣告

+ WEB : `img/browser.svg` | 瀏覽器
+ GATEWAY : `img/gateway.svg` | API 閘道
+ ORDER : `img/service.svg` | 訂單服務
+ STOCK : `img/service.svg` (1,2) | 庫存服務
+ DB : `img/database.svg` | 資料庫
+ BACKUP : [每日備份至異地]

## 群組

+ 後端服務 : ORDER, STOCK
+ 雲端 : GATEWAY, 後端服務, DB

## 連結

+ WEB <-- HTTPS --> GATEWAY
+ GATEWAY --> ORDER
+ GATEWAY --> STOCK
+ ORDER <--> DB
+ STOCK <--> DB
+ DB --> BACKUP
```
