<p align="center"><img src="icons/icon-128.png" width="88" alt=""></p>
<h1 align="center">分潤選品助手 · Affiliate Picker</h1>
<p align="center"><a href="README.md">English</a> · <b>繁體中文</b></p>

<p align="center">在蝦皮分潤後台篩商品、存清單，超過 100 件也能自動取得推廣連結，最後匯出成 CSV。</p>

<p align="center">
  <a href="https://github.com/EGGFang/affiliate-picker/releases/latest"><img alt="最新版本" src="https://img.shields.io/github/v/release/EGGFang/affiliate-picker?label=%E6%9C%80%E6%96%B0%E7%89%88%E6%9C%AC&color=2563eb"></a>
  <a href="https://flozium.com/zh-tw/extensions/affiliate-picker"><img alt="flozium.com" src="https://img.shields.io/badge/%E4%B8%8B%E8%BC%89-flozium.com-0f1115"></a>
  <img alt="Chrome · Edge · Brave · Firefox" src="https://img.shields.io/badge/Chrome%20%C2%B7%20Edge%20%C2%B7%20Brave%20%C2%B7%20Firefox-supported-16a34a">
  <a href="LICENSE"><img alt="MIT" src="https://img.shields.io/github/license/EGGFang/affiliate-picker?color=858b96"></a>
</p>

<p align="center">
  <a href="https://flozium.com/zh-tw/extensions/affiliate-picker"><b>官方網站與下載</b></a> ·
  <a href="https://flozium.com/zh-tw/install">安裝教學</a> ·
  <a href="https://flozium.com/zh-tw/extensions/affiliate-picker#video">1 分鐘示範影片</a> ·
  <a href="CHANGELOG.md">更新紀錄</a>
</p>

<p align="center"><img src="docs/shot-1-filter.png" alt="商品篩選面板" width="860"></p>

## 能做什麼

打開蝦皮分潤後台的「商品推廣」頁，左邊會多一個面板（介面語言：繁體中文；工具列小視窗另有英文）：

- 搜尋結果會自己往下翻頁，最後全部接在同一頁
- 用價格、分潤率、分潤額、已售數量、月銷量過濾，不符合的先藏起來
- 一鍵把符合的商品全部加入暫存，不用一件一件勾；勾蝦皮原本的方塊也會記下來
- 「自動取得全部推廣連結」：超過 100 件也沒關係，會自己分批，每批 100 件
- 批量取得後，短連結會自動對回每個商品；Sub_id 先填好會自動帶進去
- 匯出蝦皮官方格式（9 欄）或明細版（12 欄），匯出後可以一鍵清空暫存
- 用一行指令安裝的話，之後的新版會自己裝好

| 暫存清單 | 匯出 CSV | 新版本 |
| --- | --- | --- |
| ![](docs/shot-2-list.png) | ![](docs/shot-3-export.png) | ![](docs/shot-4-update.png) |

## 安裝

**Windows（Chrome、Edge、Brave）建議用一行指令安裝，之後會自動更新。** 打開 PowerShell（按 Win + X →「終端機」）貼上：

```powershell
irm https://flozium.com/install/affiliate-picker.ps1 | iex
```

它會把擴充功能放到 `%LOCALAPPDATA%\Flozium`、裝好自動更新小幫手、打開擴充功能頁並複製資料夾路徑。你只要打開「開發人員模式」、按「載入未封裝項目」、貼上路徑，這一次就好。不需要系統管理員權限。

要移除自動更新小幫手和資料夾：

```powershell
irm https://flozium.com/install/uninstall.ps1 | iex
```

也可以手動下載，到 [flozium.com](https://flozium.com/zh-tw/extensions/affiliate-picker) 選瀏覽器，或到 [Releases](../../releases)：

| 瀏覽器 | 檔案 | 安裝方式 |
| --- | --- | --- |
| Chrome 111+、Edge、Brave、Opera、Arc | `affiliate-picker-chromium-x.y.z.zip` | 解壓縮 → 擴充功能頁開啟「開發人員模式」→「載入未封裝項目」 |
| Firefox 128+ | `affiliate-picker-firefox-x.y.z.zip`（或簽署版 `.xpi`） | `about:debugging#/runtime/this-firefox` →「載入暫時性附加元件」 |

手動安裝的版本不會自動更新，有新版時面板和工具列圖示會提醒你。完整圖文教學：<https://flozium.com/zh-tw/install>

## 自動更新怎麼運作

1. 插件在瀏覽器啟動時、之後每 6 小時，向 `flozium.com/api/extensions/affiliate-picker/latest.json` 問最新版本號。
2. 有新版就交給自動更新小幫手。小幫手只從這個 repo 的 [Releases](../../releases) 下載，確認 RSA 簽章正確（公鑰在 [`signing/`](signing/)）、版本號更高、擴充功能 ID 相同之後才替換檔案。
3. 插件重新載入成新版。如果你正開著蝦皮分潤後台，不會打斷你：面板會顯示「新版本已經下載好了」，按「立即套用」或之後關掉那一頁再換。

簽章私鑰只存在 GitHub Actions 的 Secrets，所以就算網站被入侵，也推不出未經簽章的更新。

## 資料存在哪

清單、篩選條件和對好的連結都存在瀏覽器的 `chrome.storage.local`，不用註冊帳號，也沒有任何追蹤程式。唯一會連到我們的，是檢查版本號。詳見 [隱私權政策](https://flozium.com/zh-tw/privacy)。

| 權限 | 用途 |
| --- | --- |
| `storage` | 存你的清單、篩選條件和推廣連結 |
| `alarms` | 每隔幾小時檢查新版 |
| `nativeMessaging` | 呼叫自動更新小幫手（只有用一行指令安裝才會有；Firefox 版沒有這個權限） |
| `affiliate.shopee.tw/offer/*` | 只在蝦皮分潤後台的商品推廣頁執行 |

## 開發

這個資料夾本身就是 Chromium 版擴充功能，可直接「載入未封裝項目」。

```bash
python build.py      # 產生 dist/affiliate-picker-chromium-<v>.zip 與 dist/affiliate-picker-firefox-<v>.zip
```

Firefox 版由 `build.py` 改寫 manifest（以 `background.scripts` 取代 service worker、拿掉 Chrome 專用的 `key` 與 `nativeMessaging`，並加上 gecko id 和更新清單網址）。

### 發布新版本

1. 修改 `manifest.json` 的 `version`，並在 `CHANGELOG.md` 新增 `## vX.Y.Z` 段落
2. `git tag vX.Y.Z && git push origin main vX.Y.Z`
3. GitHub Actions 會建置、簽章並建立 Release；flozium.com 在 15 分鐘內讀到新版，用一行指令安裝的使用者會自動更新，其他人會看到更新提醒

（選用）在 repo 的 Secrets 設定 `AMO_JWT_ISSUER`、`AMO_JWT_SECRET`（[Firefox 附加元件 API 金鑰](https://addons.mozilla.org/developers/addon/api/key/)），Release 會額外附上可永久安裝、會自動更新的簽署版 `.xpi`。

## 相關連結

- 官方網站與下載：<https://flozium.com/zh-tw/extensions/affiliate-picker>
- 安裝教學：<https://flozium.com/zh-tw/install>
- 想要其他網站的擴充功能？到 [許願池](https://flozium.com/zh-tw/wishes) 許願
- 隱私權政策：<https://flozium.com/zh-tw/privacy> · 免責聲明：<https://flozium.com/zh-tw/disclaimer>
- 回報問題：[GitHub Issues](../../issues) 或 [service@flozium.com](mailto:service@flozium.com)

## 免責聲明

這是我們自己做的工具，跟蝦皮官方沒有關係。畫面上和匯出的數字只是參考，實際以蝦皮後台為準。

## 授權

[MIT](LICENSE) © Flozium
