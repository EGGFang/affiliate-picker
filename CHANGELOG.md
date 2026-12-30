# Changelog

English first, then 繁體中文 under each version.

## v2.5.3 — 2026-12-30

- Fixed a Shopee tab that was already open still saying "new version available" after an automatic update. The old panel now says the extension was updated and one click reloads the page
- If a new version finishes downloading while a Shopee page is open, the panel says it's ready. Click "apply now" (立即套用) to switch and reload the page; your list is kept
- Stale "new version" notices and the NEW badge on the toolbar are cleared when the browser starts and after an update

中文：

- 修正自動更新後，還開著的蝦皮頁面上仍顯示「有新版本」：舊面板現在會改成「插件已更新，重新整理頁面就能使用新版」，按一下就好
- 開著蝦皮頁面時下載好的新版，面板會顯示「新版本已經下載好了」，按「立即套用」就換成新版並自動重新整理頁面，暫存不會不見
- 瀏覽器啟動和更新後，會清掉已經不適用的「有新版本」提示和工具列上的 NEW

## v2.5.2 — 2026-12-30

- No longer stuck at Shopee's 100-item batch limit: "Get all promo links" (自動取得全部推廣連結) runs batches of 100 by itself until it's done
- New: add every matching product to the list in one click, instead of ticking them one by one
- Fixed promo links in some batches not being matched back to their products (Shopee sometimes returns a relative address, which was skipped), so the list and matched counts didn't agree
- Products Shopee returns no link for are listed and skipped instead of holding up the whole batch
- New: clear the list, with a second click to confirm and a reminder if you haven't exported yet
- New: "copy diagnostics", so you can paste the details to us when something goes wrong

中文：

- 不再被蝦皮每批 100 件的上限卡住：「自動取得全部推廣連結」會自己分批，每批 100 件，一次跑完
- 新增「把符合的商品全部加入暫存」，不用一件一件勾
- 修正有些批次的推廣連結沒有對回商品（蝦皮回傳相對位址時會被略過），暫存和已配對的數字對不起來
- 蝦皮沒有回傳連結的商品會列出來並先跳過，不會整批卡住
- 新增「清空暫存」，按兩次確認；還沒匯出的話會提醒
- 新增「複製診斷資訊」，遇到問題可以直接貼給我們

## v2.5.1 — 2026-12-30

- Automatic updates: after installing with the one-line command on the website, new versions install themselves, with no download or reload
- It won't reload while you're using the Shopee affiliate dashboard; the new version takes over after you close those tabs or next time the browser starts
- After an automatic update the panel shows "Updated to vX" once
- The toolbar popup shows whether automatic updates are on
- The extension ID is now fixed, the same on every computer

中文：

- 可以自動更新了：用網站上的一行指令安裝後，之後的新版會自己裝好，不用再下載或重新載入
- 正在用蝦皮分潤後台時不會突然重新載入，等你關掉那些分頁或下次開瀏覽器才換新版
- 自動更新後，面板上會提示一次「已自動更新到 vX」
- 工具列小視窗會顯示自動更新有沒有開啟
- 擴充功能 ID 固定下來，每台電腦都一樣

## v2.5.0 — 2026-12-30

- Renamed to Affiliate Picker (分潤選品助手)
- The panel now sits on the left and uses the full window height, so it fits on a laptop screen
- Click the toolbar icon to see the version and check for updates
- When a new version is out you'll see a notice; nothing updates until you choose to
- Also works in Firefox 128+, Edge and Brave
- Press Enter to apply filters, Esc to close the panel

中文：

- 改名為「分潤選品助手」（Affiliate Picker）
- 面板移到左側、拉到整個視窗高，筆電上不會再擠在一起
- 點工具列上的圖示可以看版本、檢查更新
- 有新版時會跳提醒，要你自己點才會更新
- Firefox 128 以上、Edge、Brave 也能用了
- 篩選條件打完按 Enter 就套用，Esc 收起面板

## v2.4.0 — 2026-12-20

- Loads every result page within Shopee's own list, removing duplicate products
- Added a monthly sales filter and the 12-column CSV

中文：

- 在蝦皮原本的頁面一路載入到最後一頁，重複的商品會自動去掉
- 加入月銷量篩選和 12 欄明細版 CSV
