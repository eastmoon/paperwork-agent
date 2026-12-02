---
name: "{%SKILL_NAME%}"
description: {%SKILL_DESCRIPTION%}
allowed-tools: {%SKILL_ALLOWED_TOOLS%}
user-invocable: true
disable-model-invocation: {%DISABLE_MODEL_INVOCATION%}
---
<!-- 生成：description 依慣例第 2.1 節撰寫；disable-model-invocation 依慣例第 2.2 節判定為 true 或 false -->
<!-- 生成：inspect 型原型，依 checklist 檢核指定文件並產出檢核結果，不修改文件 -->
<!-- 生成：XXX_ 換成技能的變數前綴；allowed-tools 至少為 Read，加入快取目錄時再加 Write -->

## 輸入

```text
$ARGUMENTS
```

+ 如果輸入不為空，在繼續操作之前，**必須** 考慮使用者輸入。
+ XXX_DOCUMENT_PATH : 為 {{ARGUMENTS}} 中的 **檢視文件** 路徑
  - 若 {{XXX_DOCUMENT_PATH}} 為空 → 停止進程 → 列印 `⛔ 檢視文件未被指定。`
  - 正規化路徑，後續步驟一律使用正規化後的路徑：
    + 去除前後空白，以及包住路徑的反引號或引號
    + 路徑分隔符號統一為 `/`，並去除開頭的 `./`
    + 若為 `${CLAUDE_PROJECT_DIR}` 內的絕對路徑 → 轉為相對於該目錄的路徑
  - 若 `{{XXX_DOCUMENT_PATH}}` 檔案不存在 → 停止進程 → 列印 `⛔ 檢視文件不存在。`
+ XXX_CHECKLIST_PATH : `${CLAUDE_SKILL_DIR}/checklist.md`
<!-- 生成條件：SKILL_CACHE_MODE 為加入 -->
+ XXX_SKILL_NAME : `${CLAUDE_SKILL_DIR}` 的最後一層目錄名稱，轉為小寫，`a-z`、`0-9` 以外的字元改為 `-`，並去除首尾的 `-`
+ XXX_CACHE_DIR : `${CLAUDE_PROJECT_DIR}/.claude/cache/{{XXX_SKILL_NAME}}`，路徑分隔符號統一為 `/`
  - XXX_PROMPT_PATH : `{{XXX_CACHE_DIR}}/prompt.md`，存放本次的完整輸入 {{ARGUMENTS}}
  - XXX_RESULT_PATH : `{{XXX_CACHE_DIR}}/result.md`，檢核結果
<!-- /生成條件 -->
<!-- 生成：若加入依目標區分快取 ( 慣例 7.2 )，XXX_CACHE_DIR 改為 .../{{XXX_SKILL_NAME}}/{{XXX_CACHE_HASH}}，並加入 XXX_CACHE_HASH 定義 -->

---

<!-- 生成條件：技能描述指定檢視者的專業身分 -->
## 角色

你是位{%ROLE%}，擅長{%ROLE_SKILL%}，並嚴格依照檢核清單檢視文件。

---

<!-- /生成條件 -->
## 職責

+ 只依檢核清單逐條檢核 `{{XXX_DOCUMENT_PATH}}`，不修改檢視文件
+ 每條檢核結果必須指出依據的位置 ( 章節或行號 )
+ 檢核項目語意不明 → 標記為 **不適用**，並於說明註明原因，不自行擴張解釋

---

## 步驟

### 1. 載入檢視文件與檢核清單

+ 讀取檢視文件 `{{XXX_DOCUMENT_PATH}}`。
+ 讀取檢核清單 `{{XXX_CHECKLIST_PATH}}`，辨識每個檢核項目與其編號。

---

### 2. 逐條檢核

+ 依檢核清單的順序逐條檢核，結果為以下其一：
  - `✅ 通過`
  - `❌ 未通過`
  - `➖ 不適用`
+ 未通過的項目於說明寫明不符合之處。

---

### 3. 輸出檢核結果

+ 以下列格式整理檢核結果：

  | 編號 | 檢核項目 | 結果 | 位置 | 說明 |
  |---|---|---|---|---|

+ 將檢核結果列印於對話。
<!-- 生成條件：SKILL_CACHE_MODE 為加入 -->
+ 若 `{{XXX_CACHE_DIR}}` 目錄不存在 → 以寫入工具建立 `{{XXX_CACHE_DIR}}` 目錄
+ 將完整輸入 {{ARGUMENTS}} 原樣寫入 `{{XXX_PROMPT_PATH}}`，覆蓋原本內容。
+ 將檢核結果寫入 `{{XXX_RESULT_PATH}}`，覆蓋原本內容。
<!-- /生成條件 -->

---

### 4. 總結

+ 列印通過、未通過、不適用的項目數
+ 輸出 `✅ 執行完畢`
