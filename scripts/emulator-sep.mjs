// On the CI emulator (scripts/emulator-check.sh, the x86_64 APK with page debugging on): opens the demo song's sound as if
// it were the user's own, so it goes through the better drum separation (StikkoSepPlugin), and writes what happened to
// shots/separation.txt: how long, when it could be played, how many hits, against the demo's known hits.
import {execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync,appendFileSync} from 'node:fs';
mkdirSync('shots',{recursive:true});
const APP='com.stikkodrum.app', log=(...a)=>{const s=a.join(' ');console.log(s);appendFileSync('shots/separation.txt',s+'\n');};
const adb=(...a)=>execFileSync('adb',a,{maxBuffer:1<<28,timeout:90000}), wait=ms=>new Promise(r=>setTimeout(r,ms));
const sh=c=>{try{return adb('shell',c).toString().trim();}catch(e){return 'ERR '+(e.stderr||e.message);}};
const shot=n=>{try{writeFileSync('shots/'+n+'.png',adb('exec-out','screencap','-p'));}catch(e){log('no picture',n);}};
async function page(){
  for(let i=0;i<60;i++){
    try{
      const pid=sh('pidof '+APP).split(' ')[0];
      if(/^\d+$/.test(pid)){adb('forward','tcp:9222','localabstract:webview_devtools_remote_'+pid);
        const t=(await(await fetch('http://127.0.0.1:9222/json')).json()).find(x=>x.type==='page');
        if(t){const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=()=>j(new Error('ws'));});
          let id=0;const w=new Map();ws.onmessage=m=>{const d=JSON.parse(m.data);
            if(d.method==='Runtime.consoleAPICalled'){const s=d.params.args.map(a=>a.value??a.description??'').join(' ');if(!/^(%c|Object$|console.groupEnd|\{|\s*$|Removing listener)/.test(s))log('  page:',s.slice(0,300));}
            if(w.has(d.id)){w.get(d.id)(d);w.delete(d.id);}};
          const send=(method,params)=>new Promise((r,j)=>{const k=++id;w.set(k,d=>d.error?j(new Error(d.error.message)):r(d.result));ws.send(JSON.stringify({id:k,method,params}));});
          await send('Runtime.enable',{});
          return async expression=>{const x=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});
            if(x.exceptionDetails)throw new Error(x.exceptionDetails.exception?.description||x.exceptionDetails.text);return x.result.value;};}}
    }catch(e){if(i%10===9)log('waiting for the page:',e.message);}
    await wait(2000);
  }
  throw new Error('the app page did not open');
}
let bad=0;const ok=(c,m)=>{log(c?'ok  ':'FAIL',m);if(!c)bad++;};
try{
  log('memory',sh('cat /proc/meminfo | head -2 | tr -s " "'),'cores',sh('nproc'));
  const ev=await page();
  log('available',await ev(`Promise.resolve(S.htdReady).then(()=>JSON.stringify({ok:!!S.htdOk,tag:S.htdTag,model:S.htdModelVer}))`));
  await ev(`localStorage.setItem('introSeen','1');document.getElementById('intro')&&(document.getElementById('intro').hidden=true);S.htdPatient=true;   // the emulator is far slower than a phone
    window.T={t0:0};window.T.go=fetch('demo/demo.mp3').then(r=>r.arrayBuffer()).then(ab=>{T.t0=performance.now();const iv=setInterval(()=>{const s=(performance.now()-T.t0)/1000;
      if(!T.play&&S.htdEarly){T.play=s;T.playHits=S.hits.length;} if(!S.loading&&!S.htdEarly&&S.hits.length){T.all=s;clearInterval(iv);}},200);
      loadFile(new File([ab],'emulator.mp3',{type:'audio/mpeg'}));});1`);
  let r;for(let i=0;i<200;i++){await wait(3000);r=JSON.parse(await ev(`JSON.stringify({play:T.play,playHits:T.playHits,all:T.all,hits:S.hits.length,prog:S.htdProg,stats:S.htdStats,htd:S.htd,why:S.sepWhy,msg:$('msg').textContent})`));if(i===6)shot('4-separating');if(r.all)break;}
  log(JSON.stringify(r));shot('5-separated');
  ok(r.all&&r.htd&&r.stats,'the song was separated by SCNet, all of it');ok(r.play<r.all,'it could be played before that');
  // the hits against the demo's own (made from its MIDI): each found one within 50 ms
  const m=JSON.parse(await ev(`fetch('demo/demo.json').then(r=>r.json()).then(d=>{const R=(d.hits||d).map(h=>Array.isArray(h)?h:[h.t,h.d]),out={};
    const fam=x=>x===3?2:x;for(const d0 of [0,1,2]){const a=R.filter(h=>[].concat(h[1]).some(x=>fam(x)===d0)).map(h=>h[0]),b=S.hits.filter(h=>fam(h.d)===d0).map(h=>h.t);
      const hit=a.filter(t=>b.some(u=>Math.abs(u-t)<.05)).length,right=b.filter(t=>a.some(u=>Math.abs(u-t)<.05)).length;out[['kick','snare','hihat'][d0]]={real:a.length,found:hit,shown:b.length,right};}return JSON.stringify(out);})`));
  log('hits',JSON.stringify(m));ok(m.kick.found>=.85*m.kick.real&&m.snare.found>=.8*m.snare.real,'kicks and snares are found');
  log(sh('dumpsys meminfo '+APP+' | grep -E "TOTAL PSS|Native Heap" | head -3'));
}catch(e){log('FAILED',e.message);bad++;shot('5-failed');}
try{log(adb('logcat','-d','-s','StikkoSep:V','AndroidRuntime:E','lowmemorykiller:I').toString().split('\n').slice(-25).join('\n'));}catch(e){}
log(bad?bad+' problems':'all fine');
process.exit(0);
