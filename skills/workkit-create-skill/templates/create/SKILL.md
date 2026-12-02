---
name: "{%SKILL_NAME%}"
description: {%SKILL_DESCRIPTION%}
allowed-tools: {%SKILL_ALLOWED_TOOLS%}
user-invocable: true
disable-model-invocation: {%DISABLE_MODEL_INVOCATION%}
---
<!-- 生成：description 依慣例第 2.1 節撰寫；disable-model-invocation 依慣例第 2.2 節判定為 true 或 false -->
<!-- 生成：create 型原型，依技能描述的邏輯執行步驟產出內容，不使用固定樣板、規則文件或檢核清單 -->
<!-- 生成：參考來源為 workkit-create-relationship-diagram ( 依原則產出 ) 與 workkit-create-skill ( 依參考內容產出 ) -->
<!-- 生成：XXX_ 換成技能的變數前綴；輸入欄位、原則與步驟依技能描述增刪 -->

## 輸入

```text
$ARGUMENTS
```

+ 如果輸入不為空，在繼續操作之前，**必須** 考慮使用者輸入。
+ XXX_SUBJECT : 為 {{ARGUMENTS}} 中的 **{%SUBJECT_LABEL%}** 描述
  - 若 {{XXX_SUBJECT}} 為空 → 停止進程 → 列印 `⛔ {%SUBJECT_LABEL%}未被指定。`
<!-- 生成：技能依對話內容執行時 ( 例如依對話描述繪製關聯圖 )，改為「為 {{ARGUMENTS}} 與對話中的 **{%SUBJECT_LABEL%}** 描述」 -->
+ XXX_OUTPUT_DIR : 為 {{ARGUMENTS}} 中的 **輸出目錄** 路徑
  - 若 {{XXX_OUTPUT_DIR}} 為空 → {%OUTPUT_DIR_DEFAULT%}
<!-- 生成：依技能描述決定為空時的處理，例：停止進程 → 列印 `⛔ 輸出目錄未被指定。`；或使用預設目錄 -->
  - 正規化路徑，後續步驟一律使用正規化後的路徑：
    + 去除前後空白，以及包住路徑的反引號或引號
    + 路徑分隔符號統一為 `/`，並去除開頭的 `./` 與結尾的 `/`
    + 若為 `${CLAUDE_PROJECT_DIR}` 內的絕對路徑 → 轉為相對於該目錄的路徑
<!-- 生成條件：加入參考內容 ( 慣例 7.7 ) -->
+ XXX_GUIDE_PATH : `${CLAUDE_SKILL_DIR}/references/{%GUIDE_FILE%}`，{%GUIDE_PURPOSE%}
<!-- 生成：每個參考檔案一個變數，名稱依用途命名，例：XXX_CONVENTIONS_PATH、XXX_PALETTE_PATH -->
<!-- /生成條件 -->
<!-- 生成條件：SKILL_CACHE_MODE 為加入 -->
+ XXX_SKILL_NAME : `${CLAUDE_SKILL_DIR}` 的最後一層目錄名稱，轉為小寫，`a-z`、`0-9` 以外的字元改為 `-`，並去除首尾的 `-`
+ XXX_CACHE_DIR : `${CLAUDE_PROJECT_DIR}/.claude/cache/{{XXX_SKILL_NAME}}`，路徑分隔符號統一為 `/`
  - XXX_PROMPT_PATH : `{{XXX_CACHE_DIR}}/prompt.md`，存放本次的完整輸入 {{ARGUMENTS}}
<!-- /生成條件 -->

---

<!-- 生成條件：技能描述指定執行者的專業身分 -->
## 角色

你是位{%ROLE%}，擅長{%ROLE_SKILL%}，並嚴格遵守職責指定的原則{%ROLE_ACTION%}。
<!-- 生成：例：你是位平面設計師，擅長平面設計，尤其是關聯圖設計，並嚴格遵守職責指定的原則繪製。 -->

---

<!-- /生成條件 -->
## 職責

+ 嚴格遵守以下原則{%ACTION%}
  - {%PRINCIPLE_1_NAME%}
    + {%PRINCIPLE_1_RULE%}
  - {%PRINCIPLE_2_NAME%}
    + {%PRINCIPLE_2_RULE%}
<!-- 生成：原則為產出內容必須符合的條件，依技能描述逐條列出，例：線框風格、配色風格、字型 -->
<!-- 生成：原則內容過長，或需要對照表、範例時，移至參考內容 ( 慣例 7.7 )，此處只保留摘要與參考檔案的變數 -->
+ 輸出格式
  - {%OUTPUT_FORMAT%}
<!-- 生成：例：SVG 格式、PNG 格式 -->

---

## 步驟

### 1. 理解需求

+ 詮釋 {{XXX_SUBJECT}}
  - 嚴格遵守描述的文字
  - 不可自行解釋描述，進而擴張解釋為其他內容
<!-- 生成條件：加入參考內容 ( 慣例 7.7 ) -->
+ 讀取參考內容 `{{XXX_GUIDE_PATH}}`，作為{%GUIDE_USAGE%}的依據。
<!-- 生成：只有特定步驟用到的參考檔案，改在該步驟讀取 -->
<!-- /生成條件 -->

---

### 2. {%STEP_2_NAME%}

+ {%STEP_2_LOGIC%}
<!-- 生成：依技能描述的邏輯拆解執行步驟；每個步驟寫明做什麼、依據哪條原則或參考內容、產出什麼；步驟數量依技能描述增減 -->
<!-- 生成：例：依原則規劃版面 → 繪製方框與箭頭 → 套用配色與字型 -->

---

### 3. 檢查產出

+ 逐條對照 **職責** 的原則檢查產出內容。
  - 不符合 → 修正後重新檢查。
<!-- 生成：產出可實際執行或渲染時 ( 例如程式、圖片 )，寫明驗證方式；需要以容器驗證時依慣例 7.4 加入驗證程式 -->

---

### 4. 輸出

<!-- 生成條件：SKILL_CACHE_MODE 為加入 -->
+ 若 `{{XXX_CACHE_DIR}}` 目錄不存在 → 以寫入工具建立 `{{XXX_CACHE_DIR}}` 目錄
+ 將完整輸入 {{ARGUMENTS}} 原樣寫入 `{{XXX_PROMPT_PATH}}`，覆蓋原本內容。
<!-- /生成條件 -->
+ 若 `{{XXX_OUTPUT_DIR}}` 目錄不存在 → 以寫入工具建立 `{{XXX_OUTPUT_DIR}}` 目錄
+ 依 **輸出格式** 將產出寫入 `{{XXX_OUTPUT_DIR}}`。

---

### 5. 總結

+ 列印產出的檔案清單
+ 輸出 `✅ 執行完畢`
