// The anonymous usage count (app.js: usage): only the web version on tzvieitan41.github.io sends it, one count when
// the app opens and one event per song opened, with no song or file names; nothing when the browser asks not to be
// tracked. Here the live address is served from the local copy, and the counter's requests are caught, not sent.
// Usage: node test/usage.js   (server on :8766, like the other tests)
const {chromium}=require('playwright');
(async()=>{
  let fails=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fails++; };
  const b=await chromium.launch();
  async function open(gpc){
    const ctx=await b.newContext({serviceWorkers:'block', viewport:{width:375,height:667}}), p=await ctx.newPage(), sent=[];
    await ctx.route('https://tzvieitan41.github.io/stikkodrum/**', async r=>{
      const u=new URL(r.request().url()), res=await r.fetch({url:'http://localhost:8766'+u.pathname.replace('/stikkodrum','')+u.search});
      r.fulfill({response:res});
    });
    await ctx.route('https://stikkodrum.goatcounter.com/**', r=>{ sent.push(r.request().url()); r.fulfill({status:200, contentType:'image/gif', body:Buffer.from('R0lGODlhAQABAAAAACw=','base64')}); });
    // a person's browser, not an automated one (the counter skips navigator.webdriver)
    await p.addInitScript(g=>{ localStorage.setItem('introSeen','1'); Object.defineProperty(navigator,'webdriver',{get:()=>false}); if(g) Object.defineProperty(navigator,'globalPrivacyControl',{get:()=>true}); }, gpc);
    await p.goto('https://tzvieitan41.github.io/stikkodrum/index.html'); await p.waitForTimeout(800);
    return {ctx, p, sent};
  }
  let {ctx, p, sent}=await open(false);
  ok(sent.length===1 && /[?&]p=%2Fstikkodrum%2F(&|$)/.test(sent[0]) && !/e=true/.test(sent[0]), 'opening the web app sends one count ('+sent.length+')');
  await p.click('#demoBtn');
  await p.waitForFunction(()=>window.__drum && __drum.hits.length>0, null, {timeout:60000});
  const ev=sent.slice(1);
  ok(ev.length===1 && /[?&]p=demo&e=true/.test(ev[0]), 'opening the demo song sends one event "demo"');
  ok(sent.every(u=>!/demo\.mp3|%D7%A9%D7%99%D7%A8/.test(u)), 'no song or file names in what is sent');
  await ctx.close();
  ({ctx, p, sent}=await open(true));
  await p.click('#demoBtn'); await p.waitForFunction(()=>window.__drum && __drum.hits.length>0, null, {timeout:60000});
  ok(sent.length===0, 'a browser that asks not to be tracked sends nothing');
  await ctx.close();
  // anywhere else (tests, other copies) nothing is sent either
  const p2=await b.newPage(); const other=[]; p2.on('request', r=>{ if(/goatcounter/.test(r.url())) other.push(r.url()); });
  await p2.addInitScript(()=>{ localStorage.setItem('introSeen','1'); Object.defineProperty(navigator,'webdriver',{get:()=>false}); }); await p2.goto('http://localhost:8766/index.html'); await p2.waitForTimeout(800);
  ok(other.length===0, 'a copy on another address sends nothing');
  await b.close(); console.log(fails ? fails+' FAILED' : 'all passed'); process.exit(fails?1:0);
})();
