# Research : 程式語言原理-語言類型
<!--
# Research information

+ prompt path : .claude/cache/workkit-research/390c0acf8929dc913fb4cf7d6a908708/prompt.md
+ verify program path : 不適用 ( 未指定程式語言，未產生驗證範例程式 )
-->

## 程式語言類型

依調研描述，程式語言原理中的程式語言可依 **計算模型 ( Computational Model )** 分為三種類型：

| 類型 | 常見英文名稱 | 計算模型 | 程式的本質 | 代表語言 |
| --- | --- | --- | --- | --- |
| 變數型程式語言 | Imperative Language ( 命令式 / 程序式 ) | 馮紐曼架構 ( 記憶體 + 指令循序執行 ) | 以指令改變變數狀態 | Fortran、C、Pascal |
| 函數型程式語言 | Functional Language ( 函數式 ) | λ 演算 ( Lambda Calculus ) | 函數的定義與應用 | Lisp、Scheme、ML、Haskell |
| 邏輯型程式語言 | Logic Language ( 邏輯式 / 宣告式 ) | 一階謂詞邏輯 ( Horn 子句 ) | 事實與規則的宣告，由推理引擎求解 | Prolog |

判別三者的核心問題為「**程式如何描述計算**」：

+ 變數型：描述「**如何做**」，逐步修改記憶體中的變數。
+ 函數型：描述「**要計算什麼函數**」，以函數組合求值，不修改狀態。
+ 邏輯型：描述「**什麼是真的**」，由系統自動推導答案。

三種類型的核心特性比較：

| 比較面向 | 變數型 | 函數型 | 邏輯型 |
| --- | --- | --- | --- |
| 基本概念 | 賦值 ( Assignment ) | 數學函數 ( Function ) | 關係 ( Relation ) |
| 程式基本單位 | 敘述 ( Statement ) | 運算式 ( Expression ) 與函數定義 | 子句 ( Clause )：事實與規則 |
| 狀態 | 可變變數，以賦值覆寫 | 名稱綁定後不再改變 | 邏輯變數，由合一綁定，回溯時解除 |
| 重複執行 | 迴圈 ( for / while ) | 遞迴、高階函數 ( map / fold ) | 遞迴規則與回溯 |
| 執行順序由誰決定 | 程式設計者逐步指定 | 由函數間的相依關係決定 | 推理引擎的搜尋策略決定 |

補充：

+ Sebesta《Concepts of Programming Languages》另將 **物件導向 ( Object-Oriented )** 列為第四類。但 Sebesta 本人亦認為在命令式語言上加入物件導向支援所需的工作不多，C++、Java 等物件導向語言本質上仍屬命令式；依計算模型歸類時仍屬變數型，因此本文依調研描述採三種類型。
+ 多數實用語言同時具備多種類型的特性 ( 如 Lisp 含賦值、Python 支援高階函數 )。本文的分類指的是語言 **以哪種計算模型為主**，而非互斥的嚴格邊界。

### 文獻

+ [Notes on Chapter 1 of Sebesta's "Programming Languages"](https://www.cs.scranton.edu/~mccloske/courses/cmps344/sebesta_chap1.html)
+ [Concepts Of Programming Languages ( Sebesta )](https://www.ime.usp.br/~alvaroma/ucsp/proglang/book.pdf)

### I. 變數型程式語言 ( Imperative Language )

以 **變數** 為核心，模擬馮紐曼 ( von Neumann ) 架構的電腦運作方式。

+ **變數即記憶體儲存格**：變數是記憶體位置的抽象，具有名稱、位址、型別與值。
+ **賦值敘述為核心操作**：程式透過賦值 ( Assignment ) 反覆改變變數的值，程式狀態即所有變數的當前值。賦值屬於破壞性更新，新值會覆寫該記憶體位置原本的值。
+ **循序執行與流程控制**：指令依序執行，並以選擇 ( if ) 與迭代 ( for / while ) 控制流程；重複執行以迴圈為主。
+ **具副作用**：同一運算式在不同時間可能得到不同結果，因其取決於執行當下的狀態。
+ **語言構造與硬體的對應**：

  | 語言構造 | 對應的硬體運作 |
  | --- | --- |
  | 變數 | 記憶體儲存格 |
  | 控制敘述 ( if、迴圈 ) | 測試與跳躍指令 |
  | 賦值敘述 | 擷取 ( fetch ) 與儲存 ( store ) 指令 |
  | 運算式 | 記憶體存取與算術指令 |

+ 理由：稱為「變數型」是因為此類語言的設計直接對應硬體——記憶體存放資料與指令，CPU 逐一取出指令執行，變數與賦值即為記憶體與資料搬移的抽象。Backus 指出賦值敘述正是程式語言層面的「馮紐曼瓶頸」，使程式設計受限於逐字 ( word-at-a-time ) 的思考方式，並把程式切分為「運算式」與「敘述」兩個世界：前者具良好的代數性質，後者則缺乏。
+ 代表語言：Fortran、COBOL、Pascal、C。

#### 文獻

+ [General Features of Imperative Languages | Springer Nature Link](https://link.springer.com/chapter/10.1007/978-1-4471-6368-8_3)
+ [Can programming be liberated from the von Neumann style? ( Backus, 1978 )](https://dl.acm.org/doi/10.1145/359576.359579)
+ [Von Neumann programming languages - Wikipedia](https://en.wikipedia.org/wiki/Von_Neumann_programming_languages)

### II. 函數型程式語言 ( Functional Language )

以 **數學函數** 為核心，將計算視為函數的求值。

+ **理論基礎為 λ 演算**：源自 1930 年代 Church 提出的 λ 演算，用以研究函數定義、函數應用與遞迴。λ 演算中的 β 化簡 ( β-reduction ) 即對應「將函數套用到參數」的計算步驟。
+ **無可變狀態**：避免賦值與可變資料，名稱一經綁定其值即不再改變。
+ **參照透明性 ( Referential Transparency )**：相同環境下，相同運算式永遠得到相同結果，可直接以結果替換運算式，因此可用等式推理 ( Equational Reasoning ) 分析程式。
+ **函數為一級公民**：函數可作為參數傳入、作為回傳值，並可組合成高階函數。
+ **以遞迴與高階函數取代迴圈**：因無可變變數，重複計算以遞迴表達，或以 map、fold 等高階函數處理資料集合。
+ 理由：Lisp 雖被視為函數型語言，但含 `setq` 等賦值功能而破壞參照透明性；Haskell 則為純函數型語言。判斷依據在於語言是否以函數應用為主要計算方式。
+ 代表語言：Lisp、Scheme、ML、Haskell。

#### 文獻

+ [Conception, Evolution, and Application of Functional Programming Languages ( Hudak )](https://ccrma.stanford.edu/~jos/pdf/FunctionalProgramming-p359-hudak.pdf)
+ [11. Functional Programming — Programming Languages documentation](http://web.sfc.keio.ac.jp/~hattori/prog-theory/en/functional.html)
+ [Comparative Studies of Programming Languages; Course Lecture Notes](https://arxiv.org/pdf/1007.2123)
+ [Functional programming - HaskellWiki](https://wiki.haskell.org/Functional_programming)

### III. 邏輯型程式語言 ( Logic Language )

以 **形式邏輯** 為核心，程式為事實與規則的集合，由系統推導出答案。

+ **理論基礎為一階謂詞邏輯**：程式敘述以 Horn 子句表示，即至多一個正文字 ( 頭部 ) 與零或多個負文字 ( 本體 ) 的邏輯式。事實如 `man(socrates).`，規則如 `mortal(X) :- man(X).`。
+ **宣告而非指令**：程式設計者只描述問題的事實 ( Fact ) 與規則 ( Rule )，不指定求解步驟。
+ **演算法 = 邏輯 + 控制**：Kowalski 將演算法拆為 **邏輯成分** ( 描述解題所需的知識，決定程式的意義 ) 與 **控制成分** ( 決定如何運用這些知識，主要影響效率 )。邏輯型語言讓程式設計者專注於邏輯成分，控制成分則交由推理引擎負責。
+ **歸結 ( Resolution )**：推理引擎以歸結法由已知子句推導新子句，以證明查詢 ( Query ) 是否成立。Prolog 採用的是 SLD 歸結 ( Selective Linear Definite clause resolution )，對 Horn 子句具健全性 ( Sound ) 與反駁完備性 ( Refutation Complete )。
+ **合一 ( Unification )**：透過變數代換使兩個項 ( Term ) 相符，以決定規則能否套用並求得變數的值；最一般合一子 ( Most General Unifier ) 在變數重新命名的意義下唯一。
+ 理由：邏輯型語言屬宣告式 ( Declarative ) 語言，執行順序由推理引擎決定；Prolog 以深度優先搜尋與回溯 ( Backtracking ) 實作 SLD 歸結，並依子句由上而下、目標由左而右的固定順序選擇。此固定策略使 Prolog 並非對所有查詢都完備 ( 例如左遞迴規則可能陷入無窮搜尋 )，且實作上為效率通常省略出現檢查 ( Occurs Check )，因此實務上程式設計者仍需留意子句順序。
+ 代表語言：Prolog。

#### 文獻

+ [Logic Programming and Prolog](https://www.cs.nmsu.edu/~epontell/adventure/node9.html)
+ [Computation in Predicate Logic](https://www.cs.rochester.edu/u/nelson/courses/csc_173/predlogic/computation.html)
+ [Chapter 16: Logic Programming ( SFU )](https://www2.cs.sfu.ca/CourseCentral/383/dma/notes/lecture_nov3.pdf)
+ [Algorithm = Logic + Control ( Kowalski, 1979 )](https://dl.acm.org/doi/10.1145/359131.359136)
+ [SLD resolution - Wikipedia](https://en.wikipedia.org/wiki/SLD_resolution)

## Governance

+ 修訂程序：新增或移除語言類型、調整類型定義時，須更新本文件並於版本紀錄說明差異與理由；類型範圍以調研描述列出的三種為限，不自行擴充。
+ 版本控制政策：採語意版本控制；類型分類方式不相容變更為主要版本，新增類型、章節或大幅補充指導內容為次要版本，措辭與錯字修正為補丁版本。
+ 合規性審查：引用或採用本文件前須確認：
  - 類型依計算模型歸類，且明白分類為「以何者為主」而非互斥邊界。
  - 各類型的描述皆有文獻來源，且文獻連結仍可存取。
  - 代表語言的歸類與文獻一致。
+ 變更紀錄：
  - 1.1.0 ( 2026-11-29 )：依新版樣板加入研究資訊註釋；新增三種類型的核心特性比較表與多範式補充說明；變數型補充語言構造與硬體對應表及 Backus 對運算式與敘述的區分；函數型補充 β 化簡與高階函數取代迴圈；邏輯型補充 Kowalski「演算法 = 邏輯 + 控制」、SLD 歸結與 Prolog 搜尋策略的限制；各章節新增對應文獻。
  - 1.0.0 ( 2026-09-26 )：首次產出，定義變數型、函數型、邏輯型三種類型。

**Version**: 1.1.0 | **Ratified**: 2026-09-26 | **Last Amended**: 2026-11-29
