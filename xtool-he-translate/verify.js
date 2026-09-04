'use strict';
/* One-shot: inject the engine into all current page targets, then report
   how many Hebrew dictionary values now appear on screen (proof it worked).
   The injected engine keeps running on its own afterwards. */
const CDP = require('chrome-remote-interface');
const fs = require('fs');
const path = require('path');

const PORT = parseInt(process.env.XTOOL_DEBUG_PORT || '9222', 10);
const dict = JSON.parse(fs.readFileSync(path.join(__dirname, 'dict.he.json'), 'utf8'));
const engine = fs.readFileSync(path.join(__dirname, 'engine.js'), 'utf8');
const payload = engine.replace('__DICT__', JSON.stringify(dict));
const values = Object.values(dict);

(async () => {
  let list;
  try { list = await CDP.List({ port: PORT }); }
  catch (e) { console.log('CDP not reachable on ' + PORT + ': ' + e.message); process.exit(1); }

  const pages = list.filter(t => t.type === 'page' && t.webSocketDebuggerUrl);
  console.log('page targets:', pages.length);

  for (const t of pages) {
    let c;
    try {
      c = await CDP({ target: t.webSocketDebuggerUrl });
      await c.Runtime.enable();
      await c.Runtime.evaluate({ expression: payload });
      await new Promise(r => setTimeout(r, 600));
      const check = 'JSON.stringify((function(){' +
        'var vals=' + JSON.stringify(values) + ';' +
        'var txt=document.body?document.body.innerText:"";' +
        'var hits=[];for(var i=0;i<vals.length;i++){if(vals[i]&&txt.indexOf(vals[i])>=0)hits.push(vals[i]);}' +
        'return {active:!!window.__heTr,title:document.title,hebrewHits:hits.length,sample:hits.slice(0,14)};' +
        '})())';
      const r = await c.Runtime.evaluate({ expression: check, returnByValue: true });
      const info = JSON.parse(r.result.value);
      console.log('— ' + (t.url || ''));
      console.log('   active=' + info.active + '  hebrewTermsOnScreen=' + info.hebrewHits);
      if (info.sample.length) console.log('   sample: ' + info.sample.join(' · '));
      await c.close();
    } catch (e) {
      console.log('— ' + (t.url || '') + '  ERROR: ' + e.message);
      if (c) { try { await c.close(); } catch (_) {} }
    }
  }
  process.exit(0);
})();
