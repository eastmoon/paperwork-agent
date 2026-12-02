---
name: "{%SKILL_NAME%}"
description: {%SKILL_DESCRIPTION%}
allowed-tools: {%SKILL_ALLOWED_TOOLS%}
user-invocable: true
disable-model-invocation: {%DISABLE_MODEL_INVOCATION%}
---
<!-- 生成：description 依慣例第 2.1 節撰寫；disable-model-invocation 依慣例第 2.2 節判定為 true 或 false -->
<!-- 生成：review 型原型，依審查規則修正指定文件；修正結果先寫入快取，完成審查後覆寫原始文件 -->
<!-- 生成：快取目錄為本原型的一部分，必定保留；XXX_ 換成技能的變數前綴 -->
<!-- 生成：allowed-tools 至少為 Read, Write -->

## 輸入

```text
$ARGUMENTS
```

+ 如果輸入不為空，在繼續操作之前，**必須** 考慮使用者輸入。
+ XXX_DOCUMENT_PATH : 為 {{ARGUMENTS}} 中的 **審查文件** 路徑
  - 若 {{XXX_DOCUMENT_PATH}} 為空 → 停止進程 → 列印 `⛔ 審查文件未被指定。`
  - 正規化路徑，後續步驟一律使用正規化後的路徑：
    + 去除前後空白，以及包住路徑的反引號或引號
    + 路徑分隔符號統一為 `/`，並去除開頭的 `./`
    + 若為 `${CLAUDE_PROJECT_DIR}` 內的絕對路徑 → 轉為相對於該目錄的路徑
  - 若 `{{XXX_DOCUMENT_PATH}}` 檔案不存在 → 停止進程 → 列印 `⛔ 審查文件不存在。`
  - XXX_DOCUMENT_EXT : 為 {{XXX_DOCUMENT_PATH}} 的副檔名 ( 含 `.` )，無副檔名時為空
+ XXX_RULES_FILE : 為 {{ARGUMENTS}} 中的 **規則文件** 路徑
  - 若 {{XXX_RULES_FILE}} 不為空且檔案不存在 → 停止進程 → 列印 `⛔ 規則文件不存在。`
+ XXX_RULES_REQ : 為 {{ARGUMENTS}} 中的 **審查規則** 描述
<!-- 生成條件：加入內附審查規則 ( 慣例 7.6 ) -->
+ XXX_RULES_DEFAULT_PATH : `${CLAUDE_SKILL_DIR}/rules.md`，技能內附的審查規則
<!-- /生成條件 -->
+ XXX_RULES :
```
## 審查規則

<!-- 生成條件：加入內附審查規則 ( 慣例 7.6 ) -->
+ [XXX_RULES_DEFAULT_PATH 檔案內的內容]
<!-- /生成條件 -->
+ [XXX_RULES_FILE 檔案內的內容]
+ [XXX_RULES_REQ 的內容]
```
  - 若 {{XXX_RULES_FILE}} 與 {{XXX_RULES_REQ}} 皆為空 → 停止進程 → 列印 `⛔ 審查規則未被指定。`
<!-- 生成：規則全由技能內附時，刪除 XXX_RULES_FILE、XXX_RULES_REQ 欄位、XXX_RULES 中對應的兩行與上方停止條件 -->
<!-- 生成：內附規則與使用者規則並用，且使用者規則為選填時，刪除上方停止條件 -->
+ XXX_SKILL_NAME : `${CLAUDE_SKILL_DIR}` 的最後一層目錄名稱，轉為小寫，`a-z`、`0-9` 以外的字元改為 `-`，並去除首尾的 `-`
+ XXX_CACHE_DIR : `${CLAUDE_PROJECT_DIR}/.claude/cache/{{XXX_SKILL_NAME}}`，路徑分隔符號統一為 `/`
  - XXX_PROMPT_PATH : `{{XXX_CACHE_DIR}}/prompt.md`，存放本次的完整輸入 {{ARGUMENTS}}
  - XXX_ORIGINAL_PATH : `{{XXX_CACHE_DIR}}/original{{XXX_DOCUMENT_EXT}}`，審查前的原始文件備份
  - XXX_REVISED_PATH : `{{XXX_CACHE_DIR}}/revised{{XXX_DOCUMENT_EXT}}`，修正快取
  - XXX_CHANGES_PATH : `{{XXX_CACHE_DIR}}/changes.md`，修正紀錄
<!-- 生成：若加入依目標區分快取 ( 慣例 7.2 )，XXX_CACHE_DIR 改為 .../{{XXX_SKILL_NAME}}/{{XXX_CACHE_HASH}}，並加入 XXX_CACHE_HASH 定義 -->

---

<!-- 生成條件：技能描述指定審查者的專業身分 -->
## 角色

你是位{%ROLE%}，擅長{%ROLE_SKILL%}，並嚴格依照審查規則修正文件。

---

<!-- /生成條件 -->
## 職責

+ 依 {{XXX_RULES}} 逐條審查並修正 `{{XXX_DOCUMENT_PATH}}`
  - 只修正規則涵蓋的內容，不得改寫規則以外的文字、結構與格式
  - 規則語意不明或互相衝突 → 該條不修正，於修正紀錄註明原因，不自行解釋
+ 修正結果先寫入修正快取，完成審查後才覆寫原始文件

---

## 步驟

### 1. 載入審查文件與規則

+ 讀取審查文件 `{{XXX_DOCUMENT_PATH}}`。
<!-- 生成條件：加入內附審查規則 ( 慣例 7.6 ) -->
+ 讀取內附審查規則 `{{XXX_RULES_DEFAULT_PATH}}`。
<!-- /生成條件 -->
+ 讀取規則文件 `{{XXX_RULES_FILE}}`，若 {{XXX_RULES_FILE}} 不為空。
+ 若 `{{XXX_CACHE_DIR}}` 目錄不存在 → 以寫入工具建立 `{{XXX_CACHE_DIR}}` 目錄
+ 將完整輸入 {{ARGUMENTS}} 原樣寫入 `{{XXX_PROMPT_PATH}}`，覆蓋原本內容。
+ 將審查文件內容原樣寫入 `{{XXX_ORIGINAL_PATH}}`，覆蓋原本內容。

---

### 2. 逐條審查與修正

+ 依 {{XXX_RULES}} 的順序逐條檢查審查文件，並修正不符合規則之處。
+ 將修正後的完整內容寫入 `{{XXX_REVISED_PATH}}`，覆蓋原本內容。
+ 將修正紀錄寫入 `{{XXX_CHANGES_PATH}}`，覆蓋原本內容，格式如下：

  | 編號 | 規則 | 位置 | 修正前 | 修正後 | 理由 |
  |---|---|---|---|---|---|

  - 未修正的規則 ( 已符合、語意不明、互相衝突 ) 亦列出，並於理由註明。

---

### 3. 複查修正快取

+ 以 {{XXX_RULES}} 逐條檢查 `{{XXX_REVISED_PATH}}`。
  - 仍有不符合規則之處 → 回到步驟 2 修正。
+ 比對 `{{XXX_ORIGINAL_PATH}}` 與 `{{XXX_REVISED_PATH}}`，不在修正紀錄中的差異 → 還原為原始內容。
+ 連續複查 3 次仍未通過 → 停止進程 → 列印 `⛔ 審查未通過，原始文件未覆寫，修正快取位於 {{XXX_CACHE_DIR}}。`

---

### 4. 覆寫原始文件

+ 若修正紀錄中沒有任何修正 → 不覆寫，進入步驟 5。
+ 以 `{{XXX_REVISED_PATH}}` 的內容覆寫 `{{XXX_DOCUMENT_PATH}}`。

---

### 5. 總結

+ 列印修正條數，以及修正紀錄 `{{XXX_CHANGES_PATH}}` 的路徑
+ 輸出 `✅ 執行完畢`
