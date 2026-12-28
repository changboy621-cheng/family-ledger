# 家帳 FamilyLedger

FamilyLedger 是依照 v1.2 規格建立的 PWA，P0 版本包含：

- Supabase Email/Password 認證
- 建立家庭與 6 位邀請碼
- 另一方用邀請碼加入家庭
- 新增家庭帳本或個人帳本交易
- TWD / USD 幣別選擇與格式化
- 家庭帳本清單與個人帳本清單
- 旅遊記帳：每趟旅行一本獨立帳，多幣別、每筆記下當時匯率並折合新台幣
- 資產管理：家庭共同／個人帳戶（現金、銀行、信用卡），記帳選付款帳戶自動算餘額、帳戶間轉帳、淨資產走勢
- 自動化輸入：匯入財政部載具消費明細、拍收據（電子發票 QR Code 優先，掃不到才本機文字辨識）
- 家人分帳：家庭支出各付一半（共同帳戶付的不算），顯示誰該補誰、按「已結清」留紀錄
- 報表：年度收支、分類佔比、最大筆支出、月對月（上月／去年同月）比較
- PWA manifest 與 service worker 設定

## 啟動

1. 複製 `.env.example` 為 `.env.local`，填入 Supabase URL 與 anon key。
2. 在 Supabase SQL Editor 依檔名順序執行 `supabase/migrations/` 下所有檔案（001 → 017；017_investment_accounts_year_review.sql 啟用投資帳戶（核心／衛星）與報表頁的年度總檢查，沒跑之前建投資帳戶會失敗、年度總檢查會提示尚未啟用；016_family_settlement.sql 啟用家人分帳結算；015_accounts.sql 啟用資產管理、發票載具匯入去重複與收據照片儲存空間，沒跑之前這些功能會提示尚未啟用、一般記帳不受影響；014_lock_family_membership.sql 鎖住加入家庭權限，**要先跑這支再部署前端**；旅遊記帳需要 010_trips.sql，旅遊花費上地圖需要 011_trip_expense_location.sql，旅遊「手邊現金」需要 012_trip_cash_exchanges.sql，旅遊「幫朋友代墊」需要 013_trip_friend_shares.sql）。之後新增的 migration 也要在上線前補跑。
3. 執行：

```bash
npm install
npm run dev
```

## 建置

```bash
npm run build
```

## 上線到 Vercel

1. 將專案推到 GitHub。
2. 到 Vercel 匯入這個專案。
3. 在 Vercel 專案環境變數填入：
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Build Command 使用 `npm run build`
5. Output Directory 使用 `dist`
6. 部署完成後，拿到正式網址，例如 `https://your-app.vercel.app`

### Supabase 正式環境設定

到 Supabase 後台更新：

1. `Authentication` -> `URL Configuration`
2. 將 `Site URL` 設成你的正式網址
3. 在 `Redirect URLs` 加入：
   - `https://your-app.vercel.app/auth/complete`
   - 如果有自訂網域，也一起加入對應網址

### 已包含的部署設定

- 專案已加入 `vercel.json`
- 這樣重新整理 `/family`、`/auth/login`、`/auth/complete` 這類頁面時，不會掉 404
