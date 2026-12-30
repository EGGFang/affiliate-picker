// Checks flozium.com for a newer version a few times a day.
// It only tells the user; updating is always the user's choice.
'use strict';
const SLUG = 'affiliate-picker';
const API = 'https://flozium.com/api/extensions/' + SLUG + '/latest.json';
const ALARM = 'flozium-update-check';
const KEY = 'floziumUpdate';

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

async function check() {
  const installed = chrome.runtime.getManifest().version;
  const lang = (chrome.i18n.getUILanguage() || '').toLowerCase().startsWith('zh') ? 'zh-tw' : 'en';
  try {
    const res = await fetch(API + '?current=' + encodeURIComponent(installed) + '&lang=' + lang, { cache: 'no-cache' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const latest = await res.json();
    const result = { checkedAt: Date.now(), installed, latest: latest.version || installed };
    if (latest.version && newer(latest.version, installed)) {
      await chrome.storage.local.set({ [KEY]: { ...latest, checked_at: Date.now() } });
      await setBadge(true);
      result.update = latest;
    } else {
      await chrome.storage.local.remove(KEY);
      await setBadge(false);
    }
    await chrome.storage.local.set({ floziumLastCheck: result });
    return result;
  } catch (e) {
    return { error: String(e && e.message || e), installed };
  }
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create(ALARM, { delayInMinutes: 1, periodInMinutes: 360 });
  check();
});
chrome.runtime.onStartup.addListener(check);
chrome.alarms.onAlarm.addListener(a => { if (a.name === ALARM) check(); });
chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg && msg.type === 'check-update') { check().then(reply); return true; }
});
