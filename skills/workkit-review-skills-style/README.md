## 技能樣式審查

使用 `/workkit-review-skills-style`，依技能樣式規則審查並修正指定技能的提示詞文件

```markdown
/workkit-review-skills-style
+ 目標技能 : [指定技能目錄與 SKILL.md 檔案名稱]
```

技能使用注意事項：

+ 檔案路徑以專案根目錄開始的相對路徑表示，例如 `skills/workkit-research/SKILL.md`；`./` 開頭、`\` 分隔或專案內的絕對路徑，會自動正規化成同一格式。
+ **目標技能** 為必要資訊不可為空，且檔案必須存在；只輸入一個路徑時，該路徑即為 **目標技能**。
+ 審查規則位於技能目錄的 `rules.md`：
  - R1 步驟順序數字：步驟編號連續遞增，細則編號與所屬步驟一致，引用編號的文字一併更新
  - R2 章節間隔：`##` 章節之間與各步驟之間以 `---` 分隔
+ 只修正規則涵蓋的內容；規則語意不明或互相衝突時不修正，並記錄於修正紀錄。
+ 完成審查後覆寫 **目標技能**；沒有任何修正時不覆寫。
+ 快取目錄 `.claude/cache/workkit-review-skills-style/`，每次執行覆寫，只保留最近一次：
  - `prompt.md`：本次呼叫技能的完整輸入
  - `original.<副檔名>`：審查前的原始文件備份，可用於還原
  - `revised.<副檔名>`：修正快取
  - `changes.md`：修正紀錄

## 範例

```
/workkit-review-skills-style
+ 目標技能 : `skills/workkit-research/SKILL.md`
```
