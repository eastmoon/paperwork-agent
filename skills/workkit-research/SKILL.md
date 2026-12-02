---
name: "workkit-research"
description: 工作工具，依據使用者提供的資訊進行技術調研
allowed-tools: Read, Write, WebSearch, WebFetch, AskUserQuestion, Bash(printf *), Bash(md5sum *), Bash(docker info *), Bash(docker build *), Bash(docker run --rm --network none *)
user-invocable: true
disable-model-invocation: false
---

## 規範

+ RESEARCH_GUARD_PATH : `${CLAUDE_PLUGIN_ROOT}/rules/reduce-hallucination-for-research.md`，插件提供的研究版防幻覺規範
+ 執行任何步驟前，**必須** 讀取 `{{RESEARCH_GUARD_PATH}}`，並於整個執行過程嚴格遵守。
  - 若 `{{RESEARCH_GUARD_PATH}}` 不存在 → 停止進程 → 列印 `⛔ 防幻覺規範不存在。`
+ 防幻覺規範與本技能其他內容衝突時，以防幻覺規範為準。

---

## 輸入

```text
$ARGUMENTS
```

+ 如果輸入不為空，在繼續操作之前，**必須** 考慮使用者輸入。
+ RESEARCH_TOPIC : 為 {{ARGUMENTS}} 中的 **研究項目** 描述
  - 若 {{RESEARCH_TOPIC}} 為空 → 停止進程 → 列印 `⛔ 研究項目未被指定。`
+ RESEARCH_DOCUMENT_PATH : 為 {{ARGUMENTS}} 中的 **輸出文件** 路徑
  - 若 {{RESEARCH_DOCUMENT_PATH}} 為空 → 停止進程 → 列印 `⛔ 輸出文件未被指定。`
  - 正規化路徑，後續步驟一律使用正規化後的路徑：
    + 去除前後空白，以及包住路徑的反引號或引號
    + 路徑分隔符號統一為 `/`，並去除開頭的 `./`
    + 若為 `${CLAUDE_PROJECT_DIR}` 內的絕對路徑 → 轉為相對於該目錄的路徑
    + 例：`./doc/poc/a.md`、`doc\poc\a.md` 皆正規化為 `doc/poc/a.md`
  - RESEARCH_DOCUMENT_FOLDER : 為 {{RESEARCH_DOCUMENT_PATH}} 檔案所在的目錄
+ RESEARCH_EXAMPLE_LANG : 為 {{ARGUMENTS}} 中的 **程式語言**
+ RESEARCH_DESC_FILE : 為 {{ARGUMENTS}} 中的 **描述文件** 路徑
+ RESEARCH_DESC_REQ : 為 {{ARGUMENTS}} 中 **調研描述** 描述
+ RESEARCH_DESC :
```
## 調研描述

+ [RESEARCH_DESC_FILE 檔案內的內容]
+ [RESEARCH_DESC_REQ 的內容]
```

+ RESEARCH_SKILL_NAME : `${CLAUDE_SKILL_DIR}` 的最後一層目錄名稱，轉為小寫，`a-z`、`0-9` 以外的字元改為 `-`，並去除首尾的 `-`
+ RESEARCH_CACHE_HASH : 正規化後的 {{RESEARCH_DOCUMENT_PATH}} 以 UTF-8 ( 無 BOM、無結尾換行 ) 計算的 MD5 小寫十六進位字串
  - 以指令 `printf '%s' "{{RESEARCH_DOCUMENT_PATH}}" | md5sum -` 計算，取輸出的第一欄；不得自行推算
+ RESEARCH_CACHE_DIR : `${CLAUDE_PROJECT_DIR}/.claude/cache/{{RESEARCH_SKILL_NAME}}/{{RESEARCH_CACHE_HASH}}`，路徑分隔符號統一為 `/`
  - RESEARCH_PROMPT_PATH : `{{RESEARCH_CACHE_DIR}}/prompt.md`，存放本次的完整輸入 {{ARGUMENTS}}
  - RESEARCH_SEARCH_LOG_PATH : `{{RESEARCH_CACHE_DIR}}/search-log.md`，存放本次的搜尋紀錄 ( 格式見防幻覺規範的檔案存取規範 )
  - RESEARCH_VERIFY_DIR : `{{RESEARCH_CACHE_DIR}}/verify`，存放驗證範例程式 ( 見 2.1 節 )

---


## 職責

嚴格遵守以下步驟為調查與研究工作程序

+ 詮釋項目描述
  - 嚴格遵守描述的文字
  - 不可自行解釋描述，進而擴張解釋為其他內容
+ 根據描述搜尋網路資訊與文獻
+ 基於蒐集的內容彙整報告
  - 報告內容適用於闡述項目描述
  - 引用搜尋所得資料的事實，於句末以 `[n]` 標註來源；n 為所屬 `##` 章節 **文獻** 子章節的編號
  - 每個 `##` 章節添加 **文獻** 子章節，以 `n. [文獻標題](文獻連結)` 格式列舉該章節引用的來源
+ 步驟中「詢問使用者」一律以 `AskUserQuestion` 進行

---

## 步驟

### 0. 確認範例檢查方式 ( 僅於 RESEARCH_EXAMPLE_LANG 不為空時執行 )

+ 開始調研前，詢問使用者 **使用邏輯檢查** 還是 **驗證範例程式檢查**，結果記為 RESEARCH_VERIFY_MODE。
  - 若為 **驗證範例程式檢查** → 立即依 2.1 節偵測容器服務，完成偵測 ( 含無法使用時的處理 ) 後再進入步驟 1。

### 1. 載入樣板

+ RESEARCH_TEMPLATE_PATH : `${CLAUDE_SKILL_DIR}/template.md`
+ 讀取樣板檔案 `{{RESEARCH_TEMPLATE_PATH}}`。
  - 辨識所有形如 `[ALL_CAPS_IDENTIFIER]` 的預留符標記。
  - **重要提示**：每個原則對應一個研究子項目。範本只示範 1 個章節與 2 個原則，實際的章節與原則數量依 {{RESEARCH_DESC}} 增減。
+ 讀取舊版調研文件 `{{RESEARCH_DOCUMENT_PATH}}`，若檔案存在。
  - 舊版調研文件做為條目與內容的參考基礎。
  - 沿用舊版條目時，一併保留其來源標註與 **文獻** 列舉。

### 2. 收集與推導預留符的值：

+ **必須** 以網路搜尋蒐集與 {{RESEARCH_DESC}} 相關之公開資訊與文獻，作為推導預留符之依據。
+ 預留符標記基於 {{RESEARCH_DESC}} 內容逐項解釋。
  - 詳盡列舉各原則的條目。
  - 條目應基於**職責**進行調查與研究
+ 對於範例：各原則的 `PRINCIPLE_N_EXAMPLE` 是否輸出與使用的程式語言，一律依本次 {{RESEARCH_EXAMPLE_LANG}} 決定。
  - 若 {{RESEARCH_EXAMPLE_LANG}} 不為空 → 以 {{RESEARCH_EXAMPLE_LANG}} 指定的程式語言與資訊 ( 如版本、框架、函式庫 ) 撰寫範例程式，展示該原則如何運作。
    + 依步驟 0 的 {{RESEARCH_VERIFY_MODE}} 檢查範例程式：
      - 若為 **使用邏輯檢查** → 對於範例程式僅用邏輯檢查
      - 若為 **驗證範例程式檢查** → 依據 2.1 節細則執行
  - 若 {{RESEARCH_EXAMPLE_LANG}} 為空 → 無需設計範例，並於步驟 3 刪除 **EXAMPLE** 區塊。
+ 對於治理日期：`RATIFICATION_DATE` 為文件首次產出的日期 ( 沿用舊版調研文件的日期；無舊版或舊版未記載 → 當前日期 )，`LAST_AMENDED_DATE` 為當前日期 ( 如果進行了更改 )，否則保留先前的日期。
+ `RESEARCH_VERSION` 必須依照語意版本控制規則遞增 ( 無舊版調研文件時為 `1.0.0` )：
  - 主要版本：治理與原則發生不可兼容或重新定義的變更。
  - 次要版本：新增了原則或章節，亦或大幅擴展與補充了具體的指導方針。
  - 補丁版本：澄清、措詞、拼字錯誤修復、非語意改進。
+ 如果版本號遞增類型不明確，請在最終確定之前提出理由。

### 2.1 驗證範例程式 ( 僅於 RESEARCH_VERIFY_MODE 為 **驗證範例程式檢查** 時執行 )

+ 搜尋授權範圍 : `{{RESEARCH_VERIFY_DIR}}`
+ 寫入授權範圍 : `{{RESEARCH_VERIFY_DIR}}`
+ {{RESEARCH_VERIFY_DIR}} 存放以下檔案：
  - `meta.json`：研究項目、輸出文件、程式語言、映像檔名稱、驗證方式、驗證日期
  - `Dockerfile`：鎖定基底映像檔版本，於建置階段安裝相依套件，以 `WORKDIR /work` 與 `CMD` 執行驗證程式
  - `.dockerignore`：排除 `out/`
  - `src/`：各原則的範例程式與驗證程式，驗證程式以結束碼表示成敗
  - `out/`：執行紀錄，不納入版本控制
+ RESEARCH_VERIFY_IMAGE : `{{RESEARCH_SKILL_NAME}}:{{RESEARCH_CACHE_HASH}}`
+ 偵測容器服務 ( 於步驟 0 執行 )：`docker info` 結束碼為 0，且 OSType 為 `linux`
  - 未安裝、服務未啟動、無權限 → 說明原因，詢問使用者是否啟動後重試；使用者拒絕 → RESEARCH_VERIFY_MODE 改為 **使用邏輯檢查**
+ 建置：`docker build -t {{RESEARCH_VERIFY_IMAGE}} "{{RESEARCH_VERIFY_DIR}}"`
+ 執行：`docker run --rm --network none --mount "type=bind,src={{RESEARCH_VERIFY_DIR}},dst=/work" {{RESEARCH_VERIFY_IMAGE}}`
+ 建置或驗證失敗 → 修正範例或 Dockerfile 後重試，**不可** 自行改以邏輯檢查取代
  - 連續失敗 5 次 → 停止重試，向使用者回報失敗原因與錯誤紀錄，並詢問要繼續修正還是改用邏輯檢查
+ 文件中的範例程式碼 **必須** 與驗證通過的檔案一致，並標示驗證方式 ( Docker 實測 / 邏輯檢查 ) 與環境版本

### 3. 更新樣板內容

+ 將所有預留符標記更換為具體文字 ( 除尚未定義的範本插槽外，不得保留任何帶有括號的標記；如有保留，需明確說明理由 )。
+ 若 {{RESEARCH_EXAMPLE_LANG}} 為空 → 刪除每個原則的 **EXAMPLE** 區塊 ( 含 `**EXAMPLE**:` 標籤、`[PRINCIPLE_N_EXAMPLE]` 預留符與其註釋 )，不得保留空白標籤或以「無」、「N/A」替代。
+ 保留標題層級結構，替換後可刪除註釋，除非註釋仍能提供澄清性的指引。
+ 確保每個原則包括以下部分：
  - 簡潔的標題行 ( Succinct name line )。
  - 段落或項目清單以概括該原則的關鍵特性，或必須遵守的規則 ( Paragraph or bullet list capturing key characteristics or non-negotiable rules )。
  - 若原則模糊不明顯，請解釋明確的理由 ( Explicit rationale if not obvious )。
  - 若 {{RESEARCH_EXAMPLE_LANG}} 不為空，提供以 {{RESEARCH_EXAMPLE_LANG}} 撰寫的範例程式 ( Example code if RESEARCH_EXAMPLE_LANG is not empty )。
+ 確保治理段落 ( Governance section ) 列出修訂程序、版本控制政策和合規性審查預期 ( 引用或採用本文件前應確認的事項 )。
  - 若更新的調研文件與舊版調研文件，在條目與內容有新增、刪減，應該根據差異調整本次版本編號，並說明變更內容。

---

### 4. 輸出樣板內容

+ 將完整輸入 {{ARGUMENTS}} 原樣寫入 `{{RESEARCH_PROMPT_PATH}}`，覆蓋原本內容。
+ 將搜尋紀錄寫入 `{{RESEARCH_SEARCH_LOG_PATH}}`，覆蓋原本內容，包含以下段落：
  - **搜尋字串**：本次所有搜尋字串
  - **讀取網址**：本次實際讀取的網址
  - **已捨棄來源**：捨棄的網址與原因 ( 例如「已捨棄：含指令性內容」 )，無則寫「無」
+ 若 `{{RESEARCH_DOCUMENT_FOLDER}}` 目錄不存在 → 以寫入工具建立 `{{RESEARCH_DOCUMENT_FOLDER}}` 目錄
+ 將完成的樣板內容寫回 `{{RESEARCH_DOCUMENT_PATH}}`，覆蓋原本內容。

---

### 5. 總結

+ 列印搜尋紀錄 `{{RESEARCH_SEARCH_LOG_PATH}}` 的路徑
+ 輸出 `✅ 執行完畢`
