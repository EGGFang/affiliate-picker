<p align="center"><img src="icons/icon-128.png" width="88" alt=""></p>
<h1 align="center">分潤選品助手 · Affiliate Picker</h1>
<p align="center">在蝦皮分潤後台篩商品、存清單，最後匯出成 CSV。</p>
<p align="center">
  <a href="https://flozium.com/zh-tw/extensions/affiliate-picker"><b>下載與安裝教學</b></a> ·
  <a href="https://flozium.com/en/extensions/affiliate-picker">English</a> ·
  <a href="CHANGELOG.md">更新紀錄</a>
</p>

<p align="center"><img src="docs/shot-1-filter.png" alt="商品篩選面板" width="860"></p>

## 能做什麼

打開蝦皮分潤後台的「商品推廣」頁，左邊會多一個面板：

- 搜尋結果會自己往下翻頁，最後全部接在同一頁
- 可以用價格、分潤率、分潤額、已售數量、月銷量過濾
- 勾蝦皮原本的方塊就會記下來，換關鍵字也還在
- 批量取得連結後，短連結會自動對回每個商品
- Sub_id 先填好，開官方批量視窗時會自動帶進去
- 匯出蝦皮官方格式（9 欄）或明細版（12 欄）
- 出新版時會跳提醒，要你自己點才會更新

| 暫存清單 | 匯出 CSV | 新版提示 |
| --- | --- | --- |
| ![](docs/shot-2-list.png) | ![](docs/shot-3-export.png) | ![](docs/shot-4-update.png) |

[看 1 分鐘的操作示範](https://flozium.com/zh-tw/extensions/affiliate-picker#video)

## 安裝

**Windows（Chrome、Edge、Brave）建議用一行指令安裝**，之後會自動更新。打開 PowerShell 貼上：

```powershell
irm https://flozium.com/install/affiliate-picker.ps1 | iex
```

它會把擴充功能放到 `%LOCALAPPDATA%\Flozium`、裝好自動更新小幫手、打開擴充功能頁並複製資料夾路徑。你只要打開「開發人員模式」、按「載入未封裝項目」、貼上路徑，這一次就好。不需要系統管理員權限；要移除的話執行 `irm https://flozium.com/install/uninstall.ps1 | iex`。

自動更新怎麼運作：插件每隔幾小時問 flozium.com 有沒有新版，有的話交給小幫手。小幫手只從這個 repo 的 Releases 下載，驗證 RSA 簽章（公鑰在 [`signing/`](signing/)）、版本號更高、擴充功能 ID 相同後才替換檔案，插件再自己重新載入。

也可以手動下載，到 flozium.com 或 [Releases](../../releases)：

| 瀏覽器 | 檔案 | 安裝方式 |
| --- | --- | --- |
| Chrome 111+、Edge、Brave、Opera、Arc | `affiliate-picker-chromium-x.y.z.zip` | 解壓縮 → 擴充功能頁開啟「開發人員模式」→「載入未封裝項目」 |
| Firefox 128+ | `affiliate-picker-firefox-x.y.z.zip`（或簽署版 `.xpi`） | `about:debugging#/runtime/this-firefox` →「載入暫時性附加元件」 |

完整圖文教學：<https://flozium.com/zh-tw/install>

## 資料存在哪

清單、篩選條件和對好的連結都存在瀏覽器的 `chrome.storage.local`，不用註冊帳號，也沒有任何追蹤程式。唯一會連出去的，是每隔幾小時向 `flozium.com/api/extensions/affiliate-picker/latest.json` 問一下最新版本號。

需要的權限只有 `storage`、`alarms`，而且只在 `affiliate.shopee.tw/offer/product_offer` 這一頁執行。

## 開發

這個資料夾本身就是 Chromium 版擴充功能，可直接「載入未封裝項目」。

```bash
python build.py      # 產生 dist/affiliate-picker-chromium-<v>.zip 與 dist/affiliate-picker-firefox-<v>.zip
```

Firefox 版由 `build.py` 改寫 manifest（以 `background.scripts` 取代 service worker，並加上 gecko id）。

### 發布新版本

1. 修改 `manifest.json` 的 `version`，並在 `CHANGELOG.md` 新增 `## vX.Y.Z` 段落
2. `git tag vX.Y.Z && git push --tags`
3. GitHub Actions 會建置兩個套件並建立 Release；flozium.com 會在 15 分鐘內讀到新版，已安裝的使用者會看到更新提示

（選用）在 repo 的 Secrets 設定 `AMO_JWT_ISSUER`、`AMO_JWT_SECRET`（[Firefox 附加元件 API 金鑰](https://addons.mozilla.org/developers/addon/api/key/)），Release 會額外附上可永久安裝的簽署版 `.xpi`。

## 免責聲明

這是我們自己做的工具，跟蝦皮官方沒有關係。畫面上和匯出的數字只是參考，實際以蝦皮後台為準。詳見 [flozium.com/zh-tw/disclaimer](https://flozium.com/zh-tw/disclaimer)。

## 授權

[MIT](LICENSE) © Flozium
