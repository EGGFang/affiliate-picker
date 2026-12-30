<p align="center"><img src="icons/icon-128.png" width="88" alt=""></p>
<h1 align="center">分潤選品助手 · Affiliate Picker</h1>
<p align="center">適用於蝦皮台灣分潤計畫的瀏覽器擴充功能：篩選商品、勾選暫存、批次配對推廣連結、匯出 CSV。</p>
<p align="center">
  <a href="https://flozium.com/zh-tw/extensions/affiliate-picker"><b>下載與安裝教學</b></a> ·
  <a href="https://flozium.com/en/extensions/affiliate-picker">English</a> ·
  <a href="CHANGELOG.md">更新紀錄</a>
</p>

<p align="center"><img src="docs/shot-1-filter.png" alt="商品篩選面板" width="860"></p>

## 功能

- **自動載入所有分頁**：替你按蝦皮原本的「下一頁」，把所有結果接成一個清單並去除重複
- **篩選**：價格、分潤率、分潤額、累計已售、月銷數量，不符合的自動隱藏
- **勾選即暫存**：直接勾選蝦皮原本的核取方塊，商品存在你的瀏覽器
- **配對推廣連結**：Sub_id 1–5 自動帶入官方批量視窗，跨批次比對官方 CSV
- **匯出 CSV**：蝦皮官方版（9 欄）或明細版（12 欄），UTF-8
- **新版通知**：有新版本時提示，點了才更新

| 暫存清單 | 匯出 CSV | 新版提示 |
| --- | --- | --- |
| ![](docs/shot-2-list.png) | ![](docs/shot-3-export.png) | ![](docs/shot-4-update.png) |

📺 [1 分鐘教學影片](https://flozium.com/zh-tw/extensions/affiliate-picker#video)

## 安裝

到 [flozium.com](https://flozium.com/zh-tw/extensions/affiliate-picker) 選擇你的瀏覽器下載，或到 [Releases](../../releases) 下載：

| 瀏覽器 | 檔案 | 安裝方式 |
| --- | --- | --- |
| Chrome 111+、Edge、Brave、Opera、Arc | `affiliate-picker-chromium-x.y.z.zip` | 解壓縮 → 擴充功能頁開啟「開發人員模式」→「載入未封裝項目」 |
| Firefox 128+ | `affiliate-picker-firefox-x.y.z.zip`（或簽署版 `.xpi`） | `about:debugging#/runtime/this-firefox` →「載入暫時性附加元件」 |

完整圖文教學：<https://flozium.com/zh-tw/install>

## 隱私

- 不需要帳號，沒有分析或追蹤程式
- 暫存商品、篩選條件、配對連結只存在瀏覽器的 `chrome.storage.local`
- 唯一的對外連線是每天幾次向 `flozium.com/api/extensions/affiliate-picker/latest.json` 查詢最新版本號
- 權限：`storage`、`alarms`，且只在 `affiliate.shopee.tw/offer/product_offer` 執行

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

本工具為第三方開發，與蝦皮購物（Shopee）無任何關聯，亦未獲其授權或贊助。顯示與匯出的數值僅供參考，一切以蝦皮官方資料為準。詳見 [flozium.com/zh-tw/disclaimer](https://flozium.com/zh-tw/disclaimer)。

## 授權

[MIT](LICENSE) © Flozium
