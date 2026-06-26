'use strict';
/* Injects a COLLECTOR into every window that remembers every string that ever
   appears (incl. transient sub-menus AND hover tooltips), into window.__heSeen.
   Cap raised to 300 chars to capture full tooltip/help sentences.
   Functions are window-scoped so re-injection updates behavior for the
   already-running interval/observer. Run this, hover/open things, then collect-read.js */
const http = require('http');
const PORT = parseInt(process.env.XTOOL_DEBUG_PORT || '9222', 10);

const COLLECTOR =
  '(function(){if(!window.__heSeen)window.__heSeen={};var CAP=300;' +
  'window.__heAdd=function(s){if(s==null)return;var t=(""+s).trim();if(t&&t.length<=CAP&&/[A-Za-z\\u0590-\\u05FF]/.test(t)&&!/^[\\u0590-\\u05FF\\s.,:%()\\d\\/-]+$/.test(t))window.__heSeen[t]=1;};' +
  'window.__heScan=function(doc){try{if(!doc||!doc.body)return;var w=doc.createTreeWalker(doc.body,NodeFilter.SHOW_TEXT,null,false),n;' +
  'while((n=w.nextNode()))window.__heAdd(n.nodeValue);' +
  'var els=doc.querySelectorAll("[placeholder],[title],[aria-label]");' +
  'for(var i=0;i<els.length;i++){["placeholder","title","aria-label"].forEach(function(a){var v=els[i].getAttribute&&els[i].getAttribute(a);if(v)window.__heAdd(v);});}' +
  'var ifr=doc.querySelectorAll("iframe");for(var f=0;f<ifr.length;f++){try{var cd=ifr[f].contentDocument;if(cd)window.__heScan(cd);}catch(e){}}}catch(e){}};' +
  'window.__heRun=function(){window.__heScan(document);};window.__heRun();' +
  'if(!window.__heScanTimer)window.__heScanTimer=setInterval(function(){window.__heRun();},400);' +
  'if(!window.__heScanObs){try{window.__heScanObs=new MutationObserver(function(){window.__heRun();});window.__heScanObs.observe(document.documentElement,{subtree:true,childList:true,characterData:true});}catch(e){}}})()';

function list() {
  return new Promise((res, rej) => {
    const r = http.get({ host: '127.0.0.1', port: PORT, path: '/json/list', timeout: 3000 }, (x) => {
      let d = ''; x.on('data', c => (d += c)); x.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } });
    }); r.on('error', rej); r.on('timeout', () => { r.destroy(); rej(new Error('timeout')); });
  });
}
function inject(t) {
  return new Promise((res) => {
    let ws, done = false; const fin = (ok) => { if (done) return; done = true; try { ws && ws.close(); } catch (e) {} res(ok); };
    const to = setTimeout(() => fin(false), 5000);
    try {
      ws = new WebSocket(t.webSocketDebuggerUrl);
      ws.onopen = () => { ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: COLLECTOR } })); setTimeout(() => { clearTimeout(to); fin(true); }, 500); };
      ws.onerror = () => { clearTimeout(to); fin(false); };
    } catch (e) { clearTimeout(to); fin(false); }
  });
}
(async () => {
  let ts = []; try { ts = await list(); } catch (e) { console.log('no CDP'); process.exit(1); }
  let n = 0;
  for (const t of ts) { if ((t.type === 'page' || t.type === 'webview') && t.webSocketDebuggerUrl) { if (await inject(t)) { n++; console.log('  collector → ' + (t.title || t.url || '').slice(0, 50)); } } }
  console.log('collector injected into ' + n + ' window(s) (cap 300). Hover tooltips / open menus, then run collect-read.js');
  process.exit(0);
})();
