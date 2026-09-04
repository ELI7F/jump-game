'use strict';
/* Extract unique short UI strings from all open xTool Studio windows,
   so we can build the Hebrew dictionary from the REAL on-screen text. */
const http = require('http');
const PORT = parseInt(process.env.XTOOL_DEBUG_PORT || '9222', 10);

function list() {
  return new Promise((res, rej) => {
    const r = http.get({ host: '127.0.0.1', port: PORT, path: '/json/list', timeout: 3000 }, (x) => {
      let d = ''; x.on('data', (c) => (d += c)); x.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } });
    });
    r.on('error', rej); r.on('timeout', () => { r.destroy(); rej(new Error('timeout')); });
  });
}

const EXPR =
  '(function(){var out={};try{' +
  'var w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,null,false),n;' +
  'while((n=w.nextNode())){var t=(n.nodeValue||"").trim();if(t&&t.length<=42&&/[A-Za-z]/.test(t))out[t]=1;}' +
  'document.querySelectorAll("[placeholder],[title],[aria-label]").forEach(function(e){' +
  '["placeholder","title","aria-label"].forEach(function(a){var v=e.getAttribute&&e.getAttribute(a);' +
  'if(v){v=(""+v).trim();if(v&&v.length<=42&&/[A-Za-z]/.test(v))out[v]=1;}});});' +
  '}catch(e){}return JSON.stringify(Object.keys(out));})()';

function dump(t) {
  return new Promise((res) => {
    let ws, done = false;
    const fin = (a) => { if (done) return; done = true; try { ws && ws.close(); } catch (e) {} res(a || []); };
    const to = setTimeout(() => fin([]), 6000);
    try {
      ws = new WebSocket(t.webSocketDebuggerUrl);
      ws.onopen = () => {
        ws.send(JSON.stringify({ id: 1, method: 'Runtime.enable' }));
        ws.send(JSON.stringify({ id: 2, method: 'Runtime.evaluate', params: { expression: EXPR, returnByValue: true } }));
      };
      ws.onmessage = (ev) => {
        let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (m.id === 2) { clearTimeout(to); let arr = []; try { arr = JSON.parse(m.result.result.value); } catch (e) {} fin(arr); }
      };
      ws.onerror = () => { clearTimeout(to); fin([]); };
    } catch (e) { clearTimeout(to); fin([]); }
  });
}

(async () => {
  let targets = [];
  try { targets = await list(); } catch (e) { console.log('no CDP on ' + PORT); process.exit(1); }
  const set = {};
  for (const t of targets) {
    if (t.type !== 'page' && t.type !== 'webview') continue;
    if (!t.webSocketDebuggerUrl) continue;
    const arr = await dump(t);
    arr.forEach((s) => (set[s] = 1));
  }
  const keys = Object.keys(set).sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
  console.log('=== ' + keys.length + ' unique UI strings ===');
  keys.forEach((k) => console.log(k));
  process.exit(0);
})();
