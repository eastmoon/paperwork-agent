---
name: "{%SKILL_NAME%}"
description: {%SKILL_DESCRIPTION%}
allowed-tools: {%SKILL_ALLOWED_TOOLS%}
user-invocable: true
disable-model-invocation: {%DISABLE_MODEL_INVOCATION%}
---
<!-- 生成：description 依慣例第 2.1 節撰寫；disable-model-invocation 依慣例第 2.2 節判定為 true 或 false -->
<!-- 生成：generate 型原型，依輸入產生新文件或覆寫輸出文件；參考來源為 workkit-research -->
<!-- 生成：XXX_ 換成技能的變數前綴；輸入欄位、職責與步驟依技能描述增刪 -->
<!-- 生成：allowed-tools 只列步驟實際用到的工具，例：Read, Write, WebSearch, WebFetch -->

## 輸入

```text
$ARGUMENTS
```

+ 如果輸入不為空，在繼續操作之前，**必須** 考慮使用者輸入。
+ XXX_TOPIC : 為 {{ARGUMENTS}} 中的 **{%TOPIC_LABEL%}** 描述
  - 若 {{XXX_TOPIC}} 為空 → 停止進程 → 列印 `⛔ {%TOPIC_LABEL%}未被指定。`
+ XXX_DOCUMENT_PATH : 為 {{ARGUMENTS}} 中的 **輸出文件** 路徑
  - 若 {{XXX_DOCUMENT_PATH}} 為空 → 停止進程 → 列印 `⛔ 輸出文件未被指定。`
  - 正規化路徑，後續步驟一律使用正規化後的路徑：
    + 去除前後空白，以及包住路徑的反引號或引號
    + 路徑分隔符號統一為 `/`，並去除開頭的 `./`
    + 若為 `${CLAUDE_PROJECT_DIR}` 內的絕對路徑 → 轉為相對於該目錄的路徑
  - XXX_DOCUMENT_FOLDER : 為 {{XXX_DOCUMENT_PATH}} 檔案所在的目錄
+ XXX_DESC_FILE : 為 {{ARGUMENTS}} 中的 **描述文件** 路徑
  - 若 {{XXX_DESC_FILE}} 不為空且檔案不存在 → 停止進程 → 列印 `⛔ 描述文件不存在。`
+ XXX_DESC_REQ : 為 {{ARGUMENTS}} 中的 **{%DESC_LABEL%}** 描述
+ XXX_DESC :
```
## {%DESC_LABEL%}

+ [XXX_DESC_FILE 檔案內的內容]
+ [XXX_DESC_REQ 的內容]
```
<!-- 生成條件：SKILL_CACHE_MODE 為加入 -->
+ XXX_SKILL_NAME : `${CLAUDE_SKILL_DIR}` 的最後一層目錄名稱，轉為小寫，`a-z`、`0-9` 以外的字元改為 `-`，並去除首尾的 `-`
+ XXX_CACHE_DIR : `${CLAUDE_PROJECT_DIR}/.claude/cache/{{XXX_SKILL_NAME}}`，路徑分隔符號統一為 `/`
  - XXX_PROMPT_PATH : `{{XXX_CACHE_DIR}}/prompt.md`，存放本次的完整輸入 {{ARGUMENTS}}
<!-- /生成條件 -->
<!-- 生成：若加入依目標區分快取 ( 慣例 7.2 )，XXX_CACHE_DIR 改為 .../{{XXX_SKILL_NAME}}/{{XXX_CACHE_HASH}}，並加入 XXX_CACHE_HASH 定義 -->

---

## 職責

+ 詮釋 {{XXX_DESC}}
  - 嚴格遵守描述的文字
  - 不可自行解釋描述，進而擴張解釋為其他內容
+ {%RESPONSIBILITY%}
<!-- 生成：依技能描述列出行為邊界，例：根據描述搜尋網路資訊與文獻；彙整內容有來源文獻時，於章節添加 **文獻** 子章節 -->

---

## 步驟

### 1. 載入樣板

+ XXX_TEMPLATE_PATH : `${CLAUDE_SKILL_DIR}/template.md`
+ 讀取樣板檔案 `{{XXX_TEMPLATE_PATH}}`。
  - 辨識所有形如 `[ALL_CAPS_IDENTIFIER]` 的預留符標記。
  - 樣板只示範部分章節與條目，實際數量依 {{XXX_DESC}} 增減。
+ 讀取舊版輸出文件 `{{XXX_DOCUMENT_PATH}}`，若檔案存在。
  - 舊版輸出文件做為條目與內容的參考基礎。

---

### 2. 收集與推導預留符的值

+ 預留符標記基於 {{XXX_TOPIC}} 與 {{XXX_DESC}} 內容逐項解釋。
  - 詳盡列舉各章節的條目。
+ {%DERIVE_RULE%}
<!-- 生成：依技能描述列出推導規則，例：必須以網路搜尋蒐集與描述相關的公開資訊，作為推導預留符的依據 -->
<!-- 生成條件：加入版本治理 ( 慣例 7.5 ) -->
+ 對於治理日期：`RATIFICATION_DATE` 為文件首次產出的日期 ( 沿用舊版輸出文件的日期；無舊版或舊版未記載 → 當前日期 )，`LAST_AMENDED_DATE` 為當前日期 ( 如果進行了更改 )，否則保留先前的日期。
+ `DOCUMENT_VERSION` 必須依照語意版本控制規則遞增 ( 無舊版輸出文件時為 `1.0.0` )：
  - 主要版本：內容發生不可兼容或重新定義的變更。
  - 次要版本：新增了章節或條目，亦或大幅擴展與補充內容。
  - 補丁版本：澄清、措詞、拼字錯誤修復、非語意改進。
+ 如果版本號遞增類型不明確，請在最終確定之前提出理由。
<!-- /生成條件 -->

---

### 3. 更新樣板內容

+ 將所有預留符標記更換為具體文字 ( 不得保留任何帶有括號的標記；如有保留，需明確說明理由 )。
+ 樣板中標記 `<!-- Condition: -->` 的區塊，條件不成立時整段刪除，不得保留空白標籤或以「無」、「N/A」替代。
+ 保留標題層級結構，替換後可刪除註釋，除非註釋仍能提供澄清性的指引。

---

### 4. 輸出文件

<!-- 生成條件：SKILL_CACHE_MODE 為加入 -->
+ 若 `{{XXX_CACHE_DIR}}` 目錄不存在 → 以寫入工具建立 `{{XXX_CACHE_DIR}}` 目錄
+ 將完整輸入 {{ARGUMENTS}} 原樣寫入 `{{XXX_PROMPT_PATH}}`，覆蓋原本內容。
<!-- /生成條件 -->
+ 若 `{{XXX_DOCUMENT_FOLDER}}` 目錄不存在 → 以寫入工具建立 `{{XXX_DOCUMENT_FOLDER}}` 目錄
+ 將完成的樣板內容寫回 `{{XXX_DOCUMENT_PATH}}`，覆蓋原本內容。

---

### 5. 總結

+ 輸出 `✅ 執行完畢`
