// Settings → "Send feedback" opens an e-mail to the app's address with the version and device details.
const {chromium}=require('playwright');
(async()=>{ const b=await chromium.launch(); let ok=true; const errs=[];
  for(const lang of ['he','en']){
    const p=await b.newPage({viewport:{width:390,height:844}}); p.on('pageerror',e=>errs.push(e.message));
    await p.addInitScript(l=>{ localStorage.setItem('introSeen','1'); localStorage.setItem('lang',l);
      HTMLAnchorElement.prototype.click=function(){ window.__mail=this.href; }; }, lang);
    await p.goto('http://localhost:8766/index.html'); await p.waitForTimeout(400);
    await p.click('#setBtn'); await p.waitForTimeout(300);
    const vis=await p.isVisible('#setFeedback'); await p.screenshot({path:`test/feedback-${lang}.png`});
    await p.click('#setFeedback'); const href=await p.evaluate(()=>window.__mail||'');
    const body=decodeURIComponent((href.split('body=')[1]||''));
    const good=vis && href.startsWith('mailto:stikkodrum@gmail.com?subject=') && /StikkoDrum \d+\.\d+\.\d+/.test(body) && body.includes('screen ');
    console.log(lang, good?'ok':'FAIL', '|', decodeURIComponent(href.split('subject=')[1].split('&')[0]), '|', body.split('\n').filter(Boolean).slice(0,3).join(' / ').slice(0,160));
    ok=ok&&good; await p.close();
  }
  console.log(errs.length?'errors '+errs.join('; '):'no page errors', ok?' all passed':' FAILED'); await b.close(); process.exit(ok?0:1); })();
