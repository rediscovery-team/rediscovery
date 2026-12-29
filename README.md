# 健運動（Rediscovery）｜生活升級

把人生變成一場升級遊戲：每天完成任務、累積 XP、提升五大屬性，走完 66 天挑戰。

## 第一輪已完成（核心循環）

- 登入：Google、Email／密碼（Firebase Auth）
- 覺醒流程：系統通知 → 玩家名稱與徽章 → 能力檢測問卷（決定初始屬性）→ 挑選每日任務
- 首頁角色卡：等級、XP 進度、五大屬性（自信／專注／紀律／力量／智慧）、獵人等級 E→S
- 每日任務：待辦／完成／已跳過、部分完成、數量型任務（例如 0.25 / 3 公里）、新增／編輯／移除
- 打勾就算：完成任務的當下就拿到 XP 和屬性（取消打勾會收回），全數完成另加 50 XP；不用再按「結算今日」
- 每日 24:00 結算紀錄：GitHub Actions 每天台北 00:05 跑 `scripts/close-days.ts`（`.github/workflows/close-days.yml`），把前一天記成已結算（連續天數、任務連續紀錄、沒做的標成休息），不重複加 XP、不扣分；打開 App 時也會補結算。每天第一次打開會顯示一次「昨天的紀錄」（不管是後台還是 App 結算的）
- 連續紀錄：每個任務依「每週次數」計算 streak；整體連續天數
- 第 N 天 / 66、前後日切換（過去的日子只能查看）
- 其他分頁先顯示「尚未開放」

## 第二輪（洞察＋工具一）

- 洞察：66 天旅程與 8 個章節、每日／每週完成率圖（週／月／全部）、已完成任務／活躍天數／日均任務、各習慣完成率、第 1 天 vs 現在的屬性
- 鍛煉追蹤：推／拉／腿快速開始、40 個動作的動作庫（可自訂）、組數／次數／重量、訓練計時、組間休息 60 秒、訓練量、「在別處練過了」；完成給力量 XP
- 專注計時器：15／30／45／60／自訂、背景音（雨聲／低頻／白噪音，由瀏覽器即時產生）、專注鎖定（全螢幕＋記錄離開次數）、休息計時；每分鐘 1 XP
- 日記：每日提問、5 種心情、時間線；每天一次 +25 XP
- 工具完成後，名稱相符的今日任務會自動打勾（例如寫完日記 →「寫日記」）

## 第三輪（MVP 補完）

- 任務卡：原創線條插圖；右滑完成、左滑「部分完成／跳過」
- 段位晉升演出、成就解鎖動畫
- 設定：玩家名稱、5 種主題色（系統藍／暗影紫／赤焰紅／翠綠／黃金）、每日提醒、重看新手導覽
- 新手導覽（7 步）
- 日記：照片（自動壓縮）與 30 秒語音，存在 `users/{uid}/journalMedia/{date}`

## 第四輪（V1.1）

- 不扣分：懲罰任務已取消（2026-12-14），沒完成也不會扣 XP
- 洞察：職業判定（依屬性分布，15 種職業）、系統建議（完成率太低建議減量、太高建議加量、缺少的屬性建議新增任務，一鍵套用）、習慣第 1 週 vs 最近 7 次
- 呼吸練習：4-8、4-7-8、方框、協調呼吸，動畫圓圈＋震動提示
- 冥想：4 段原創引導（呼吸覺察、身體掃描、睡前放鬆、感恩），手機內建語音朗讀＋字幕、±15 秒、背景音
- 卡路里：目標設定（Mifflin-St Jeor）、每日熱量與 P/C/F、四餐紀錄、24 種常見食物＋自行輸入
- 健康資訊短文（2026-12-24）：營養 2、心理 1、運動知識 3、信仰探索 1 篇（`src/articles/`），給長輩自己看：用「你」說話、2–3 分鐘、最後一件今天就能做的事、附來源；**還沒有專業人員審稿**，審完在文章填 `reviewedBy`
- 健康資訊庫：營養／心理／運動知識／長照知識／信仰探索 5 個分類（`src/library.ts`）。文章用說故事的方式寫，下方可附「想知道更多」資料連結和 YouTube 短影片；文章設 `draft: true` 就不會出現在 App 裡；可放朗讀音檔（`public/audio/`，`audio.src`）。心理已有 8 篇草稿（含照顧者與失智，`src/articles/mind.ts`），運動 1 篇（`exercise.ts`）、營養 3 篇（`nutrition.ts`）草稿待審稿。長照知識已上架「1966」，另有丹麥、荷蘭、日本、德國 5 篇草稿（`src/articles/care.ts`）
- 好友：6 碼好友代碼、邀請連結 `?invite=代碼`、好友個人頁、雙人連續打卡、戳一下（每天每位一次）、解除好友
- 動態牆：發文、4 種表情回應、留言、檢舉、封鎖；結算後可「分享到動態」
- 月賽季：每月一季，依本季 XP 分青銅／白銀／黃金／鑽石／大師組，月初自動結算晉降級；排行榜（好友／同組／全部）
- 賽季獎勵與商店（V2 提前做）：魔晶石（結算每 10 XP 1 顆、成就 10–80 顆）兌換頭像外框、桌布、主題色；賽季獎勵外框與晉級桌布
- 訊息中心：成就解鎖、賽季結算、加好友、戳一下、動態回應

### 本機用模擬器測試

```bash
firebase emulators:start --only auth,firestore   # 需要在 firebase.json 加 emulators 設定，或用 --config
VITE_EMULATOR=1 npm run dev
```

## 介面風格（中二版／Old school）

- 預設 **Old school**（長輩友善：淺色暖底、內文 19px 起、按鈕 48–56px、不發光），登入頁不給選；新玩家的 `theme: 'elder'` 在完成覺醒時存進雲端
- **中二版已拿掉（2026-12-14）**：所有人一律長輩版（Old school），舊帳號打開時也自動改成長輩版（非動物頭像換成小貓），設定裡不再有切換
- 樣式在 `src/elder.css`（`html[data-theme='elder']`）
- Old school 的遊戲內容在 `src/elder.ts`（`isElder()` 判斷）：
  - 用語：XP → 活力值、每日任務 → 今天的活動、跳過 → 今天休息
  - 長輩五力（對應國健署「長者量六力」的行動、認知、營養、心情等面向）：行動／動腦／作息／心情／交流，沿用原本五個屬性欄位，只換名稱與顏色
  - 7 個長輩活動：運動 10 分鐘（散步、健康操、坐站、單腳站都算）、伸展（放鬆）5 分鐘、本週挑戰、喝水 6–8 杯（一杯為 300ml）、蛋豆魚肉（一天吃到 2 份就打勾）、動腦 15 分鐘、曬太陽 15 分鐘
  - 第一次使用 7 項都先勾好：前 3 項是固定活動，後 4 項可以取消
  - 首頁簡化（2026-12-25）：不分頁籤，還沒做的在上、做完的在下；卡片只留打勾，「做了一點／今天休息／修改」收進「更多」；最下面有「新增活動」「看昨天的紀錄」。畫面和推播都用白話，不出現系統、任務、賽季、降級；成就名稱用 `elder` 欄位（`src/achievements.ts`）
  - 健康資訊分類：運動知識、營養、心理、長照（順序與提醒、專線在 `src/library.ts` 的 `CATEGORIES`；`hideWhenEmpty` 的分類沒有文章就不顯示）
  - 回饋問卷（`src/feedback.ts`）：記錄滿 3 天主動問，按「下次再說」過 4 天再問，最多 3 次
  - 長輩版第一次使用問卷、3 步使用說明、首頁問候卡（今天完成幾項、等級、連續天數）
  - 不懲罰：不出懲罰任務、不扣活力值；不比賽：底部 今天／紀錄／教練／我的（我的＝英雄榜與獎章＋我的成就；英雄榜是每月運動排行榜，下面是夥伴名單），隱藏商店、好友、職業。沒有商店，所以每月 1 日拿到的組別外框會自動換到頭像上
  - 頭像：6 款原創 2D 溫馨動物（`public/avatars/*.svg`，id `e-cat`…），圓形顯示；切到長輩模式時若還是中二版角色，自動換成貓
  - 教練（原小幫手）：鍛煉換成「運動」（`src/tools/ElderExercise.tsx`、`elderMoves.ts`）：只放兩區（KJ 2026-12-21）：最上面是放鬆影片（2 支；今天頁「伸展（放鬆）」卡上的「相關影片可參考這裡」會直接跳到這裡），下面是「本週挑戰」，一週一支影片、每週一換新，26 週（半年）一輪，走完再從第 1 週重來（`src/challenges.ts`，第 1 週從 2026-12-21 開始；26 支裡有 10 支是原本運動頁的健康操影片）；長輩版小幫手只放「運動」和「健康資訊」
  - 換影片要改程式：放鬆影片在 `src/tools/elderMoves.ts`，本週挑戰在 `src/challenges.ts`。以前「管理員在 App 裡新增影片」的畫面 2026-12-21 起拿掉了（`src/videos.ts` 和 Firestore `videos/`、`admins/` 還在，目前沒有用到）
  - XP、升級、成就的計算跟中二版完全一樣

## 按鈕回饋（聲音、震動、彈動，2026-12-29）

- `src/touch.ts` 統一處理所有按鈕，不用每個按鈕自己接。要指定聲音就加 `data-sfx="done"` 等，`data-sfx="none"` 表示由程式自己呼叫 `feedback()`。
- `src/touchSounds.ts`：10 種聲音的音符和安卓震動長度，用 Web Audio 即時產生；`src/touch.css`：按下去的動態。
- 安卓：聲音＋震動。iPhone：聲音（手機開靜音就沒有）；Apple 不開放網頁震動，只有打勾和下方選單用原生開關輕震（`src/components/Haptic.tsx`，iOS 17.4 起）。電腦：只有聲音。
- 設定 →「按鈕的聲音和震動」：關掉／小聲／清楚、震動開關，存在這台手機（localStorage `touchPrefs`）。

## 頁面

- App：https://rediscovery.web.app
- 介紹頁：https://rediscovery.web.app/about.html（`public/about.html`）：2026-12-24 改成長輩版，文字依照介紹網站 https://lucassuc.github.io/senior-fitness/
- 安裝教學：https://rediscovery.web.app/guide.html（`public/guide.html`）
- 宣傳素材：`docs/宣傳素材.md`；封閉測試計畫：`docs/封閉測試.md`

## 上線與維運

- 分享預覽圖 `public/og.jpg`、SEO meta、`robots.txt`、`sitemap.xml`
- 錯誤監控：手機上的錯誤會寫進 Firestore `clientErrors`（每次開啟最多 5 則）
- 意見回饋：結算滿 3 天後詢問一次，寫進 `feedback`
- 數據報告：`.github/workflows/metrics.yml` 每天 23:40 產生（玩家數、活躍、留存、完成率、回饋、錯誤），在 GitHub Actions → Daily metrics 的 Summary 查看
- 權限規則測試：`tests/rules/`，修改 `firestore.rules` 時 GitHub Actions 會用模擬器自動測試（本機：`npm run test:rules`）
- 訂閱欄位 `plan`、`proUntil` 只能由伺服器寫入
- 舊介紹頁的新功能通知名單在 `waitlist`（2026-12-24 起介紹頁不再收 Email）

## dailyten.web.app（LINE MINI App 版）

- 同一份程式、同一個 Firebase 專案與資料，push `main` 時同時部署到 https://rediscovery.web.app 與 https://dailyten.web.app（`firebase.json` 兩個 hosting target）
- 網址是 dailyten 時（`src/site.ts` 的 `IS_DAILYTEN`）：登入頁只有「用 LINE 登入」，長輩版風格，不顯示通知防呆引導
- 排行榜分站（`sameSite`，src/socialStore.ts）：dailyten 的賽季與每月運動排行榜只列 LINE 登入的人（uid 開頭 `line:`），rediscovery 只列 Google／Email 登入的人
- 登入流程（`src/line.ts`）：LIFF 取得 LINE ID token → Cloud Function `lineLogin`（`functions/index.js`，asia-east1）向 LINE 驗證 → 回傳 Firebase 自訂 token（uid `line:<LINE userId>`）→ `signInWithCustomToken`
- LINE 設定：LINE Developers → provider「健運動」→ LINE MINI App 頻道「健運動」（未認證，台灣）。Endpoint URL = https://dailyten.web.app，scopes = openid、profile。MINI App 網址 https://miniapp.line.me/2013326568-lkl3AwIH（`src/site.ts` 的 `LIFF_ID`）；Channel ID 寫在 `functions/index.js`。Cloud Function 需要 Blaze 方案（已升級），部署用 `firebase deploy --only functions`（目前在 Firebase Console 的 Cloud Shell 執行）；執行帳戶 `932625322401-compute@developer.gserviceaccount.com` 已對自己加上 `roles/iam.serviceAccountTokenCreator`，否則簽發自訂 token 會出現 signBlob 權限錯誤
- 本機測試：`VITE_SITE=dailyten npm run dev`

## 成就

- 23 個成就（`src/achievements.ts`），解鎖時跳出通知並給 XP（銅 20／銀 50／金 100／傳說 200）
- 長輩版在「我的 → 我的成就」：用自己的說法（`elder`），也不列要用鍛煉、專注、日記工具才拿得到的 6 個（`toolOnly`；以前拿到的會留著）
- 累計數字存在 `users/{uid}.counters`，舊玩家第一次打開會自動從歷史紀錄補算

## 每日提醒推播

- 玩家在「設定 → 每日提醒」選時間並開啟；iPhone 需 iOS 16.4 以上，且要先「加入主畫面」從圖示打開
- 長輩版第一次設定通知（`src/components/NotifyGate.tsx`）：長輩版在手機上還沒開通知時，登入後整個畫面擋住、不能按其他按鈕，自動偵測 iPhone／安卓一步一步引導：iPhone 用 Chrome 等其他瀏覽器會先引導改用 Safari（「用 Safari 打開」按鈕＋複製網址）→ 加入主畫面 → 從桌面圖示打開 → 打開提醒 → 按允許；安卓在 LINE 裡會給「用 Chrome 打開」按鈕 → 打開提醒 → 按允許；按到不允許會教怎麼改回來。自己在設定關掉提醒的人不會再被擋
- 早上 9 點運動提醒：開啟提醒的玩家每天當地 09:00 另外收到「記得運動」，設定裡可關；當天已經把「運動」打勾的人不會收到；同一個每小時排程送出，`lastExerciseReminder` 避免重複
- 推播權杖存在 `users/{uid}/pushTokens/{token}`；登出時會移除這台手機的權杖，下一個登入的人不會收到前一個人的提醒
- 點通知會打開自己的網站（LINE 登入的人是 dailyten，其他人是 rediscovery）；長輩版的文字不用「系統」「任務」，按了「今天休息」的不再催
- 通知設定失敗、或等超過 10 秒，可以「先跳過」進 App，之後到「設定 → 每日提醒」再打開
- `.github/workflows/reminders.yml` 每小時 :55 執行 `scripts/send-reminders.ts`，送出下一個整點的提醒（內容：第幾天、今天剩幾個任務、連續天數）
- 立刻測試：GitHub → Actions → Daily reminders → Run workflow（mode 選 test），會送測試通知給所有已開啟的裝置

## 進度與協作

- 進度看 [`docs/WBS.md`](docs/WBS.md)；協作規則看 [`CLAUDE.md`](CLAUDE.md)

## 技術

- Vite + React + TypeScript
- Firebase：Auth、Firestore（`asia-east1`，離線快取）
- 部署：push 到 `main` 後，GitHub Actions 會測試、編譯並發佈到 Firebase Hosting：https://rediscovery.web.app

## 網路不穩、離線（2026-12-24）

- 沒網路也能打勾：先存在手機（`days/{日期}.pendingApply`），連上網路後自動補算活力值和排行榜（`src/store.ts` 的 `saveEntry`、`applyPending`）
- 手機顯示有網路、其實送不出去：等 10 秒就改成先存手機，接下來 1 分鐘的勾不用再等
- 一定要伺服器確認「真的沒有這個人的資料」才會出現第一次設定，網路慢時不會把舊用戶的紀錄蓋掉（`useProfile`、`completeAwakening`）
- App 開著跨過半夜，會自動換成新的一天、結算昨天；跨過月底也會換月（`src/live.ts`）

## 開發

```bash
npm install
npm run dev        # 本機開發
npm test           # 遊戲規則單元測試（src/game.ts）
npm run typecheck  # 型別檢查
npm run build
```

## 資料結構（Firestore）

```
users/{uid}                 玩家資料：名稱、徽章、XP、屬性、連續天數、挑戰開始日
users/{uid}/quests/{id}     任務：屬性、難度、每週次數、數量目標、streak
users/{uid}/days/{YYYY-MM-DD}  當日紀錄：每個任務的狀態與進度、是否已結算、獲得 XP
users/{uid}/workouts/{id}   鍛煉紀錄
users/{uid}/focus/{id}      專注紀錄
users/{uid}/journals/{date} 日記
users/{uid}/journalMedia/{date} 日記照片與語音
users/{uid}/pushTokens/{token} 推播裝置
users/{uid}/mindful/{id}    呼吸、冥想紀錄
users/{uid}/meals/{id}      餐點（date、type、kcal、P/C/F）
users/{uid}/seasons/{YYYY-MM}  賽季結算結果
users/{uid}/friends/{uid}   好友
users/{uid}/inbox/{id}      訊息中心
publicProfiles/{uid}        公開資料（好友、排行榜）：等級、職業、連續天數、最近 66 天活躍日、season_YYYYMM
posts/{id}                  動態；posts/{id}/comments/{id} 留言
reports/{id}                檢舉（只能新增）
```

權限規則在 `firestore.rules`：每位玩家只能讀寫自己的資料；公開資料與動態登入後可讀、只有本人能寫；好友只能在對方訊息中心留下加好友／戳一下／回應通知。修改 `firestore.rules` 推上 main 後，GitHub Actions 會跑模擬器測試；測試通過後要到 Firebase Console 發布。

## 遊戲數值

| 難度 | XP | 屬性點 |
| --- | --- | --- |
| 容易 | 25 | 1 |
| 中等 | 50 | 2 |
| 困難 | 80 | 3 |

- 部分完成：依完成比例計算；沒有數量的任務算 50%
- 升級所需 XP：Lv.n → n+1 需要 `100 + 25 × (n − 1)`
- 獵人等級：E（Lv.1）、D（10）、C（20）、B（30）、A（40）、S（55）
- 打勾當下給 XP；取消打勾收回差額；不扣分（懲罰任務已取消）
- 全部做完 +50，一天一次：全部做完之後又加新活動，那 50 分留著（`days/{日期}.clearedWith` 記下當時有哪些活動）；把原本做完的取消才會收回
- 改活動的難度、拿掉最後一個還沒做的活動，今天的活力值馬上重算；半夜結算只補分、不收回
- 同一天結算兩次（離線的勾晚一點才送到）只補差額，天數不重複加；31 天內補上的日子會把中斷的連續天數接起來
- 完成率＝做到的次數 ÷ 應該做的次數：沒打開 App 的日子、今天還沒做的都算；每週 5 次的活動一天算 5/7 次，多做不會超過 100%；活動從加進來那天開始算
- 建議（紀錄頁）：固定活動不建議改、喝水不建議再往上加；按「套用」後從那天重新算完成率
- 數量一次加減：分鐘、杯、首等數得出來的單位是整數（30 以下一次 1、100 以下一次 5、更大的約 20 下調到）；升、公里、公斤、小時、份在 5 以下可以 0.25
- 名字最多 20 個字（第一次設定和「設定」頁一樣）
- 賽季組別（本季 XP）：晉級門檻 青銅 1,500／白銀 2,500／黃金 3,500／鑽石 4,500；保級門檻 白銀 600／黃金 1,000／鑽石 1,500／大師 2,000
- 魔晶石：結算每 10 XP 1 顆；成就 銅 10／銀 20／金 40／傳說 80
- 呼吸、冥想：每分鐘 2 XP（5–60），專注 +0.5／5 分鐘

## 英雄榜（每月運動排行榜，2026-12-15）

- 2026-12-28（KJ）：LINE 官方帳號的英雄榜改用 App 的計分。畫面上的名稱從「運動排行榜」改成「英雄榜」，每個人顯示名次、總分，和運動／放鬆／週挑戰各幾分；計分規則不變（三項各一天最多 1 分）
- 2026-12-28（KJ）：英雄榜上方加長條圖（`src/components/HeroChart.tsx`），照原本 Notion 英雄榜的本月圖：一人一條、由高到低，運動紫、放鬆黃、週挑戰綠，上面是總分；人多時左右滑
- 2026-12-28（KJ）：2026 年 12 月先顯示 LINE 官方帳號（Notion）的本月英雄榜，數字放在 `src/decBoard.ts`，要手動更新；2027/1/1 起自動換成 App 的英雄榜
- 2026-12-28（KJ）：和 Notion 一樣只留「本月」和「上月」兩張長條圖，上月放在下面、只有長條圖（不列名單和總次數）；更早的不顯示。2026 年 11、12 月用 Notion 的數字，之後用 App 的
- 直接打開英雄榜的連結（`src/heroLink.ts`）：LINE 用 `https://miniapp.line.me/2013326568-lkl3AwIH?go=hero`，網頁用 `https://rediscovery.web.app/?go=hero`；登入後直接到「我的 → 英雄榜與獎章」

- 2027/1/1 開始計分（之前顯示「1 月英雄榜（敬請期待）」，`MOVES_START`）
- 「我的 → 英雄榜與獎章」最上面：本月完成「運動」或「伸展（放鬆）」的次數排行（`src/moves.ts`，公開資料欄位 `moves_YYYYMM`），每月重新計算，前三名有獎品
- 獎品名稱與照片在 `src/prizes.ts`（照片放 `public/img/prizes/`）；還沒填時顯示「獎品即將公布」
- 運動、伸展（放鬆）是固定活動（`fixed: true`）：新人一開始就有，不能修改或拿掉；舊帳號打開時自動補上
- 2026-12-21（KJ）：運動、放鬆只要打勾，不用填分鐘（打勾＝運動超過 10 分鐘／放鬆超過 5 分鐘），舊帳號打開時自動改成打勾型；自己新增或修改活動時名稱不能有「運動」「伸展」「放鬆」；排行榜只算這兩個固定活動，自己另外加的同名活動不算
- 新人一開始就有 7 項活動：運動、伸展（放鬆）、本週挑戰、喝水、蛋豆魚肉、動腦、曬太陽（後 4 項可以改）
- 2026-12-21（KJ，後來改回）：運動、放鬆又可以按 ➕ 記錄做了幾分鐘（運動 10 分鐘、放鬆 5 分鐘算完成），舊帳號打開時自動改回；排行榜一天最多運動 1 分、放鬆 1 分
- 2026-12-21（KJ）：分鐘類活動（例如放鬆 5 分鐘）一次加減 1 分鐘，不會出現 0.25、0.5 分鐘；喝水說明加上「一杯為 300ml」；蛋豆魚肉不用選幾份，吃到 2 份就打勾（舊帳號打開時自動更新）
- 2026-12-21（KJ）：新增固定活動「本週挑戰」（卡片上「看本週挑戰影片」直接跳到教練／運動頁的本週挑戰）；運動、放鬆、本週挑戰打勾各算 1 分，每一項一天最多 1 分；名稱有「挑戰」的活動也不能自己加
- 每月公布：上個月的前三名，和大家一起完成的運動、放鬆、週挑戰總次數（公開資料欄位 `movesBy_YYYYMM`；`publicProfiles` 改成 merge 寫入，以前月份的欄位會留著）；這個月的排行榜上方也看得到目前的總次數
- LINE 官方帳號按鈕記分（2026-12-21）：官方帳號「健運動健康計劃」的 Webhook 指到 Cloud Function `lineOaWebhook`（functions/index.js，邏輯在 `src/server/lineOa.ts`，`npm run build:functions` 打包成 functions/lib/lineOa.js，改了 src 要重新打包再部署）。每個事件先原封不動轉給原本的 Make.com 情境，再把「我做完一次「運動」了」「我做完一次「拉伸」了」記成今天的運動／放鬆完成（和 App 打勾同一份紀錄，一天一項最多 1 分）。官方帳號和 dailyten 在不同 provider，第一次按會收到綁定連結（`lineLinkTokens`），用 LINE 登入 dailyten 後呼叫 `linkLineOa` 配對（`lineOaLinks/{官方帳號 userId}`）。Secret：`LINE_OA_SECRET`（Channel secret）、`LINE_OA_FORWARD_URL`（Make 網址）
- LINE 按鈕記分時，同一次寫入也會更新公開資料、換月（2026-12-24）：以前要等長輩打開 App，分數才會上排行榜
- 同分的人都有獎品（Lucas 2026-12-24）：同一名次有幾個人，就要準備幾份
- LINE 後台上線（2026-12-24）：GitHub → Actions → `Deploy LINE functions` → Run workflow（`.github/workflows/functions.yml`，只能手動、只限 main）。第一次如果出現 permission denied，專案擁有者要在 Google Cloud IAM 給 `FIREBASE_SERVICE_ACCOUNT` 部署 Cloud Functions 的權限（可能需要 Cloud Functions Admin、Service Account User、Secret Manager 相關角色，以錯誤訊息寫的為準），或照舊在電腦上執行 `firebase deploy --only functions`
- 同分同名次（9、9、9、5 分 → 第 1、1、1、4 名）；「大家一起完成」算所有人，不是只加前 100 名（2026-12-24）
- 排行榜快取（2026-12-21，省資料庫讀取）：GitHub Actions `Leaderboards` 每 30 分鐘執行 `scripts/build-boards.ts`，只讀上次之後有更新的公開資料（一天完整重讀一次），算好存到 `leaderboards/dailyten`、`leaderboards/rediscovery`；App 只讀這一份文件。每月最後一天 23:00–24:00（月結算前 1 小時）改成即時；快取還沒有這個月的資料時也會自動改即時。自己的分數（「我這個月」）一直是即時的
- 賽季（一季＝1 個月）的總活力值不再排名：「我的」頁下方改成「Dailyten 夥伴們」（rediscovery 顯示「健運動 夥伴們」），只列頭像、名字、等級
