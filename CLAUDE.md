# Rediscovery 協作規則（給 Claude 與所有開發者）

這個專案由多人（各自用 Claude）同時開發。請一律用繁體中文溝通。

## 開工前

1. 先 `git pull origin main`，拿到夥伴最新的程式和進度。
2. 讀 `docs/WBS.md`，確認要做的項目目前狀態，避免和夥伴重複做同一項。
3. 開始做某一項時，先把它改成 `🔵 進行中`、填上負責人，commit 並 push，讓對方知道這項有人在做。

## 完成後（同一個 commit 裡一起做）

1. 更新 `docs/WBS.md`：
   - 該項狀態改成 `✅ 已完成`（只做一部分就維持 `🔵 進行中`，在「備註」寫清楚還缺什麼）
   - 填「負責人」
   - 執行 `npm run wbs` 重新計算最上方「進度總覽」的數字
   - 改「最後更新」日期與人名
   - 在最下方「更新紀錄」加一行
2. 有新功能就同步更新 `README.md`。
3. `npm test` 通過後才 push 到 `main`；push 後 GitHub Actions 會自動部署到 https://rediscovery.web.app 。

## 確認進度

有人問「現在進度如何」時，先 `git pull`，再依 `docs/WBS.md` 回報：總覽數字、誰在做什麼、建議下一步。不要另外產生新的 WBS 檔，以這份為準。

## 專案重點

- Vite + React 18 + TypeScript；Firebase 專案 `rediscovery-c26c8`（Auth、Firestore asia-east1、Hosting）
- 遊戲規則純函式在 `src/game.ts`、`src/insights.ts`，改數值要同步改 `tests/` 和 README 的「遊戲數值」
- Firestore 權限在 `firestore.rules`；修改後要到 Firebase Console 發布
- 不使用《我獨自升級》原作角色、名稱或 Logo；`hunter` 頭像在收費前需替換
