## {%SKILL_TITLE%}

使用 `/{%SKILL_NAME%}`，{%SKILL_SUMMARY%}
<!-- 生成：SKILL_SUMMARY 與 description 的用途、時機一致 -->

```markdown
/{%SKILL_NAME%}
+ {%TOPIC_LABEL%} : [{%TOPIC_HINT%}]
+ {%DESC_LABEL%} : [{%DESC_HINT%}]
+ 描述文件 : [指定檔案目錄與描述檔案名稱]
+ 輸出文件 : [指定檔案目錄與檔案名稱]
```

技能使用注意事項：

+ 檔案路徑以專案根目錄開始的相對路徑表示，例如 `doc/a.md`；`./` 開頭、`\` 分隔或專案內的絕對路徑，會自動正規化成同一格式。
<!-- 生成條件：disable-model-invocation 為 true -->
+ 此技能僅能由使用者以指令叫用，模型不會自行觸發。
<!-- /生成條件 -->
+ **{%TOPIC_LABEL%}** 為必要資訊不可為空。
+ **{%DESC_LABEL%}** 與 **描述文件** 會互相疊加。
+ **輸出文件** 為必要資訊不可為空；檔案已存在時，以舊版內容為參考基礎並覆寫。
<!-- 生成條件：SKILL_CACHE_MODE 為加入 -->
+ 快取目錄 `.claude/cache/{%SKILL_NAME%}/`：`prompt.md` 原樣保存本次呼叫技能的完整輸入，每次執行覆寫。
<!-- /生成條件 -->

## 範例

```
{%EXAMPLE%}
```
