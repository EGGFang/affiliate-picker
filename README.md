<p align="center"><img src="icons/icon-128.png" width="88" alt=""></p>
<h1 align="center">Affiliate Picker · 分潤選品助手</h1>
<p align="center"><b>English</b> · <a href="README.zh-TW.md">繁體中文</a></p>

<p align="center">Filter products in the Shopee Taiwan affiliate dashboard, keep a shortlist, get promo links for any number of items and export it all as CSV.</p>

<p align="center">
  <a href="https://github.com/EGGFang/affiliate-picker/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/EGGFang/affiliate-picker?label=release&color=2563eb"></a>
  <a href="https://flozium.com/en/extensions/affiliate-picker"><img alt="flozium.com" src="https://img.shields.io/badge/download-flozium.com-0f1115"></a>
  <img alt="Chrome · Edge · Brave · Firefox" src="https://img.shields.io/badge/Chrome%20%C2%B7%20Edge%20%C2%B7%20Brave%20%C2%B7%20Firefox-supported-16a34a">
  <img alt="Interface: Traditional Chinese" src="https://img.shields.io/badge/interface-Traditional%20Chinese-858b96">
  <a href="LICENSE"><img alt="MIT" src="https://img.shields.io/github/license/EGGFang/affiliate-picker?color=858b96"></a>
</p>

<p align="center">
  <a href="https://flozium.com/en/extensions/affiliate-picker"><b>Website and download</b></a> ·
  <a href="https://flozium.com/en/install">Install guide</a> ·
  <a href="https://flozium.com/en/extensions/affiliate-picker#video">1-minute demo</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

<p align="center"><img src="docs/shot-1-filter.png" alt="Product filter panel" width="860"></p>

> **Interface language:** the panel is in Traditional Chinese, the same language as the Shopee Taiwan dashboard it runs on. The toolbar popup is in English and Traditional Chinese and follows your browser language.

## What it does

Open the *product offer* page (商品推廣) of the Shopee Taiwan affiliate dashboard and a panel appears on the left:

- Keeps loading the next result page by itself, so every result ends up in one list
- Filter by price, commission rate, commission amount, total sold and monthly sales; products that don't qualify are hidden
- Add every matching product to your shortlist in one click, or tick Shopee's own checkboxes and they're remembered too
- "Get all promo links" (自動取得全部推廣連結) works past Shopee's 100-item limit by running batches of 100 for you
- After Shopee returns the batch links, each short link is matched back to its product; Sub_id 1–5 are filled in for you
- Export in Shopee's 9-column format or a 12-column version with more detail, then clear the shortlist in one click
- Installed with the one-line command, new versions install themselves

| Shortlist | CSV export | New version |
| --- | --- | --- |
| ![](docs/shot-2-list.png) | ![](docs/shot-3-export.png) | ![](docs/shot-4-update.png) |

## Install

**On Windows (Chrome, Edge, Brave) the one-line install is recommended, because it updates itself afterwards.** Open PowerShell (Win + X → Terminal) and paste:

```powershell
irm "https://flozium.com/install/affiliate-picker.ps1?lang=en" | iex
```

It puts the extension in `%LOCALAPPDATA%\Flozium`, installs the auto-update helper, opens the extensions page and copies the folder path. You only switch on Developer mode, click "Load unpacked" and paste the path, once. No administrator rights needed.

To remove the auto-update helper and the folder:

```powershell
irm "https://flozium.com/install/uninstall.ps1?lang=en" | iex
```

You can also download it yourself: pick your browser on [flozium.com](https://flozium.com/en/extensions/affiliate-picker), or use [Releases](../../releases):

| Browser | File | How to install |
| --- | --- | --- |
| Chrome 111+, Edge, Brave, Opera, Arc | `affiliate-picker-chromium-x.y.z.zip` | Unzip → extensions page → switch on Developer mode → "Load unpacked" |
| Firefox 128+ | `affiliate-picker-firefox-x.y.z.zip` (or the signed `.xpi`) | `about:debugging#/runtime/this-firefox` → "Load Temporary Add-on" |

A manual install doesn't update itself; the panel and the toolbar icon tell you when a new version is out. Step-by-step guide with pictures: <https://flozium.com/en/install>

## How automatic updates work

1. When the browser starts and every 6 hours after that, the extension asks `flozium.com/api/extensions/affiliate-picker/latest.json` for the newest version number.
2. If there's a newer one, it hands over to the auto-update helper. The helper only downloads from this repo's [Releases](../../releases), and replaces the files only after checking the RSA signature (public key in [`signing/`](signing/)), that the version is higher and that the extension ID matches.
3. The extension reloads as the new version. If you have the affiliate dashboard open, it won't interrupt you: the panel says the new version is ready, and you click "apply now" (立即套用) or let it switch after you close that page.

The signing key only exists in this repo's GitHub Actions secrets, so even a compromised website can't push an unsigned update.

## Where your data goes

Your shortlist, filters and matched links are stored in the browser's `chrome.storage.local`. There's no account and no tracking. The only request to us is the version check. See the [privacy policy](https://flozium.com/en/privacy).

| Permission | Used for |
| --- | --- |
| `storage` | Keeps your shortlist, filters and promo links |
| `alarms` | Checks for a new version every few hours |
| `nativeMessaging` | Talks to the auto-update helper (only used with the one-line install; the Firefox build doesn't have it) |
| `affiliate.shopee.tw/offer/*` | Runs only on the product offer pages of the Shopee affiliate dashboard |

## Development

This folder is the Chromium build as-is, so you can "Load unpacked" it directly.

```bash
python build.py      # builds dist/affiliate-picker-chromium-<v>.zip and dist/affiliate-picker-firefox-<v>.zip
```

`build.py` rewrites the manifest for Firefox: `background.scripts` instead of a service worker, no Chrome-only `key` or `nativeMessaging`, plus the gecko ID and update manifest URL.

Interface text lives in `_locales/en` and `_locales/zh_TW` (toolbar popup and extension name) and in `panel.js` (the panel, Traditional Chinese only).

### Releasing a new version

1. Bump `version` in `manifest.json` and add a `## vX.Y.Z` section to `CHANGELOG.md`
2. `git tag vX.Y.Z && git push origin main vX.Y.Z`
3. GitHub Actions builds, signs and publishes the Release. flozium.com picks it up within 15 minutes; one-line installs update themselves and everyone else sees an update notice

(Optional) Set `AMO_JWT_ISSUER` and `AMO_JWT_SECRET` ([Firefox add-on API keys](https://addons.mozilla.org/developers/addon/api/key/)) in the repo secrets and each Release also gets a signed `.xpi` that installs permanently and updates itself.

## Links

- Website and download: <https://flozium.com/en/extensions/affiliate-picker>
- Install guide: <https://flozium.com/en/install>
- Want an extension for another site? Make a wish at the [wishing well](https://flozium.com/en/wishes)
- Privacy policy: <https://flozium.com/en/privacy> · Disclaimer: <https://flozium.com/en/disclaimer>
- Report a problem: [GitHub Issues](../../issues) or [service@flozium.com](mailto:service@flozium.com)

## Disclaimer

This is an independent tool and has nothing to do with Shopee. Shopee is a trademark of its owner. The numbers shown and exported are for reference only; the Shopee dashboard is the source of truth.

## License

[MIT](LICENSE) © Flozium
