'use strict';
/* he-translate injector (raw CDP over Node's built-in WebSocket — no deps).
   Connects to xTool Studio's --remote-debugging-port and injects the engine
   into every page window. Per-window 6s timeout so nothing can hang.
   Re-injects every tick (engine self-guards), so it survives reloads and
   catches new windows. Also reports how many Hebrew terms ended up on screen. */

const fs = require('fs');
const path = require('path');
const http = require('http');

const PORT = parseInt(process.env.XTOOL_DEBUG_PORT || '9222', 10);
const dict = JSON.parse(fs.readFileSync(path.join(__dirname, 'dict.he.json'), 'utf8'));
let phrases = {};
try { phrases = JSON.parse(fs.readFileSync(path.join(__dirname, 'phrases.he.json'), 'utf8')); } catch (e) {}
const engine = fs.readFileSync(path.join(__dirname, 'engine.js'), 'utf8');
const payload = engine.replace('__DICT__', JSON.stringify(dict)).replace('__PHRASES__', JSON.stringify(phrases));
const VALUES = JSON.stringify(Object.values(dict));
const loggedOk = new Set();

function listTargets() {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: '127.0.0.1', port: PORT, path: '/json/list', timeout: 3000 }, (r) => {
      let d = '';
      r.on('data', (c) => (d += c));
      r.on('end', () => { try { resolve(JSON.parse(d)); } catch (e) { reject(e); } });
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('timeout')); });
  });
}

function injectTarget(t) {
  return new Promise((resolve) => {
    let ws, settled = false;
    const finish = (r) => { if (settled) return; settled = true; try { ws && ws.close(); } catch (e) {} resolve(r); };
    const to = setTimeout(() => finish(null), 6000);
    const check =
      'JSON.stringify((function(){var vals=' + VALUES + ';' +
      'var txt=document.body?document.body.innerText:"";var h=0;' +
      'for(var i=0;i<vals.length;i++){if(vals[i]&&txt.indexOf(vals[i])>=0)h++;}' +
      'return {active:!!window.__heTr,hits:h};})())';
    try {
      ws = new WebSocket(t.webSocketDebuggerUrl);
      ws.onopen = () => {
        ws.send(JSON.stringify({ id: 1, method: 'Page.addScriptToEvaluateOnNewDocument', params: { source: payload } }));
        ws.send(JSON.stringify({ id: 2, method: 'Runtime.evaluate', params: { expression: payload } }));
        setTimeout(() => {
          try { ws.send(JSON.stringify({ id: 3, method: 'Runtime.evaluate', params: { expression: check, returnByValue: true } })); } catch (e) {}
        }, 400);
      };
      ws.onmessage = (ev) => {
        let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (m.id === 3) {
          clearTimeout(to);
          let info = { active: true, hits: -1 };
          try { info = JSON.parse(m.result.result.value); } catch (e) {}
          finish(info);
        }
      };
      ws.onerror = () => { clearTimeout(to); finish(null); };
    } catch (e) { clearTimeout(to); finish(null); }
  });
}

let waiting = true;
async function tick() {
  let targets = [];
  try { targets = await listTargets(); waiting = false; }
  catch (e) {
    if (waiting) console.log('  ... waiting for xTool Studio on CDP port ' + PORT);
    return setTimeout(tick, 2500);
  }
  for (const t of targets) {
    if (t.type !== 'page' && t.type !== 'webview') continue;
    if (!t.webSocketDebuggerUrl) continue;
    const r = await injectTarget(t);
    if (r && !loggedOk.has(t.id)) {
      loggedOk.add(t.id);
      console.log('  ✓ injected → ' + (t.title || t.url || '').slice(0, 50) + '  | hebrewTermsOnScreen=' + r.hits);
    }
  }
  setTimeout(tick, 2500);
}

console.log('[he-translate] raw-ws injector started. Watching CDP port ' + PORT + '. Keep open; Ctrl+C to stop.');
tick();
