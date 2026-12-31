// Beats, bars and tempo (trackBars): a song of three parts at 88, 96 and 105 BPM with a rest of three bars between them,
// played a little loosely and with some hits missing. The tempo on the kit follows the part being played.
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:375,height:667}});const er=[];p.on('pageerror',e=>er.push(e.message));let bad=0;const ok=(c,m)=>{console.log(c?'ok  ':'FAIL',m);if(!c)bad++;};
await p.goto('http://localhost:8766/index.html');
const r=await p.evaluate(async()=>{let q=7;const rnd=()=>(q=q*16807%2147483647)/2147483647;const S=__drum,H=[],D=[];let T=0.8;const at=[];
  for(const [bpm,bars] of [[88,20],[96,18],[105,22]]){const P=60/bpm;at.push(T);for(let n=0;n<bars;n++){D.push(T);const hit=(x,d,v)=>{if(rnd()<(d===2?0.12:0.04))return;H.push({t:T+x*P+(rnd()-0.5)*0.016,d,v:v||0.8});};
    if(n%8===0)hit(0,8);for(let e=0;e<8;e++)if(!(n%8===0&&e===0))hit(e/2,2,0.6);hit(0,0);hit(1.5,0);hit(2,0);hit(1,1);hit(3,1);if(n%8===7)for(let f=0;f<4;f++)hit(3+f/4,4+(f>>1));T+=4*P;}T+=12*P;}
  H.sort((a,b)=>a.t-b.t);const dur=T+2,t0=performance.now(),b=await findBars(H,dur,S.fileToken),ms=performance.now()-t0;
  // kick and snare in turns, eighths on the hi-hat: too slow a count gets its missing beats, and never a snare on "1"
  const turns={}; for(const bpm of [138,98,196]){ const P=60/bpm,X=[]; for(let i=0;i<160;i++){ X.push({t:1+i*P,d:i%2,v:.8}); X.push({t:1+i*P,d:2,v:.6}); if(i%4===0) X.push({t:1+(i+.5)*P,d:0,v:.6}); if(i%32===0) X.push({t:1+i*P,d:8,v:.8}); } X.sort((a,b)=>a.t-b.t); const r=await findBars(X,1+161*P,S.fileToken); turns[bpm]=[Math.round(r.bpm), r.beats.filter((_,i)=>i>=r.down&&(i-r.down)%4===0&&_<1+158*P).every(t=>Math.abs((t-1)/P/2-Math.round((t-1)/P/2))<.1)]; }
  const downs=b.beats.filter((_,i)=>i>=b.down&&(i-b.down)%4===0),hitD=D.filter(d=>downs.some(x=>Math.abs(x-d)<0.04)).length;
  S.mode='buffer';S.duration=dur;S.hits=H;setBars({bars:b});buildTimeline();updateInfo();const tag=t=>{S.offset=t;paintTempo();return +document.getElementById('tempoNum').textContent;};
  const tags=[at[0]+5,at[1]+5,at[2]+5].map(tag),plan=SHEET.plan({title:'x',hands:true});S.offset=0;
  return{turns,ms,tempi:b.tempi,at,hitD,all:D.length,tags,info:document.getElementById('info').textContent,start:plan.tempo,marks:plan.marks,bars:plan.bars,few:await findBars(H.slice(0,5),10,S.fileToken)};});
ok(r.tempi.length===3&&[88,96,105].every((x,i)=>Math.abs(r.tempi[i][1]-x)<1),'three tempos '+JSON.stringify(r.tempi));
ok(r.hitD>=r.all-2,'bar lines where the bars start: '+r.hitD+' of '+r.all);
ok(r.tags.every((x,i)=>Math.abs(x-[88,96,105][i])<=1),'the tempo on the kit follows '+r.tags);ok(/8[78]–10[456]/.test(r.info),'info line '+r.info);
ok(Math.abs(r.start-88)<=1&&r.marks.length===2,'tempo marks on the sheet '+r.start+' '+JSON.stringify(r.marks));ok(r.few===null,'too few hits: no answer');
console.log('time',Math.round(r.ms),'ms');ok(r.turns[138][0]===138&&Object.values(r.turns).every(x=>x[1]),'the "1" is on a kick, never on a snare '+JSON.stringify(r.turns));{ const d=await p.evaluate(async()=>{ const X=[],P=60/165; for(let i=0;i<240;i++){ X.push({t:1+i*P,d:0,v:.9}); if(i%2) X.push({t:1+i*P,d:1,v:.8}); if(i%4===1) X.push({t:1+(i+.5)*P,d:1,v:.5}); if(i%16===0) X.push({t:1+i*P,d:8,v:.9}); } X.sort((a,b)=>a.t-b.t); const b=await findBars(X,1+240*P+1,__drum.fileToken); const f=b.beats[b.down]; return [b.bpm, ((f-1)/P)%4]; });
  ok(Math.abs(d[0]-165)<1&&Math.abs(d[1]-Math.round(d[1]))<.1&&Math.round(d[1])%4===0,'a freilach, the kick on every beat: 165 and not 82, and the bar starts with the crash '+JSON.stringify(d)); }
ok(!er.length,'no page errors '+er);await b.close();process.exit(bad?1:0);})();
