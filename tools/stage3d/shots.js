// the whole page as a phone shows it, with its buttons
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});let i=0;
for(const [w,h,t,v,d] of JSON.parse(process.argv[2])){ const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:d||1});p.on('pageerror',e=>console.log('ERR',e.message)); await p.goto('file://'+require('path').join(__dirname,'web/index.html'));await p.waitForFunction(()=>window.READY,undefined,{timeout:60000}); await p.evaluate(([t,v])=>SHOW(t,v),[t,v]); await p.screenshot({path:'p'+(i++)+'.png'}); await p.close(); }
await b.close();})();
