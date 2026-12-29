// The second look (secondLook in index.html) with the networks that ship: node test/second.js
// A plain rock beat is given as the hit model would answer it, with some of the answers spoiled.
const fs=require('fs'),vm=require('vm'),path=require('path'); const R=path.join(__dirname,'..'), h=fs.readFileSync(R+'/index.html','utf8'); const a=h.indexOf('<script id="dsp"'),b=h.indexOf('>',a)+1,c=h.indexOf('</script>',b);
const ctx={self:{},console,Float64Array,Uint8Array,Int32Array,Float32Array,Math}; vm.createContext(ctx); vm.runInContext(h.slice(b,c)+';this.TB=trackBars;this.SL=secondLook;this.K=SR/HOP;this.M=MODEL;',ctx);
const nets={site:ctx.M.second, apps:JSON.parse(fs.readFileSync(R+'/models/htd/hits.json','utf8')).second}; let bad=0; const ok=(x,t)=>{ console.log((x?'ok   ':'FAIL ')+t); if(!x) bad++; };
const BT=0.5, bars=16, rnd=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(7);
function song(spoil){ const ev=[]; for(let i=0;i<bars*8;i++){ const s=i%8, p=[.02,.02,.9,.03,.01,.01,.01,.04,.02]; if(s===0||s===4||s===5) p[0]=.97; if(s===2||s===6) p[1]=.95; spoil(p,i,s); ev.push({t:(0.5+i*BT/2)*ctx.K,p,vs:[1,1,1,1],ax:new Array(30).fill(0),x:0}); } return ev; }
function run(N, spoil){ const ev=song(spoil), sure=[]; ev.forEach(e=>e.p.forEach((v,d)=>{ if(v>.5) sure.push({t:e.t/ctx.K,d}); })); const B=ctx.TB(sure,0.5+bars*BT*4+1); return ctx.SL({ev,P:ev.map(e=>e.p)},B,N).map(x=>({i:Math.round((x.t-0.5)/(BT/2)),d:x.d})); }
const n=(H,d)=>H.filter(x=>d.includes(x.d)).length;
for(const k in nets){ const N=nets[k];
  let H=run(N,()=>{}); ok(n(H,[0])===48 && n(H,[1])===32 && n(H,[2])>=124 && n(H,[4,5,6,7,8,9])===0, k+': a clean beat stays as it is: '+[0,1,2].map(d=>n(H,[d])).join(' ')+', others '+n(H,[4,5,6,7,8,9]));
  const lost=[]; H=run(N,(p,i)=>{ if(rnd()<.2){ p[2]=.3; lost.push(i); } }); const back=lost.filter(i=>H.some(x=>x.i===i&&x.d===2)).length; ok(back>=lost.length*.7, k+': hi-hats half heard at their steady place: '+back+' of '+lost.length+' are written');
  H=run(N,(p,i,s)=>{ if(p[0]>.5) p[5]=.35+.35*rnd(); }); ok(n(H,[4,5,6])<=6, k+': a tom heard under every kick: '+n(H,[4,5,6])+' written, of 48');
  const fill=(p,i)=>{ if(i%32>=28){ p[2]=.05; p[0]=.03; p[1]=.05; p[4]=.48; p[5]=.4; p[6]=.45; } }, f1=n(run(Object.assign({},N,{any:null}),fill),[4,5,6]), f2=n(run(N,fill),[4,5,6]);
  ok(f2>f1, k+': a fill every fourth bar on toms, not surely which one: '+f2+' written of 16, '+f1+' without N.any');
  H=run(N,(p,i,s)=>{ if(i===37) p[8]=.6; }); ok(n(H,[8,9])===0, k+': one crash half heard in mid-bar: '+n(H,[8,9])+' written');
}
console.log(bad?bad+' failed':'all passed'); process.exit(bad?1:0);
