# Rediscovery｜生活升級

把人生變成一場升級遊戲：每天完成任務、累積 XP、提升五大屬性，走完 66 天挑戰。

## 第一輪已完成（核心循環）

- 登入：Google、Email／密碼（Firebase Auth）
- 覺醒流程：系統通知 → 玩家名稱與徽章 → 能力檢測問卷（決定初始屬性）→ 挑選每日任務
- 首頁角色卡：等級、XP 進度、五大屬性（自信／專注／紀律／力量／智慧）、獵人等級 E→S
- 每日任務：待辦／完成／已跳過、部分完成、數量型任務（例如 0.25 / 3 公里）、新增／編輯／移除
- 每日結算：依難度與完成度給 XP 和屬性，全數完成另加 50 XP；升級提示、本週打卡火焰
- 連續紀錄：每個任務依「每週次數」計算 streak；整體連續天數
- 第 N 天 / 66、前後日切換（昨天沒結算可以補結算）
- 其他 5 個分頁先顯示「尚未開放」

## 技術

- Vite + React + TypeScript
- Firebase：Auth、Firestore（`asia-east1`，離線快取）
- 部署：push 到 `main` 後，GitHub Actions 會測試、編譯並發佈到 Firebase Hosting：https://rediscovery.web.app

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
```

權限規則在 `firestore.rules`：每位玩家只能讀寫自己的資料。

## 遊戲數值

| 難度 | XP | 屬性點 |
| --- | --- | --- |
| 容易 | 25 | 1 |
| 中等 | 50 | 2 |
| 困難 | 80 | 3 |

- 部分完成：依完成比例計算；沒有數量的任務算 50%
- 升級所需 XP：Lv.n → n+1 需要 `100 + 25 × (n − 1)`
- 獵人等級：E（Lv.1）、D（10）、C（20）、B（30）、A（40）、S（55）
