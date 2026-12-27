// The separation engine (vendor/ort-wasm-*) on a bad connection. Its own little server drops the connection when told to.
// 1) a short break: the engine is asked for again and the song is separated. 2) a long break: the message says it is the
// connection, not the phone. 3) after an update of the app the engine is still on the phone, so the network is not needed.
const {chromium}=require('playwright'), http=require('http'), fs=require('fs'), path=require('path');
const ROOT=path.join(__dirname,'..'), T={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.wasm':'application/wasm','.json':'application/json','.webmanifest':'application/json'};
let drop=0, sw=null, asked=0;
const srv=http.createServer((q,r)=>{ let u=decodeURIComponent(q.url.split('?')[0]); if(u==='/') u='/index.html';
  if(/ort-wasm/.test(u)){ if(/mjs$/.test(u)) asked++; if(drop>0){ drop--; q.socket.destroy(); return; } }
  if(u==='/sw.js' && sw){ r.writeHead(200,{'content-type':T['.js'],'cache-control':'no-store'}); return r.end(sw); }
  fs.readFile(ROOT+u,(e,d)=>{ if(e){ r.writeHead(404,{'content-type':'text/html'}); return r.end('no'); } r.writeHead(200,{'content-type':T[path.extname(u)]||'application/octet-stream','cache-control':'no-store'}); r.end(d); }); });
(async()=>{ await new Promise(k=>srv.listen(8791,k)); const b=await chromium.launch(); let ok=true; const is=(n,g,x)=>{ ok=ok&&!!g; console.log(g?'ok  ':'FAIL',n,x===undefined?'':JSON.stringify(x)); };
  const wav=n=>{ const f='/tmp/engine-'+n+'.wav'; require('child_process').execSync(`ffmpeg -v error -y -ss ${n*3} -t 9 -i ${ROOT}/demo/demo.mp3 ${f}`); return f; };
  async function fresh(){ const c=await b.newContext({viewport:{width:390,height:844}}), p=await c.newPage(); p.on('pageerror',e=>is('no page error',false,e.message));
    await p.addInitScript(()=>{ localStorage.setItem('introSeen','1'); localStorage.setItem('lang','he'); });
    await p.goto('http://localhost:8791/'); await p.evaluate(()=>navigator.serviceWorker.ready); await p.waitForFunction(()=>navigator.serviceWorker.controller); await p.waitForTimeout(300); return p; }
  async function open(p,n){ await p.evaluate(()=>{ __drum.sepWhy=''; }); await p.setInputFiles('#file',wav(n)); await p.waitForTimeout(400);
    await p.waitForFunction(()=>!__drum.loading && __drum.hits.length>0 && document.getElementById('overlay').hidden, undefined, {timeout:120000});
    return p.evaluate(()=>({sep:__drum.sepOk, why:(__drum.sepWhy||'').slice(0,170), msg:document.getElementById('msg').textContent})); }
  let p=await fresh(), r;
  drop=7; r=await open(p,0); is('a short break: separated all the same', r.sep, r);
  p=await fresh(); drop=1e9; r=await open(p,1); is('a long break: not separated', !r.sep, r); is('the message is about the connection', /אינטרנט/.test(r.msg));
  const note=async()=>{ await p.evaluate(()=>{ const c=document.getElementById('problemCard'); if(c) c.remove(); }); await p.click('#expBtn'); await p.waitForTimeout(300); const x=await p.evaluate(()=>[document.getElementById('expNote').textContent, document.getElementById('expNote').className]); if(process.env.SHOT) await p.screenshot({path:process.env.SHOT}); await p.click('#expDone'); return x; };
  let n=await note(); is('the export window warns about the page', /לא הופרדו/.test(n[0]) && /bad/.test(n[1]), n);
  r=await p.evaluate(()=>fetch('vendor/ort-wasm-simd-threaded.mjs').then(x=>x.status+' '+x.headers.get('content-type'),e=>'network error')); is('what a page gets for the engine then', r==='network error', r);
  drop=0; r=await open(p,1); is('the same song again, with a connection: separated', r.sep, r); n=await note(); is('and no warning then', !/bad/.test(n[1]));
  sw=fs.readFileSync(ROOT+'/sw.js','utf8').replace(/drummer-v\d+/,'drummer-v99999'); asked=0;
  await p.evaluate(async()=>{ const g=await navigator.serviceWorker.getRegistration(); await g.update(); }); await p.waitForFunction(async()=>{ const k=await caches.keys(); return k.includes('drummer-v99999') && k.filter(x=>/^drummer/.test(x)).length===1; }, undefined, {timeout:30000});
  await p.reload(); await p.waitForTimeout(500); drop=1e9; r=await open(p,2); is('after an update, with no connection to the engine: separated', r.sep, r);
  console.log(ok?'all passed':'FAILED'); await b.close(); srv.close(); process.exit(ok?0:1); })();
