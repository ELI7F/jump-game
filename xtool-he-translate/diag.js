'use strict';
/* Diagnose where the panel text lives (top doc vs iframes) and whether
   the Hebrew translation actually applied. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const PORT = parseInt(process.env.XTOOL_DEBUG_PORT || '9222', 10);
const dict = JSON.parse(fs.readFileSync(path.join(__dirname, 'dict.he.json'), 'utf8'));
const VALS = JSON.stringify(Object.values(dict));

function list() {
  return new Promise((res, rej) => {
    const r = http.get({ host: '127.0.0.1', port: PORT, path: '/json/list', timeout: 3000 }, (x) => {
      let d = ''; x.on('data', (c) => (d += c)); x.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } });
    });
    r.on('error', rej); r.on('timeout', () => { r.destroy(); rej(new Error('timeout')); });
  });
}

const EXPR =
  'JSON.stringify((function(){' +
  'function txt(d){try{return d&&d.body?d.body.innerText:""}catch(e){return ""}}' +
  'var top=txt(document);var ifr=document.querySelectorAll("iframe");var acc=0,ifrText="";' +
  'for(var i=0;i<ifr.length;i++){try{var cd=ifr[i].contentDocument;if(cd){acc++;ifrText+="\\n"+txt(cd);}}catch(e){}}' +
  'var vals=' + VALS + ';function cHe(s){var c=0;for(var i=0;i<vals.length;i++){if(vals[i]&&s.indexOf(vals[i])>=0)c++;}return c;}' +
  'return {heActive:!!window.__heTr,iframes:ifr.length,accessibleIframes:acc,' +
  'topHasPower:top.indexOf("Power")>=0,topHebrew:cHe(top),' +
  'iframeHasPower:ifrText.indexOf("Power")>=0,iframeHebrew:cHe(ifrText),' +
  'topSample:top.replace(/\\s+/g," ").slice(0,140)};})())';

function probe(t) {
  return new Promise((res) => {
    let ws, done = false;
    const fin = (a) => { if (done) return; done = true; try { ws && ws.close(); } catch (e) {} res(a); };
    const to = setTimeout(() => fin(null), 6000);
    try {
      ws = new WebSocket(t.webSocketDebuggerUrl);
      ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: 'Runtime.enable' })); ws.send(JSON.stringify({ id: 2, method: 'Runtime.evaluate', params: { expression: EXPR, returnByValue: true } })); };
      ws.onmessage = (ev) => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } if (m.id === 2) { clearTimeout(to); let v = null; try { v = JSON.parse(m.result.result.value); } catch (e) {} fin(v); } };
      ws.onerror = () => { clearTimeout(to); fin(null); };
    } catch (e) { clearTimeout(to); fin(null); }
  });
}

(async () => {
  let targets = [];
  try { targets = await list(); } catch (e) { console.log('no CDP'); process.exit(1); }
  for (const t of targets) {
    if (t.type !== 'page' && t.type !== 'webview') continue;
    if (!t.webSocketDebuggerUrl) continue;
    const r = await probe(t);
    console.log('— ' + (t.title || t.url || '').slice(0, 45));
    console.log('   ' + (r ? JSON.stringify(r) : 'no response'));
  }
  process.exit(0);
})();
