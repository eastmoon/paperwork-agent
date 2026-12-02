## {%SKILL_TITLE%}

使用 `/{%SKILL_NAME%}`，{%SKILL_SUMMARY%}
<!-- 生成：SKILL_SUMMARY 與 description 的用途、時機一致 -->

```markdown
/{%SKILL_NAME%}
+ {%SUBJECT_LABEL%} : [{%SUBJECT_HINT%}]
+ 輸出目錄 : [指定產出檔案的目錄]
```

技能使用注意事項：

+ 檔案路徑以專案根目錄開始的相對路徑表示，例如 `doc/img`；`./` 開頭、`\` 分隔或專案內的絕對路徑，會自動正規化成同一格式。
<!-- 生成條件：disable-model-invocation 為 true -->
+ 此技能僅能由使用者以指令叫用，模型不會自行觸發。
<!-- /生成條件 -->
+ **{%SUBJECT_LABEL%}** 為必要資訊不可為空。
<!-- 生成：技能依對話內容執行時，說明可直接於對話中提供描述 -->
+ **輸出目錄** {%OUTPUT_DIR_NOTE%}
<!-- 生成：例：為必要資訊不可為空；或未提供時使用預設目錄 -->
+ 產出內容依以下原則：
  - {%PRINCIPLE_SUMMARY%}
+ 輸出格式：{%OUTPUT_FORMAT%}
<!-- 生成條件：加入參考內容 ( 慣例 7.7 ) -->
+ 參考內容位於技能目錄：
  - `references/{%GUIDE_FILE%}`：{%GUIDE_PURPOSE%}
<!-- /生成條件 -->
<!-- 生成條件：SKILL_CACHE_MODE 為加入 -->
+ 快取目錄 `.claude/cache/{%SKILL_NAME%}/`：`prompt.md` 原樣保存本次呼叫技能的完整輸入，每次執行覆寫。
<!-- /生成條件 -->

## 範例

```
{%EXAMPLE%}
```
