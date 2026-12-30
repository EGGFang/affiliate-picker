// Keeps the extension up to date.
//
// A few times a day (and at browser start) it asks flozium.com for the latest
// version. If the Flozium updater helper is installed (Windows, set up by the
// one-line installer), the helper downloads the new package, checks its
// signature and replaces the files; the extension then reloads itself, so the
// user does nothing. Without the helper it shows an update notice instead.
'use strict';
const SLUG = 'affiliate-picker';
const API = 'https://flozium.com/api/extensions/' + SLUG + '/latest.json';
const HOST = 'com.flozium.updater';
const ALARM = 'flozium-update-check';
const KEY = 'floziumUpdate';
const WORK_PAGES = ['https://affiliate.shopee.tw/offer/*'];

function newer(a, b) {
  const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}

async function setBadge(on) {
  try {
    await chrome.action.setBadgeText({ text: on ? 'NEW' : '' });
    if (on) await chrome.action.setBadgeBackgroundColor({ color: '#2563eb' });
  } catch {}
}

function helper(message) {
  if (!chrome.runtime.sendNativeMessage) return Promise.reject(new Error('native messaging unavailable'));
  return chrome.runtime.sendNativeMessage(HOST, message);
}

// Reload into the new files, but not while the user is working on a Shopee page:
// reloading removes the panel from open tabs. Wait until those tabs are closed;
// a browser restart also loads the new files.
async function reloadWhenIdle() {
  let busy = [];
  try { busy = await chrome.tabs.query({ url: WORK_PAGES }); } catch {}
  if (!busy.length) { chrome.runtime.reload(); return; }
  await chrome.storage.local.set({ floziumPendingReload: true });
}

async function autoUpdate(latest, installed) {
  try {
    const r = await helper({ cmd: 'update', slug: SLUG, version: latest.version });
    await chrome.storage.local.set({ floziumHelper: { ok: !!(r && r.ok), version: r && r.helper, error: r && r.error, checkedAt: Date.now() } });
    if (r && r.ok && r.version && !newer(latest.version, r.version)) {
      await chrome.storage.local.set({ floziumAutoUpdated: { from: installed, to: r.version, at: Date.now(), seen: false } });
      await chrome.storage.local.remove(KEY);
      await setBadge(false);
      await reloadWhenIdle();
      return true;
    }
  } catch (e) {
    await chrome.storage.local.set({ floziumHelper: { ok: false, missing: true, error: String(e && e.message || e), checkedAt: Date.now() } });
  }
  return false;
}

async function check() {
  const installed = chrome.runtime.getManifest().version;
  const lang = (chrome.i18n.getUILanguage() || '').toLowerCase().startsWith('zh') ? 'zh-tw' : 'en';
  try {
    const res = await fetch(API + '?current=' + encodeURIComponent(installed) + '&lang=' + lang, { cache: 'no-cache' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const latest = await res.json();
    const result = { checkedAt: Date.now(), installed, latest: latest.version || installed };
    if (latest.version && newer(latest.version, installed)) {
      result.update = latest;
      await chrome.storage.local.set({ floziumLastCheck: result });
      if (await autoUpdate(latest, installed)) return { ...result, auto: true };
      await chrome.storage.local.set({ [KEY]: { ...latest, checked_at: Date.now() } });
      await setBadge(true);
    } else {
      await chrome.storage.local.remove(KEY);
      await setBadge(false);
      await chrome.storage.local.set({ floziumLastCheck: result });
    }
    return result;
  } catch (e) {
    return { error: String(e && e.message || e), installed };
  }
}

// A stored notice for a version we already run is stale (e.g. updated by the helper).
async function clearStaleNotice() {
  const { [KEY]: u } = await chrome.storage.local.get(KEY);
  if (u && !newer(u.version, chrome.runtime.getManifest().version)) {
    await chrome.storage.local.remove(KEY);
    await setBadge(false);
  }
}

// "Apply now" from the panel: reload into the new files right away. The panel
// that asked refreshes its own page once it sees the reload; saved items live in
// storage, so nothing is lost.
function applyNow() {
  chrome.runtime.reload();
}

async function helperStatus() {
  try {
    const r = await helper({ cmd: 'ping' });
    const status = { ok: !!(r && r.ok), version: r && r.helper, checkedAt: Date.now() };
    await chrome.storage.local.set({ floziumHelper: status });
    return status;
  } catch (e) {
    const status = { ok: false, missing: true, error: String(e && e.message || e), checkedAt: Date.now() };
    await chrome.storage.local.set({ floziumHelper: status });
    return status;
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  chrome.alarms.create(ALARM, { delayInMinutes: 1, periodInMinutes: 360 });
  await chrome.storage.local.remove('floziumPendingReload');
  await clearStaleNotice();
  helperStatus(); // lets the helper note that the extension is really loaded
  check();
});
chrome.runtime.onStartup.addListener(async () => {
  await chrome.storage.local.remove('floziumPendingReload');
  await clearStaleNotice();
  helperStatus();
  check();
});
chrome.alarms.onAlarm.addListener(a => { if (a.name === ALARM) check(); });
async function maybeReload() {
  const { floziumPendingReload } = await chrome.storage.local.get('floziumPendingReload');
  if (floziumPendingReload) reloadWhenIdle();
}
chrome.tabs.onRemoved.addListener(maybeReload);
chrome.tabs.onUpdated.addListener((_id, info) => { if (info.url) maybeReload(); });
chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg && msg.type === 'check-update') { check().then(reply); return true; }
  if (msg && msg.type === 'helper-status') { helperStatus().then(reply); return true; }
  if (msg && msg.type === 'apply-update') { applyNow(); }
});
