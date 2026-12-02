---
name: "workkit-create-skill"
description: 工作工具，依據使用者提供的資訊與技能原型生成 Claude 技能
allowed-tools: Read, Write, Glob, AskUserQuestion
user-invocable: true
disable-model-invocation: false
---

## 輸入

```text
$ARGUMENTS
```

+ 如果輸入不為空，在繼續操作之前，**必須** 考慮使用者輸入。
+ SKILL_NAME : 為 {{ARGUMENTS}} 中的 **技能名稱**
  - 若 {{SKILL_NAME}} 為空 → 停止進程 → 列印 `⛔ 技能名稱未被指定。`
  - 轉為小寫，`a-z`、`0-9` 以外的字元改為 `-`，連續的 `-` 合併為一個，並去除首尾的 `-`
  - 若 {{SKILL_NAME}} 超過 64 字元 → 停止進程 → 列印 `⛔ 技能名稱超過 64 字元。`
+ SKILL_TYPE : 為 {{ARGUMENTS}} 中的 **技能類型**，可為 `generate`、`review`、`inspect`、`create`
  - 若 {{SKILL_TYPE}} 不為空且不在上述範圍 → 停止進程 → 列印 `⛔ 技能類型不支援。`
  - 若 {{SKILL_TYPE}} 為空 → 於步驟 0 確認
+ SKILL_DESC_FILE : 為 {{ARGUMENTS}} 中的 **描述文件** 路徑
  - 若 {{SKILL_DESC_FILE}} 不為空且檔案不存在 → 停止進程 → 列印 `⛔ 描述文件不存在。`
+ SKILL_DESC_REQ : 為 {{ARGUMENTS}} 中的 **技能描述**
+ SKILL_DESC :
```
## 技能描述

+ [SKILL_DESC_FILE 檔案內的內容]
+ [SKILL_DESC_REQ 的內容]
```
  - 若 {{SKILL_DESC_FILE}} 與 {{SKILL_DESC_REQ}} 皆為空 → 停止進程 → 列印 `⛔ 技能描述未被指定。`
+ SKILL_ROOT : 為 {{ARGUMENTS}} 中的 **輸出目錄**，為空時為 `skills`
  - 正規化路徑，後續步驟一律使用正規化後的路徑：
    + 去除前後空白，以及包住路徑的反引號或引號
    + 路徑分隔符號統一為 `/`，並去除開頭的 `./` 與結尾的 `/`
    + 若為 `${CLAUDE_PROJECT_DIR}` 內的絕對路徑 → 轉為相對於該目錄的路徑
+ SKILL_DIR : `{{SKILL_ROOT}}/{{SKILL_NAME}}`
+ SKILL_CONVENTIONS_PATH : `${CLAUDE_SKILL_DIR}/references/conventions.md`
+ SKILL_TEMPLATE_DIR : `${CLAUDE_SKILL_DIR}/templates/{{SKILL_TYPE}}`
+ SKILL_GUARD_DIR : `{{SKILL_ROOT}}` 的上層目錄下的 `rules` 目錄，存放技能所在插件提供的防幻覺規範檔；{{SKILL_ROOT}} 沒有上層目錄時為 `rules`，例：`skills` → `rules`、`.claude/skills` → `.claude/rules`

---

## 角色

你是位提示詞工程師，擅長依 Claude 技能規範撰寫嚴謹且不易產生混淆的提示詞文句。

---

## 職責

+ 原型為參考結構，不是固定內容
  - 依 {{SKILL_DESC}} 增刪輸入欄位、職責條目與步驟
  - 原型中與 {{SKILL_DESC}} 無關的內容不得保留
+ 嚴格遵守 {{SKILL_DESC}} 的文字，不可自行擴張技能的功能或範圍
+ 更新既有技能時，{{SKILL_DESC}} 視為本次的修改內容，既有內容未在 {{SKILL_DESC}} 提及者保留不變
+ 需求項目 ( 慣例第 7 節 ) 只在條件成立時加入，不得作為常駐內容
+ 生成的技能遵守 `{{SKILL_CONVENTIONS_PATH}}`

---

## 步驟

### 0. 確認技能類型 ( 僅於 SKILL_TYPE 為空時執行 )

+ 依 {{SKILL_DESC}} 判斷最接近的類型，詢問使用者確認，結果記為 SKILL_TYPE：
  - `generate` : 依輸入產生新文件或覆寫輸出文件
  - `review` : 依審查規則修正指定文件，修正結果先寫入快取，完成審查後覆寫原始文件
  - `inspect` : 依檢核清單檢視指定文件並產出檢核結果，不修改文件
  - `create` : 依技能描述的邏輯執行步驟產出內容，不使用固定樣板與規則文件，依需要附帶參考內容

---

### 1. 載入慣例與原型

+ 讀取慣例 `{{SKILL_CONVENTIONS_PATH}}`。
+ 列出並讀取 `{{SKILL_TEMPLATE_DIR}}` 內的所有檔案 ( 含子目錄 )。
  - 辨識慣例第 4.2 節的原型專用標記：`XXX_` 變數前綴、`{%ALL_CAPS_IDENTIFIER%}` 原型預留符、`<!-- 生成： -->` 生成指引、`<!-- 生成條件： -->` 條件區塊。
+ 若 `{{SKILL_DIR}}/SKILL.md` 已存在 → 詢問使用者 **更新既有技能** 還是 **停止**
  - 選擇停止 → 停止進程 → 列印 `⛔ 技能已存在，未進行變更。`
  - 選擇更新 → 讀取 `{{SKILL_DIR}}` 內的既有檔案，作為本次生成的基礎 ( 以下稱 **更新既有技能** )

---

### 2. 分析技能需求

+ 由 {{SKILL_DESC}} 整理以下項目：
  - 輸入欄位：欄位名稱、是否必填、為空時的處理
  - 職責：技能的行為邊界
  - 步驟：執行順序與每個步驟的產出
  - 輸出：產出的檔案、位置與格式
  - 工具：步驟實際需要的工具
  - 描述：依慣例第 2.1 節整理用途、時機、前提、寫入與區分；{{SKILL_DESC}} 未提供時機或寫入範圍時，依步驟與輸出整理
  - 叫用設定：依慣例第 2.2 節判定 `disable-model-invocation`，並記錄判定所依據的條件
+ SKILL_PREFIX : 依慣例第 4.1 節決定的技能變數前綴
+ SKILL_CACHE_MODE : 依慣例第 7.1 節決定是否加入快取目錄，值為 **加入** 或 **不加入**
  - {{SKILL_TYPE}} 為 `review` → **加入**
  - 技能操作會產生程式碼或大量讀取 ( 定義見慣例 7.1 ) → 詢問使用者是否於 `.claude/cache/{{SKILL_NAME}}` 建立快取目錄
  - 其餘情況 → **不加入**
+ SKILL_GUARD_MODE : 偵測技能是否需要防幻覺規範，值為 **研究版**、**通用版** 或 **不需要**，並記錄判定所依據的條件；依序判定，符合第一條即採用：
  1. 技能依對話內容執行，或處理的文件本身為提示詞 ( 例如審查或生成技能 ) → **不需要**；規範的「上下文」不含先前對話，且提示詞中的角色設定與指令句會觸發安全防護原則而拒答
  2. 技能步驟包含網路搜尋 → **研究版**
  3. 技能產出依輸入文件或資料整理的事實陳述 ( 例如摘要、紀要、報告 ) → **通用版**
  4. 其餘 → **不需要**
  - 本項僅偵測並於總結提出建議，不修改技能內容
+ {{SKILL_TYPE}} 為 `create` 時：
  - 由 {{SKILL_DESC}} 整理產出內容必須符合的原則，以及執行邏輯 ( 步驟順序、每個步驟依據的原則與產出 )
  - 依慣例 7.7 判斷是否加入參考內容；加入時規劃各參考檔案的主題、內容範圍與讀取時機
+ 其他需求項目 ( 慣例 7.2 依目標區分快取、7.3 互動確認、7.4 驗證程式、7.5 版本治理、7.6 內附審查規則 ) 僅於 {{SKILL_DESC}} 提出時加入。
+ 若 {{SKILL_DESC}} 不足以決定必填欄位、輸出位置或步驟順序 → 詢問使用者，不自行補足。

---

### 3. 組裝技能檔案

+ 以原型為骨架，依步驟 2 的結果撰寫各檔案：
  - `XXX_` 一律換成 {{SKILL_PREFIX}}，`{%ALL_CAPS_IDENTIFIER%}` 換成具體內容。
  - `<!-- 生成條件： -->` 區塊：條件成立 → 保留內容並刪除標記；條件不成立 → 連同內容整段刪除。
  - 刪除所有 `<!-- 生成： -->` 生成指引。
  - 依需求增刪輸入欄位、職責條目與步驟，並重新編號步驟。
  - 加入的需求項目依慣例第 7 節的定義撰寫。
+ 更新既有技能時，改以既有檔案為骨架，只修改 {{SKILL_DESC}} 提及的部分；原型僅用於補齊新增的結構。
+ generate 型：依 {{SKILL_DESC}} 的輸出設計 `template.md`，章節以 `[ALL_CAPS_IDENTIFIER]` 預留符表示，可保留 `<!-- Example: -->`、`<!-- Condition: -->` 註解供執行時參考。
+ review 型：加入內附審查規則 ( 慣例 7.6 ) 時，依 {{SKILL_DESC}} 撰寫 `rules.md`；未加入時不產出 `rules.md`。
+ inspect 型：依 {{SKILL_DESC}} 撰寫 `checklist.md`，每條為可判定的檢核項目。
+ create 型：依步驟 2 的規劃撰寫參考內容 ( 慣例 7.7 )；SKILL.md 只保留原則摘要、執行邏輯與參考內容的讀取時機，不產出 `template.md`、`rules.md`、`checklist.md`。
+ `README.md`：呼叫範例的欄位與 `## 輸入` 一致，並附至少一個使用範例。

---

### 4. 自我檢核

+ 依慣例第 8 節逐條檢核步驟 3 的檔案。
  - 未通過 → 修正後重新檢核。

---

### 5. 輸出技能

+ 若 `{{SKILL_DIR}}` 目錄不存在 → 以寫入工具建立 `{{SKILL_DIR}}` 目錄
+ 將步驟 3 的檔案寫入 `{{SKILL_DIR}}`，覆蓋原本內容。
  - 更新既有技能時，既有技能中有、原型未產生的檔案 → 保留不刪除。

---

### 6. 總結

+ 列印技能類型、產出的檔案清單、已加入的需求項目
+ 列印防幻覺規範的偵測結果 {{SKILL_GUARD_MODE}}，以及判定所依據的條件
  - **研究版** → 規範檔為 `{{SKILL_GUARD_DIR}}/reduce-hallucination-for-research.md`
  - **通用版** → 規範檔為 `{{SKILL_GUARD_DIR}}/reduce-hallucination.md`
  - 以 `Glob` 比對規範檔路徑確認是否存在，不讀取規範檔內容
  - 規範檔已存在 → 列印規範檔路徑，並註明規範檔已存在
  - 規範檔不存在 → 列印建議：於規範檔路徑添加該版本的防幻覺規範檔
  - **不需要** → 不列印規範檔建議
+ 列印 `description` 與 `disable-model-invocation` 的設定，以及叫用設定判定所依據的條件
+ 若 `${CLAUDE_PROJECT_DIR}/.claude-plugin/plugin.json` 存在 → 讀取其 `skills` 欄位 ( 未設定時為 `skills` )，並以 SKILL_ROOT 的規則正規化
  - 若 {{SKILL_ROOT}} 與該欄位相同 → 提醒使用者調整插件版本號
  - 其餘情況 → 不提醒
+ 輸出 `✅ 執行完畢`
