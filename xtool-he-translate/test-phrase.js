'use strict';
/* Verifies the phrase layer actually translates sample SKUs in the live engine. */
const http = require('http');
const PORT = parseInt(process.env.XTOOL_DEBUG_PORT || '9222', 10);
function list() {
  return new Promise((res, rej) => {
    const r = http.get({ host: '127.0.0.1', port: PORT, path: '/json/list', timeout: 3000 }, (x) => {
      let d = ''; x.on('data', c => (d += c)); x.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } });
    }); r.on('error', rej);
  });
}
function ph(sku) {
  return 'function(){var t=' + JSON.stringify(sku) + ';var p=window.__hePhrases||[];var o=t;for(var i=0;i<p.length;i++){if(o.indexOf(p[i][0])>=0)o=o.split(p[i][0]).join(p[i][1]);}return o;}()';
}
const EXPR = 'JSON.stringify({active:!!window.__heTr,phraseCount:(window.__hePhrases||[]).length,' +
  's1:' + ph('1/8"(3mm) Light Purple MDF Board') + ',' +
  's2:' + ph('40oz(1183ml) Black to Silver Tumbler with Removable Handle') + ',' +
  's3:' + ph('1/32"(0.5mm) Brushed Stainless Steel') + ',' +
  's4:' + ph('Black PU Leather Keychain') + ',' +
  's5:' + ph('Glow in the Dark Heat Transfer Vinyl') + '})';
(async () => {
  let ts; try { ts = await list(); } catch (e) { console.log('no CDP'); process.exit(1); }
  const t = ts.find(x => x.type === 'page' && x.webSocketDebuggerUrl);
  if (!t) { console.log('no page target'); process.exit(1); }
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: EXPR, returnByValue: true } }));
  ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id === 1) { console.log(m.result.result.value); ws.close(); setTimeout(() => process.exit(0), 30); } };
  ws.onerror = () => { console.log('err'); process.exit(1); };
  setTimeout(() => { console.log('timeout'); process.exit(1); }, 6000);
})();
