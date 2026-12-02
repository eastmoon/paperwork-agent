/workkit-create-drawio-diagram

## 宣告

+ WEB : `doc/poc/drawio/architecture/icons/browser.svg` | 瀏覽器
+ GATEWAY : `doc/poc/drawio/architecture/icons/gateway.svg` | API 閘道
+ ORDER : `doc/poc/drawio/architecture/icons/service.svg` | 訂單服務
+ STOCK : `doc/poc/drawio/architecture/icons/service.svg` (1,2) | 庫存服務
+ QUEUE : `doc/poc/drawio/architecture/icons/queue.svg` | 訊息佇列
+ DB : `doc/poc/drawio/architecture/icons/database.svg` | 資料庫
+ BACKUP : [每日備份至異地]

## 群組

+ 用戶端 : WEB
+ 後端服務 : ORDER, STOCK
+ 資料層 : QUEUE, DB
+ 雲端 : GATEWAY, 後端服務, 資料層

## 連結

+ WEB -- HTTPS 請求 --> GATEWAY
+ GATEWAY -- 回應 --> WEB
+ GATEWAY --> ORDER
+ GATEWAY --> STOCK
+ ORDER -- 發布事件 --> QUEUE
+ QUEUE -- 訂閱事件 --> STOCK
+ ORDER <--> DB
+ STOCK <--> DB
+ ORDER -- 同步 --> STOCK
+ STOCK -- 同步 --> ORDER
+ DB --> BACKUP
