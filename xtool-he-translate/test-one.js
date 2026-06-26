'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const PORT = parseInt(process.env.XTOOL_DEBUG_PORT || '9222', 10);
const dict = JSON.parse(fs.readFileSync(path.join(__dirname, 'dict.he.json'), 'utf8'));
const payload = fs.readFileSync(path.join(__dirname, 'engine.js'), 'utf8').replace('__DICT__', JSON.stringify(dict));
function list() {
  return new Promise((res, rej) => {
    const r = http.get({ host: '127.0.0.1', port: PORT, path: '/json/list', timeout: 3000 }, (x) => {
      let d = ''; x.on('data', c => (d += c)); x.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } });
    }); r.on('error', rej);
  });
}
(async () => {
  const ts = await list();
  const t = ts.find(x => x.type === 'page' && /Untitled/.test(x.title || '')) || ts.find(x => x.type === 'page');
  console.log('target:', t.title);
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  let id = 0; const send = (m, p) => ws.send(JSON.stringify({ id: ++id, method: m, params: p }));
  ws.onopen = () => { send('Runtime.enable'); send('Runtime.evaluate', { expression: payload }); };
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id === 2) {
      if (m.result && m.result.exceptionDetails) {
        console.log('!!! ENGINE THREW:', JSON.stringify(m.result.exceptionDetails).slice(0, 500));
      } else {
        console.log('eval ok, result type:', m.result && m.result.result && m.result.result.type);
      }
      send('Runtime.evaluate', { expression: 'JSON.stringify({heTr:!!window.__heTr, hasPowerEN:(document.body.innerText.indexOf("Power")>=0), hasPowerHE:(document.body.innerText.indexOf("עוצמה")>=0)})', returnByValue: true });
    }
    if (m.id === 3) { console.log('CHECK:', m.result.result.value); ws.close(); process.exit(0); }
  };
  ws.onerror = () => { console.log('wserr'); process.exit(1); };
  setTimeout(() => { console.log('timeout'); process.exit(1); }, 8000);
})();
