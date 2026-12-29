// node ear-fast.js: the ear in WebAssembly answers what the plain JavaScript answers, and the same sound always gives the same hits
const fs=require('fs'), path=require('path'), root=path.join(__dirname,'..'); const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
let a=html.indexOf('<script id="dsp"'); a=html.indexOf('>',a)+1; const src=html.slice(a,html.indexOf('</script>',a)); let fail=0; const ok=(c,m)=>{ console.log((c?'ok   ':'FAIL ')+m); if(!c) fail++; };
const load=s=>{ let out=null; const self={}, f=new Function('self','postMessage','__set',s.replace("'use strict';",'')+';return {earNet:earNet, percentile:percentile, run:self.onmessage, MODEL:MODEL};'); self.postMessage=m=>{ if(m.type==='done') out=m; if(m.type==='error') throw new Error(m.message); }; const r=f(self); r.out=()=>out; return r; };
const fast=load(src), plain=load(src.replace('new WebAssembly.Instance','new WebAssembly.None')), M=JSON.parse(fs.readFileSync(path.join(root,'models/htd/hits.json'),'utf8')).ear;
let seed=1; const rnd=()=>{ seed=seed*16807%2147483647; return seed/2147483647; }, R=k=>Uint8Array.from({length:k},()=>rnd()*256|0), n=203, D={n,pic:[R(n*576),R(n*576)],low:R(n*48),ref:[[...R(36)],[...R(36)]],lref:[...R(24)]};
[['the site',fast.MODEL.ear],['the apps',M]].forEach(([w,m])=>{ const x=fast.earNet(D,m), y=plain.earNet(D,m); let e=0; x.forEach((v,i)=>v.forEach((p,c)=>{ e=Math.max(e,Math.abs(p-y[i][c])); })); ok(x.length===n && e<1e-4, 'the ear of '+w+', fast and plain: '+e.toExponential(1)); });
const long=Float32Array.from({length:200000},()=>rnd()); ok(fast.percentile(long,.9)===fast.percentile(long,.9),'a percentile of many numbers is always the same');
const sr=22050, s=new Float32Array(sr*40); for(let b=0;b<76;b++){ const t=Math.round((.3+b*.5)*sr); for(let i=0;i<sr*.12;i++) s[t+i]+=(b%2?(rnd()-.5)*Math.exp(-i/900):Math.sin(i*.018)*Math.exp(-i/1200))*.7; }
const go=()=>{ fast.run({data:{samples:s,sr,noModel:true}}); return JSON.stringify(fast.out().hits); }; const h1=go(), h2=go(); ok(h1===h2 && h1.length>200,'the same song, the same '+JSON.parse(h1).length+' hits');
process.exit(fail?1:0);
