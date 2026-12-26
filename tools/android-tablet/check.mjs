// Opens the app on a tablet emulator in several screen sizes, presses the main buttons through the WebView's
// debugging port and takes real screenshots (with the system bars), plus a list of anything cut or covered.
import {execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync,appendFileSync} from 'node:fs';
mkdirSync('shots',{recursive:true});
const APP='com.stikkodrum.app', LOG='shots/report.txt';
const log=(...a)=>{const s=a.join(' ');console.log(s);appendFileSync(LOG,s+'\n');};
const adb=(...a)=>execFileSync('adb',a,{maxBuffer:1<<28});
const sh=c=>{try{return adb('shell',c).toString().trim();}catch(e){return 'ERR '+(e.stderr||e.message);}};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const shot=n=>{try{writeFileSync('shots/'+n+'.png',adb('exec-out','screencap','-p'));}catch(e){log('shot failed',n);}};
async function page(){
  for(let i=0;i<60;i++){
    try{
      const pid=sh('pidof '+APP).split(' ')[0];
      if(/^\d+$/.test(pid)){adb('forward','tcp:9222','localabstract:webview_devtools_remote_'+pid);
        const l=await(await fetch('http://127.0.0.1:9222/json')).json(), t=l.find(x=>x.type==='page');
        if(t){const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=()=>j(new Error('ws'));});
          let id=0;const w=new Map();ws.onmessage=m=>{const d=JSON.parse(m.data);if(w.has(d.id)){w.get(d.id)(d);w.delete(d.id);}};
          const ev=(expression,ms=120000)=>new Promise((r,j)=>{const k=++id;const to=setTimeout(()=>j(new Error('timeout '+expression.slice(0,60))),ms);
            w.set(k,d=>{clearTimeout(to);const x=d.result;x?.exceptionDetails?j(new Error(x.exceptionDetails.exception?.description||x.exceptionDetails.text)):r(x?.result?.value);});
            ws.send(JSON.stringify({id:k,method:'Runtime.evaluate',params:{expression,awaitPromise:true,returnByValue:true,userGesture:true}}));});
          return {ev,close:()=>ws.close()};}}
    }catch(e){if(i%10===9)log('  waiting for the page:',e.message);}
    await wait(2000);
  }
  throw new Error('the app page did not open');
}
const CHECK=`(()=>{const o=[],d=document.createElement('div');d.style.cssText='position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';document.body.append(d);
 const s=getComputedStyle(d),ins=[s.paddingTop,s.paddingRight,s.paddingBottom,s.paddingLeft].map(parseFloat);d.remove();
 if(document.documentElement.scrollWidth>innerWidth+1)o.push('page wider');
 for(const e of document.querySelectorAll('button,.btn,h1')){const r=e.getBoundingClientRect();if(!r.width||getComputedStyle(e).visibility==='hidden')continue;const n=e.id||e.textContent.trim().slice(0,20);
  if(r.left<ins[3]-1||r.right>innerWidth-ins[1]+1)o.push('off '+n);if(r.top<ins[0]-1&&scrollY<1&&r.bottom>0)o.push('under the status bar '+n);
  if(e.clientWidth&&e.scrollWidth>e.clientWidth+2)o.push('cut '+n);}
 return JSON.stringify({w:innerWidth,h:innerHeight,dpr:devicePixelRatio,insets:ins,scroll:document.documentElement.scrollHeight-innerHeight,sound:S.ctx?S.ctx.state:'',problems:o});})()`;
// name, wm size (natural = landscape), density
const SCREENS=[['big11',null,null],['small9','1340x800','213'],['fold8','2208x1840','420']];
adb('install','-r','-g','out/app.apk');
log('android',sh('getprop ro.build.version.release'),'webview',sh('dumpsys webviewupdate | grep -i "Current WebView package"'));
log('default',sh('wm size'),sh('wm density'));
sh('settings put system accelerometer_rotation 0');
sh('settings put global window_animation_scale 0');
for(const [name,size,dens] of SCREENS)for(const nav of name==='big11'||name==='small9'?['gesture','buttons']:['gesture'])for(const rot of [0,1]){
  const id=[name,rot?'tall':'wide',nav].join('-');
  try{
    sh(size?'wm size '+size:'wm size reset');sh(dens?'wm density '+dens:'wm density reset');
    sh(`cmd overlay enable-exclusive --category com.android.internal.systemui.navbar.${nav==='gesture'?'gestural':'threebutton'}`);
    sh('settings put system user_rotation '+rot);sh('am force-stop '+APP);await wait(4000);
    sh(`am start -W -n ${APP}/.MainActivity`);
    let p=await page();
    await p.ev(`localStorage.setItem('introSeen','1');localStorage.setItem('lang','he');location.reload();1`).catch(()=>{});
    p.close();await wait(5000);p=await page();
    const step=async(n,js,ms=900)=>{if(js)await p.ev(js);await wait(ms);log(id,n,await p.ev(CHECK));shot(id+'-'+n);};
    await step('1start');
    await p.ev(`document.getElementById('demoBtn').click();new Promise(r=>{const t=setInterval(()=>{if(S.hits.length&&$('overlay').hidden){clearInterval(t);r(1)}},200)})`);
    await step('2song');
    if(nav==='gesture'){
      await p.ev(`$('playBtn').click();1`);await wait(4000);shot(id+'-3playing');await p.ev(`$('playBtn').click();1`);
      await step('4notes',`$('notesBtn').click();1`);
      await step('5export',`$('expBtn').click();1`);await p.ev(`$('expDone').click();1`);
      await step('6settings',`(getComputedStyle($('setBtn')).display!=='none'&&$('setBtn').getBoundingClientRect().width?$('setBtn'):$('setBtn2')).click();1`);await p.ev(`$('setSheet').hidden=true;1`);
      await step('7full',`$('fullBtn').click();1`);await p.ev(`$('fullExit').click();1`);
      await step('8snare',`$('bigSnareBtn').click();1`);
      if(name==='big11'&&!rot){ // turn the tablet while the song is open
        sh('am force-stop '+APP);
      }
    }else await step('3full',`$('fullBtn').click();1`);
    p.close();
  }catch(e){log(id,'FAILED',e.message);shot(id+'-failed');}
}
// turning the tablet with a song open: same song, right layout
try{
  sh('wm size reset');sh('wm density reset');sh('settings put system user_rotation 0');sh('am force-stop '+APP);await wait(3000);
  sh(`am start -W -n ${APP}/.MainActivity`);const p=await page();await wait(3000);
  await p.ev(`document.getElementById('demoBtn').click();new Promise(r=>{const t=setInterval(()=>{if(S.hits.length&&$('overlay').hidden){clearInterval(t);r(1)}},200)})`);
  for(const r of [1,0]){sh('settings put system user_rotation '+r);await wait(3500);log('turn',r,await p.ev(CHECK));shot('turn-'+(r?'tall':'wide'));}
}catch(e){log('turn FAILED',e.message);}
writeFileSync('shots/logcat.txt',execFileSync('bash',['-c','adb logcat -d | grep -iE "chromium|Capacitor|AndroidRuntime|FATAL" | tail -200 || true']));
