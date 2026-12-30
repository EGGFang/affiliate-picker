'use strict';
const $ = id => document.getElementById(id);
const t = key => chrome.i18n.getMessage(key) || '';
const installed = chrome.runtime.getManifest().version;
const lang = (chrome.i18n.getUILanguage() || '').toLowerCase().startsWith('zh') ? 'zh-tw' : 'en';
const page = 'https://flozium.com/' + lang + '/extensions/affiliate-picker';

document.documentElement.lang = lang === 'zh-tw' ? 'zh-TW' : 'en';
document.querySelectorAll('[data-i18n]').forEach(el => { const m = t(el.dataset.i18n); if (m) el.textContent = m; });
$('version').textContent = 'v' + installed;
$('guide').href = page;

function newer(a, b) {
  const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}
function ago(ms) {
  const min = Math.round((Date.now() - ms) / 60000);
  if (min < 1) return t('justNow');
  if (min < 60) return t('minutesAgo').replace('$1', min);
  return t('hoursAgo').replace('$1', Math.round(min / 60));
}
function show({ floziumUpdate: u, floziumLastCheck: last }) {
  const on = !!(u && u.version && newer(u.version, installed));
  $('update').hidden = !on;
  if (on) {
    $('updateText').textContent = 'v' + installed + ' → v' + u.version;
    $('update').href = u.page_url || page;
  }
  if (last && last.error) $('status').textContent = t('checkFailed');
  else if (on) $('status').textContent = t('updateReady');
  else if (last && last.checkedAt) $('status').textContent = t('upToDate') + ' · ' + ago(last.checkedAt);
  else $('status').textContent = t('upToDate');
}

chrome.storage.local.get(['floziumUpdate', 'floziumLastCheck']).then(show);

// Is the Windows updater helper installed? (Firefox has no helper.)
if (chrome.runtime.sendNativeMessage) {
  chrome.runtime.sendMessage({ type: 'helper-status' }).then(s => {
    const el = $('auto'); el.hidden = false; el.textContent = '';
    if (s && s.ok) {
      const b = document.createElement('b'); b.textContent = t('autoOn'); el.append(b);
    } else {
      el.append(t('autoOff') + ' ');
      const a = document.createElement('a');
      a.href = 'https://flozium.com/' + lang + '/install#auto'; a.target = '_blank'; a.textContent = t('autoSetup');
      el.append(a);
    }
  }).catch(() => {});
}
$('check').addEventListener('click', async () => {
  const btn = $('check');
  btn.disabled = true; btn.textContent = t('checking');
  await chrome.runtime.sendMessage({ type: 'check-update' }).catch(() => {});
  show(await chrome.storage.local.get(['floziumUpdate', 'floziumLastCheck']));
  btn.disabled = false; btn.textContent = t('checkNow');
});
