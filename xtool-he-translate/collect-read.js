'use strict';
/* Reads window.__heSeen from every window, then prints only strings NOT already
   in dict.he.json (the new / untranslated ones), longest first (surfaces tooltips). */
const http = require('http');
const fs = require('fs');
const path = require('path');
const PORT = parseInt(process.env.XTOOL_DEBUG_PORT || '9222', 10);

const dict = JSON.parse(fs.readFileSync(path.join(__dirname, 'dict.he.json'), 'utf8'));
const known = new Set(Object.keys(dict).map(k => k.trim().toLowerCase()));

function list() {
  return new Promise((res, rej) => {
    const r = http.get({ host: '127.0.0.1', port: PORT, path: '/json/list', timeout: 3000 }, (x) => {
      let d = ''; x.on('data', c => (d += c)); x.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } });
    }); r.on('error', rej); r.on('timeout', () => { r.destroy(); rej(new Error('timeout')); });
  });
}
function read(t) {
  return new Promise((res) => {
    let ws, done = false; const fin = (a) => { if (done) return; done = true; try { ws && ws.close(); } catch (e) {} res(a || []); };
    const to = setTimeout(() => fin([]), 5000);
    try {
      ws = new WebSocket(t.webSocketDebuggerUrl);
      ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: 'JSON.stringify(Object.keys(window.__heSeen||{}))', returnByValue: true } })); };
      ws.onmessage = (ev) => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } if (m.id === 1) { clearTimeout(to); let a = []; try { a = JSON.parse(m.result.result.value); } catch (e) {} fin(a); } };
      ws.onerror = () => { clearTimeout(to); fin([]); };
    } catch (e) { clearTimeout(to); fin([]); }
  });
}
(async () => {
  let ts = []; try { ts = await list(); } catch (e) { console.log('no CDP'); return; }
  const set = {};
  for (const t of ts) { if ((t.type === 'page' || t.type === 'webview') && t.webSocketDebuggerUrl) { (await read(t)).forEach(s => (set[s] = 1)); } }
  let neu = Object.keys(set).filter(s => !known.has(s.trim().toLowerCase()));
  neu.sort((a, b) => b.length - a.length);
  console.log('=== ' + neu.length + ' NEW (untranslated) strings, longest first ===');
  neu.forEach(k => console.log(k));
  setTimeout(() => process.exit(0), 50);
})();
