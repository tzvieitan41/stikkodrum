'use strict';
// Export of the drum notation: a printable sheet (PDF, vector), pictures of its pages (PNG) and a MIDI file.
// Everything is made on the device, with no library. The notes themselves are drawn by notation.js (NOTA.printBar),
// on a canvas or on PdfPage, which takes the same drawing calls and writes them as PDF operators.
var SHEET=(function(){
  var U=0.5;                    // the page is laid out in half points: with a staff space of 10 the pen widths come out right
  var G=10, MARGIN=76, CLEF=44, SIG=34, PER_ROW=4;
  function paper(){ return /-(US|CA|MX|CO|CL|VE|PH)\b/i.test(navigator.language||'') ? [1224,1584] : [1190,1684]; }   // Letter, or A4

  // ---- which bars, on which page and row ----
  // opts: {title, hands, from, to (seconds, for a section)}
  function plan(opts){
    var M=NOTA.model(); if(!M) return null;
    var n, first=1e9, last=-1, lo=M.down>0?-1:0, hi=Math.floor((M.nb-1-M.down)/4), k0=function(n){ return M.down+4*n; };
    var rest=function(n){ if(M.fill(n)) return false; for(var k=k0(n);k<k0(n)+4;k++) if(!NOTA.empty(k)) return false; return true; };
    for(n=lo;n<=hi;n++) if(!rest(n)){ first=Math.min(first,n); last=n; }
    if(last<first) return null;
    if(first>=0) first=0;                                  // a song whose drums come in late starts with a rest of so many bars
    if(opts.to>opts.from){ first=Math.max(first, Math.floor((M.fb(opts.from)+0.15-M.down)/4)); last=Math.min(last, Math.max(first, Math.floor((M.fb(opts.to)-0.15-M.down)/4))); }
    var items=[]; for(n=first;n<=last;n++){ var r=0; while(n+r<=last && rest(n+r)) r++;
      if(r>1){ items.push({n:n, rest:r}); n+=r-1; } else items.push({n:n, k0:k0(n), rest:r}); }
    var P=paper(), rowH=(opts.hands?16.2:14.6)*G, rows=[], pages=[], i, per=PER_ROW;
    var cut=function(n){ per=n; rows=[]; for(i=0;i<items.length;i+=n) rows.push(items.slice(i,i+n)); };
    // the tempo at the start, and the bars where the song goes on in another one
    var tp=(window.S && S.tempi || []).map(function(x){ return [Math.max(first, Math.round((M.fb(x[0])-M.down)/4)), Math.round(x[1])]; }).filter(function(x){ return x[0]<=last; }), start=Math.round(60/M.period), marks=[];
    tp.forEach(function(x,i){ if(!i || x[0]<=first) start=x[1]; else if(!marks.length ? x[1]!==start : x[1]!==marks[marks.length-1][1]) marks.push(x); });
    var lay=function(h){ var y=248, a=[[]]; rows.forEach(function(row){ if(y+h>P[1]-70){ a.push([]); y=54; } a[a.length-1].push({y:y, items:row}); y+=h; }); return a; };
    cut(PER_ROW); pages=lay(rowH);
    // Sixteenths in most of the bars: three bars to a row, so that the heads stand apart, when that takes no more paper
    var busy=items.filter(function(it){ return !it.rest && NOTA.busy(it.k0); }).length, four=[pages,rows];
    if(busy>0.4*items.length && items.length>PER_ROW){ cut(3); pages=lay(rowH); if(pages.length>four[0].length){ pages=four[0]; rows=four[1]; per=PER_ROW; } }
    // A last page with one row on it looks like a mistake. Rows a little closer together, if that saves the page: never so
    // close that what is written over a row (a "fill", another tempo) meets the letters or the kicks of the row above.
    var least=Math.max(0.9*rowH, (opts.hands?148:123)+(marks.length?12:6)+3), h;
    for(h=rowH-2;h>=least && pages.length>1;h-=2){ var tight=lay(h); if(tight.length<pages.length){ pages=tight; break; } }
    // and if it does not: three rows on the last page, from the one before it
    var z=pages[pages.length-1], w=pages[pages.length-2];
    if(w && z.length<3 && w.length>5){ h=w[1].y-w[0].y; while(z.length<3) z.unshift(w.pop()); z.forEach(function(r,j){ r.y=54+j*h; }); }
    return {M:M, tempo:start, marks:marks, W:P[0], H:P[1], per:per, pages:pages, title:opts.title||'', hands:opts.hands, colors:!!opts.colors, bars:last-first+1, last:last, used:M.used};
  }

  function drawPage(c, D, p){
    var W=D.W, H=D.H, L=MARGIN, R=W-MARGIN, PER=D.per||PER_ROW, bw=(R-L-CLEF-SIG)/PER, Yb=function(y){ return y+9.4*G; };
    var ink='#111', line=function(x1,y1,x2,y2,w,col){ c.strokeStyle=col||ink; c.lineWidth=w; c.lineCap='butt'; c.beginPath(); c.moveTo(x1,y1); c.lineTo(x2,y2); c.stroke(); };
    var text=function(s,x,y,size,o){ o=o||{}; c.fillStyle=o.col||ink; c.font=(o.w||400)+' '+size+'px '+(o.f||'Helvetica,Arial,sans-serif'); c.textAlign=o.a||'left'; c.textBaseline='alphabetic'; c.fillText(s,x,y); };
    var mark=function(bpm, x, y, z, stem){ c.fillStyle=ink; c.save(); c.translate(x+7*z,y-5*z); c.rotate(-0.35); c.beginPath(); c.ellipse(0,0,6.6*z,4.7*z,0,0,2*Math.PI); c.fill(); c.restore(); line(x+13*z,y-7*z,x+13*z,y-(stem||32)*z,1.6*z);
      text('= '+bpm, x+22*z, y, 22*z, {w:700}); };
    if(p===0){
      var fs=44; c.font='700 '+fs+'px Helvetica,Arial,sans-serif'; var tw=c.measureText(D.title).width; if(tw>R-L) fs=Math.max(20, fs*(R-L)/tw);
      text(D.title, W/2, 100, fs, {a:'center', w:700});
      legend(c, D, W/2, 122);
      mark(D.tempo, L, D.pages[0][0].y+4, 1);
    }
    D.pages[p].forEach(function(row, ri){
      var y=row.y, b=Yb(y), x=L+CLEF+SIG, end=x+row.items.length*bw, s, sig=(p===0&&ri===0);
      if(!sig){ x-=SIG; }
      var w=(sig?bw:(R-L-CLEF)/PER), sum=0, ws=row.items.map(function(it){ var a=it.rest ? 4 : NOTA.room(it.k0); sum+=a; return a; }), xs=[x];   // a bar with 16ths is wider than its neighbours
      end=x+row.items.length*w; ws=ws.map(function(a){ return a/sum*(end-x); }); ws.forEach(function(a,i){ xs.push(xs[i]+a); });
      for(s=0;s<5;s++) line(L,b-s*G,end,b-s*G,1);
      line(L,b,L,b-4*G,1.4);
      c.fillStyle=ink; c.fillRect(L+15,b-3*G,5,2*G); c.fillRect(L+25,b-3*G,5,2*G);          // the percussion clef
      if(sig){ text('4',L+CLEF+12,b-2*G-1,28,{a:'center',w:700,f:'Times New Roman,Times,serif'}); text('4',L+CLEF+12,b-1,28,{a:'center',w:700,f:'Times New Roman,Times,serif'}); }
      if(row.items[0].n>0) text(String(row.items[0].n+1), L, b-4*G-9, 16, {col:'#555'});
      row.items.forEach(function(it, i){
        var x0=xs[i], w=ws[i], last=(it.n+Math.max(1,it.rest)-1===D.last);
        if(!(it.rest>1) && D.M.fill(it.n)) text(t('fillMark'), x0+w/2, y+5, 15, {a:'center', w:600, col:'#555'});
        D.marks.forEach(function(m){ if(m[0]>=it.n && m[0]<it.n+Math.max(1,it.rest)) mark(m[1], x0+6, y+6, 0.7, 25); });
        if(it.rest>1){ c.fillStyle=ink; c.fillRect(x0+w*0.2,b-2.45*G,w*0.6,0.9*G); line(x0+w*0.2,b-3*G,x0+w*0.2,b-G,2); line(x0+w*0.8,b-3*G,x0+w*0.8,b-G,2);
          text(String(it.rest), x0+w/2, b-4*G-8, 26, {a:'center',w:700,f:'Times New Roman,Times,serif'}); }
        else if(it.rest){ c.fillStyle=ink; c.fillRect(x0+w/2-0.7*G,b-3*G,1.4*G,0.55*G); }
        else NOTA.printBar(c, {g:G, x:x0+1.6*G, y:y, w:w-1.9*G, k0:it.k0, hands:D.hands, colors:D.colors});
        if(last){ line(x0+w-8,b,x0+w-8,b-4*G,1.4); line(x0+w-2.5,b,x0+w-2.5,b-4*G,5); } else line(x0+w,b,x0+w,b-4*G,1.4);
      });
    });
    text('StikkoDrum', L, H-34, 17, {col:'#777'}); text((p+1)+' / '+D.pages.length, R, H-34, 17, {col:'#777', a:'right'});
  }
  // what each note is: a small staff with every instrument of the song at its place, and its name under it
  function legend(c, D, xm, y){
    var ds=[8,9,7,3,2,4,5,1,6,0].filter(function(d){ return D.used[d]>0 && !(d===9 && D.used[8]>0); }), step=Math.min(112,(D.W-2*MARGIN)/ds.length), x=xm-step*ds.length/2, g=6.4, i, s, b=y+9.4*g-6;
    for(s=0;s<5;s++){ c.strokeStyle='#999'; c.lineWidth=0.8; c.beginPath(); c.moveTo(x,b-s*g); c.lineTo(x+step*ds.length,b-s*g); c.stroke(); }
    ds.forEach(function(d,i){ var cx=x+step*(i+0.5), nm=(d>=8&&D.used[8]>0&&D.used[9]>0) ? t('laneNames').crash : t('names')[d]; NOTA.printHead(c,{g:g, x:cx, y:y-6, d:d, colors:D.colors});
      c.fillStyle='#444'; c.textAlign='center'; c.textBaseline='alphabetic'; var fs=14; c.font='400 14px Helvetica,Arial,sans-serif'; var w=c.measureText(nm).width; if(w>step-6){ fs=14*(step-6)/w; c.font='400 '+fs.toFixed(1)+'px Helvetica,Arial,sans-serif'; } c.fillText(nm, cx, b+22); });
  }

  // a page of round stickers, one for every drum, in the colours of its notes: to cut out and stick on the drums
  function drawStickers(c, D){
    var N=t('names'), G=t('laneNames'), P=NOTA.PAPER, L=[[N[0],0],[N[1],1],[G.hh,2],[N[4],4],[N[5],5],[N[6],6],[N[7],7],[G.crash,8]], R=148, dx=D.W/2, top=190, dy=(D.H-top-70)/4, i;
    var put=function(s,x,y,size,w,col,max){ c.fillStyle=col; c.textAlign='center'; c.textBaseline='alphabetic'; c.font=w+' '+size+'px Helvetica,Arial,sans-serif'; var m=c.measureText(s).width; if(m>max){ size*=max/m; c.font=w+' '+size.toFixed(1)+'px Helvetica,Arial,sans-serif'; } c.fillText(s,x,y+(col==='#ffffff'?size*0.35:0)); };
    put(t('stickTitle'), D.W/2, 92, 40, 700, '#111', D.W-2*MARGIN); put(t('stickSub'), D.W/2, 132, 22, 400, '#555', D.W-2*MARGIN);
    for(i=0;i<8;i++){ var x=dx*0.54+(i%2)*dx*0.92, y=top+dy*(Math.floor(i/2)+0.5), col=P[L[i][1]];
      c.strokeStyle='#bbb'; c.lineWidth=1; c.beginPath(); c.arc(x,y,R+7,0,2*Math.PI); c.stroke();           // where to cut
      c.fillStyle=col; c.beginPath(); c.arc(x,y,R,0,2*Math.PI); c.fill();
      c.bg=col; put(L[i][0], x, y, 44, 700, '#ffffff', 2*R-44); c.bg=null; }
    c.fillStyle='#777'; c.textAlign='left'; c.font='400 17px Helvetica,Arial,sans-serif'; c.fillText('StikkoDrum', MARGIN, D.H-34);
  }

  // ---- pictures ----
  function canvasPage(D, p, scale){
    var v=document.createElement('canvas'), c; v.width=Math.round(D.W*scale); v.height=Math.round(D.H*scale); c=v.getContext('2d');
    c.fillStyle='#fff'; c.fillRect(0,0,v.width,v.height); c.scale(scale,scale); if(p<D.pages.length) drawPage(c,D,p); else drawStickers(c,D); return v;
  }
  function pngs(D){ return Promise.all(D.pages.map(function(_,p){ return new Promise(function(res,rej){ canvasPage(D,p,1.6).toBlob(function(b){ if(b) res(b); else rej(new Error('no picture')); },'image/png'); }); })); }

  // ---- PDF ----
  var FONTS=['Helvetica','Helvetica-Bold','Times-Bold','Times-BoldItalic'];
  var CP1252={0x2013:0x96,0x2014:0x97,0x2018:0x91,0x2019:0x92,0x201C:0x93,0x201D:0x94,0x2022:0x95,0x2026:0x85};
  function win(s){ var o='', i, n; for(i=0;i<s.length;i++){ n=s.charCodeAt(i); if(CP1252[n]) n=CP1252[n]; else if(n<32||(n>126&&n<160)||n>255) return null;   // not in the PDF's own fonts
      o += (n===40||n===41||n===92) ? '\\'+String.fromCharCode(n) : n>126 ? '\\'+n.toString(8) : String.fromCharCode(n); } return o; }
  function PdfPage(H, pics){ this.o=['0.5 0 0 -0.5 0 '+(H*U).toFixed(2)+' cm']; this.path=''; this.pics=pics; this.used=[];
    this.st={}; this.stack=[]; this.fillStyle=this.strokeStyle='#000'; this.lineWidth=1; this.lineCap='butt'; this.lineJoin='miter'; this.font='10px Helvetica'; this.textAlign='left'; this.textBaseline='alphabetic'; this.globalAlpha=1;
    this.m=document.createElement('canvas').getContext('2d'); }
  var KEEP=['fillStyle','strokeStyle','lineWidth','lineCap','lineJoin','font','textAlign','textBaseline','globalAlpha'];
  function f(x){ return String(+x.toFixed(2)); }
  function rgb(s){ var n; if(s.length===4) s='#'+s[1]+s[1]+s[2]+s[2]+s[3]+s[3]; n=parseInt(s.slice(1),16); return [n>>16,(n>>8)&255,n&255].map(function(v){ return +(v/255).toFixed(3); }).join(' '); }
  PdfPage.prototype={
    save:function(){ var k={}, me=this; KEEP.forEach(function(q){ k[q]=me[q]; }); this.stack.push(k); this.o.push('q'); },
    restore:function(){ var k=this.stack.pop(), me=this; KEEP.forEach(function(q){ me[q]=k[q]; }); this.o.push('Q'); },
    translate:function(x,y){ this.o.push('1 0 0 1 '+f(x)+' '+f(y)+' cm'); },
    rotate:function(a){ var c=Math.cos(a), s=Math.sin(a); this.o.push([c,s,-s,c].map(function(v){ return v.toFixed(4); }).join(' ')+' 0 0 cm'); },
    beginPath:function(){ this.path=''; }, closePath:function(){ this.path+='h '; },
    moveTo:function(x,y){ this.path+=f(x)+' '+f(y)+' m '; this.x=x; this.y=y; },
    lineTo:function(x,y){ if(!this.path) return this.moveTo(x,y); this.path+=f(x)+' '+f(y)+' l '; this.x=x; this.y=y; },
    bezierCurveTo:function(a,b,c,d,x,y){ this.path+=[a,b,c,d,x,y].map(f).join(' ')+' c '; this.x=x; this.y=y; },
    quadraticCurveTo:function(a,b,x,y){ var X=this.x, Y=this.y; this.bezierCurveTo(X+(a-X)*2/3,Y+(b-Y)*2/3, x+(a-x)*2/3,y+(b-y)*2/3, x,y); },
    ellipse:function(x,y,rx,ry,rot,a0,a1){ var n=Math.max(1,Math.ceil(Math.abs(a1-a0)/(Math.PI/2)-1e-6)), d=(a1-a0)/n, k=4/3*Math.tan(d/4), i, a;
      this[this.path?'lineTo':'moveTo'](x+rx*Math.cos(a0), y+ry*Math.sin(a0));
      for(i=0;i<n;i++){ a=a0+i*d; var b=a+d, ca=Math.cos(a), sa=Math.sin(a), cb=Math.cos(b), sb=Math.sin(b); this.bezierCurveTo(x+rx*(ca-k*sa),y+ry*(sa+k*ca), x+rx*(cb+k*sb),y+ry*(sb-k*cb), x+rx*cb,y+ry*sb); } },
    arc:function(x,y,r,a0,a1){ this.ellipse(x,y,r,r,0,a0,a1); },
    stroke:function(){ this.o.push(rgb(this.strokeStyle)+' RG '+f(this.lineWidth)+' w '+(this.lineCap==='round'?1:0)+' J '+(this.lineJoin==='round'?1:0)+' j '+this.path+'S'); },
    fill:function(){ this.o.push(rgb(this.fillStyle)+' rg '+this.path+'f'); },
    fillRect:function(x,y,w,h){ this.o.push(rgb(this.fillStyle)+' rg '+[x,y,w,h].map(f).join(' ')+' re f'); },
    measureText:function(s){ this.m.font=this.font; return this.m.measureText(s); },
    fillText:function(s,x,y){
      var size=parseFloat(this.font.match(/([\d.]+)px/)[1]), bold=/\b(700|800|bold)\b/.test(this.font), ital=/italic/.test(this.font), serif=/Times|Georgia/.test(this.font), w=this.measureText(s).width, e=win(s);
      if(this.textAlign==='center') x-=w/2; else if(this.textAlign==='right') x-=w;
      if(this.textBaseline==='middle') y+=size*0.35; else if(this.textBaseline==='top') y+=size*0.74;
      if(e!==null){ this.o.push('BT '+rgb(this.fillStyle)+' rg /F'+(serif?(ital?3:2):bold?1:0)+' '+f(size)+' Tf 1 0 0 -1 '+f(x)+' '+f(y)+' Tm ('+e+') Tj ET'); return; }
      // Hebrew and other scripts: a sharp picture of the words
      if(w<1) return; var q=5, v=document.createElement('canvas'), c, W=Math.ceil(w+4), H=Math.ceil(size*1.5); v.width=W*q; v.height=H*q; c=v.getContext('2d'); c.fillStyle=this.bg||'#fff'; c.fillRect(0,0,v.width,v.height); c.scale(q,q);
      c.font=this.font; c.fillStyle=this.fillStyle; c.textBaseline='alphabetic'; c.textAlign='left'; c.direction='ltr'; c.fillText(s,2,size*1.1);
      var id=this.pics.push({w:v.width,h:v.height,data:atob(v.toDataURL('image/jpeg',0.92).split(',')[1])})-1; this.used.push(id);
      this.o.push('q '+W+' 0 0 '+(-H)+' '+f(x-2)+' '+f(y-size*1.1+H)+' cm /I'+id+' Do Q');
    }
  };
  function bytes(s){ var a=new Uint8Array(s.length), i; for(i=0;i<s.length;i++) a[i]=s.charCodeAt(i)&255; return a; }
  function binary(a){ var s='', i; for(i=0;i<a.length;i+=8192) s+=String.fromCharCode.apply(null,a.subarray(i,i+8192)); return s; }
  function deflate(s){   // smaller file where the browser can; plain otherwise
    if(!window.CompressionStream) return Promise.resolve(null);
    try{ return new Response(new Blob([bytes(s)]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer().then(function(b){ return binary(new Uint8Array(b)); }).catch(function(){ return null; }); }catch(e){ return Promise.resolve(null); }
  }
  function utf16(s){ var o='FEFF', i; for(i=0;i<s.length;i++) o+=('000'+s.charCodeAt(i).toString(16)).slice(-4); return '<'+o.toUpperCase()+'>'; }
  function pdf(D){
    var pics=[], pages=D.pages.map(function(_,p){ var c=new PdfPage(D.H,pics); drawPage(c,D,p); return c; });
    if(D.colors){ var last=new PdfPage(D.H,pics); drawStickers(last,D); pages.push(last); }
    return Promise.all(pages.map(function(c){ var s=c.o.join('\n'); return deflate(s).then(function(z){ return z?{d:z,f:' /Filter /FlateDecode'}:{d:s,f:''}; }); })).then(function(S){
      var obj=[], add=function(s){ obj.push(s); return obj.length; }, np=pages.length;
      add('<< /Type /Catalog /Pages 2 0 R >>'); var first=3+FONTS.length+pics.length+1;      // 1 catalog, 2 pages, fonts, pictures, info, then a page and its drawing each
      add('<< /Type /Pages /Count '+np+' /Kids ['+pages.map(function(_,i){ return (first+2*i)+' 0 R'; }).join(' ')+'] >>');
      FONTS.forEach(function(n){ add('<< /Type /Font /Subtype /Type1 /BaseFont /'+n+' /Encoding /WinAnsiEncoding >>'); });
      pics.forEach(function(q){ add('<< /Type /XObject /Subtype /Image /Width '+q.w+' /Height '+q.h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+q.data.length+' >>\nstream\n'+q.data+'\nendstream'); });
      var info=add('<< /Title '+utf16(D.title)+' /Creator (StikkoDrum) >>');
      pages.forEach(function(c,i){ var id=first+2*i;
        add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+D.W*U+' '+D.H*U+'] /Contents '+(id+1)+' 0 R /Resources << /Font << '+FONTS.map(function(_,j){ return '/F'+j+' '+(3+j)+' 0 R'; }).join(' ')+' >>'+
          (c.used.length?' /XObject << '+c.used.map(function(q){ return '/I'+q+' '+(3+FONTS.length+q)+' 0 R'; }).join(' ')+' >>':'')+' >> >>');
        add('<< /Length '+S[i].d.length+S[i].f+' >>\nstream\n'+S[i].d+'\nendstream'); });
      var out='%PDF-1.4\n%\xE2\xE3\xCF\xD3\n', at=[]; obj.forEach(function(s,i){ at.push(out.length); out+=(i+1)+' 0 obj\n'+s+'\nendobj\n'; });
      var x=out.length; out+='xref\n0 '+(obj.length+1)+'\n0000000000 65535 f \n'+at.map(function(a){ return ('000000000'+a).slice(-10)+' 00000 n \n'; }).join('')+'trailer\n<< /Size '+(obj.length+1)+' /Root 1 0 R /Info '+info+' 0 R >>\nstartxref\n'+x+'\n%%EOF\n';
      return new Blob([bytes(out)],{type:'application/pdf'});
    });
  }

  // ---- MIDI: the drums on channel 10 (General MIDI), as they were played, over the song's own beat ----
  // The bars of the file are the bars of the sheet, and time 0 is the start of the song, so it can be laid over the recording.
  var KEY=[36,38,42,46,50,47,43,51,49,57], PPQ=480;
  function vlq(n){ var a=[n&127]; while(n>>=7) a.unshift((n&127)|128); return a; }
  function midi(hits, opts){
    var M=NOTA.model(); if(!M) return null;
    var B=S.beats, down=B[M.down]||0, sec=opts.to>opts.from, b0=sec ? M.down+4*Math.floor((M.fb(opts.from)+0.15-M.down)/4) : null, bE=sec ? M.fb(opts.to)-0.05 : 1e9;
    var lead=sec?0:(down<0.05?0:Math.max(1,Math.round(down/(4*M.period)))), ev=[], tick, k;
    var tempo=function(at, s){ var u=Math.max(60000,Math.min(16000000,Math.round(s*1e6))); ev.push([at,0,[0xFF,0x51,3,u>>16,(u>>8)&255,u&255]]); };
    if(sec) tick=function(t){ return (M.fb(t)-b0)*PPQ; };
    else { if(lead) tempo(0, down/(4*lead)); tick=function(t){ return t<down&&lead ? t/down*4*lead*PPQ : (M.fb(t)-M.down+4*lead)*PPQ; }; }
    var was=0; for(k=sec?Math.max(0,b0):M.down;k<B.length-1;k++){ if(k>bE) break; var d=B[k+1]-B[k]; if(d>0 && Math.abs(d-was)>0.0005){ tempo(Math.round(sec?(k-b0)*PPQ:(k-M.down+4*lead)*PPQ), d); was=d; } }
    ev.push([0,0,[0xFF,0x58,4,4,2,24,8]]); var nm=unescape(encodeURIComponent(opts.title||'Drums')).slice(0,120); ev.push([0,0,[0xFF,0x03].concat(vlq(nm.length), Array.prototype.slice.call(bytes(nm)))]);
    var n=0; hits.forEach(function(h){ if(sec && (M.fb(h.t)<b0-0.1 || M.fb(h.t)>bE)) return; var at=Math.max(0,Math.round(tick(h.t))), key=KEY[h.d];
      if(h.d===1 && h.a==='side') key=37; else if(h.d===1 && h.a==='rim') key=40;
      ev.push([at,2,[0x99,key,Math.max(8,Math.min(127,Math.round((h.v||0.8)*112+8)))]]); ev.push([at+60,1,[0x89,key,0]]); n++; });
    ev.sort(function(a,b){ return a[0]-b[0] || a[1]-b[1]; });
    var tr=[], last=0; ev.forEach(function(e){ tr=tr.concat(vlq(e[0]-last), e[2]); last=e[0]; }); tr.push(0,0xFF,0x2F,0);
    var L=tr.length, out=[0x4D,0x54,0x68,0x64,0,0,0,6,0,0,0,1,PPQ>>8,PPQ&255, 0x4D,0x54,0x72,0x6B,(L>>>24)&255,(L>>16)&255,(L>>8)&255,L&255].concat(tr);
    return n ? new Blob([new Uint8Array(out)],{type:'audio/midi'}) : null;
  }
  return {plan:plan, canvasPage:canvasPage, pngs:pngs, pdf:pdf, midi:midi};
})();

// ---------------- the export window ----------------
(function(){
  var made={}, titled=null, busy=false;
  function opts(){ var L=S.loop && S.loop.b && $('expLoop').checked ? S.loop : null; return {title:$('expName').value.trim()||t('expTitle'), hands:$('expHands').checked, colors:$('expColors').checked, from:L?L.a:0, to:L?L.b:0}; }
  function paint(){ made={}; var D=SHEET.plan(opts()), box=$('expPages'); box.textContent='';
    ['expPdf','expImg','expMidi'].forEach(function(id){ $(id).disabled=!D; });
    if(!D){ $('expNote').textContent=t('expEmpty'); return; }
    note(D.colors);
    var w=box.clientWidth||320, dpr=Math.min(2,window.devicePixelRatio||1);
    for(var p=0;p<D.pages.length && p<3;p++){ var v=SHEET.canvasPage(D,p,w*dpr/D.W); v.style.width='100%'; box.appendChild(v); }   // the first pages are enough to look at
    if(D.colors){ v=SHEET.canvasPage(D,D.pages.length,w*dpr/D.W); v.style.width='100%'; box.appendChild(v); }
    box.setAttribute('aria-label', t('expPages').replace('{n}', D.pages.length)); }
  function open(){
    hush(); if(!NOTA.model()){ setMsg(t('expEmpty')); return; }
    if(titled!==S.songId){ titled=S.songId; $('expName').value=S.isDemo ? t('demoName') : plainTitle(S.songName||''); }
    var loop=!!(S.loop && S.loop.b); $('expLoopRow').hidden=!loop; $('expLoop').checked=loop;
    $('expSheet').hidden=false; paint();
  }
  window.closeExport=function(){ $('expSheet').hidden=true; $('expPages').textContent=''; made={}; };
  // the files of one kind: made once, and kept until something in the window changes
  function files(kind){
    if(made[kind]) return Promise.resolve(made[kind]);
    var o=opts(), D=SHEET.plan(o), base=(o.title.replace(/[^\p{L}\p{N} _-]+/gu,' ').replace(/\s+/g,' ').trim().slice(0,60)||'StikkoDrum'), F=function(b,n){ return {name:n, blob:b}; };
    var get = kind==='pdf' ? SHEET.pdf(D).then(function(b){ return [F(b,base+'.pdf')]; })
      : kind==='img' ? SHEET.pngs(D).then(function(a){ return a.map(function(b,i){ return F(b, base+(a.length>1?' '+(i+1):'')+'.png'); }); })
      : Promise.resolve([F(SHEET.midi(scoreHits(S.hits),o),base+'.mid')]);
    return get.then(function(a){ made[kind]=a; return a; });
  }
  function save(a){ a.forEach(function(f,i){ setTimeout(function(){ var l=document.createElement('a'); l.href=URL.createObjectURL(f.blob); l.download=f.name; document.body.appendChild(l); l.click(); setTimeout(function(){ URL.revokeObjectURL(l.href); l.remove(); }, 4000); }, i*350); }); }
  function b64(blob){ return new Promise(function(res,rej){ var r=new FileReader(); r.onload=function(){ res(String(r.result).split(',')[1]); }; r.onerror=function(){ rej(r.error); }; r.readAsDataURL(blob); }); }
  function deliver(a, title, say){                        // say: where to write that it needs another tap
    say=say||function(s){ $('expNote').textContent=s; };
    var P=NATIVE && Capacitor.Plugins, FS=P && P.Filesystem, SH=P && P.Share;
    if(FS && SH){   // the apps: written to the app's temporary folder, and handed to the phone's own share window
      return FS.rmdir({path:'export', directory:'CACHE', recursive:true}).catch(function(){}).then(function(){
        return Promise.all(a.map(function(f){ return b64(f.blob).then(function(d){ return FS.writeFile({path:'export/'+f.name, data:d, directory:'CACHE', recursive:true}); }).then(function(r){ return r.uri; }); }));
      }).then(function(uris){ return SH.share({files:uris, dialogTitle:title||t('expTitle')}); }).catch(function(e){ if(!/cancel/i.test(e && e.message||'')) throw e; });
    }
    var fs=null; try{ fs=a.map(function(f){ return new File([f.blob], f.name, {type:f.blob.type}); }); }catch(e){}
    var touch=window.matchMedia && matchMedia('(pointer:coarse)').matches;
    if(touch && fs && navigator.canShare && navigator.canShare({files:fs})) return navigator.share({files:fs}).catch(function(e){
      if(e && e.name==='AbortError') return; if(e && e.name==='NotAllowedError'){ say(t('expReady')); return; } save(a); });   // making the file took longer than the browser lets a tap last: it is ready for a second tap
    save(a); return Promise.resolve();
  }
  window.deliverFiles=deliver;                            // (learn.js shares a groove with it)
  // under the page: a tip or, when the drums could not be separated, that this page has many mistakes and what to do
  function note(colors){ var bad=!S.sepOk && !S.isDemo; $('expNote').textContent=t(bad?'expNoSep':(colors?'expTip':'expNote')); $('expNote').classList.toggle('bad', bad); }
  function go(kind, btn){ return function(){ if(busy) return; busy=true; btn.classList.add('busy'); note($('expColors').checked);
    files(kind).then(function(a){ return deliver(a); }).catch(function(e){ console.warn('export: '+(e && e.message || e)); $('expNote').textContent=t('expFail'); if(window.reportProblem) reportProblem('export '+kind, e, false); }).then(function(){ busy=false; btn.classList.remove('busy'); }); }; }
  $('expBtn').addEventListener('click', open); $('expDone').addEventListener('click', closeExport);
  $('expName').addEventListener('change', paint); $('expHands').addEventListener('change', paint); $('expFull').addEventListener('change', function(){ setScore(this.checked); paint(); });
  try{ $('expColors').checked=localStorage.getItem('drumExpColors')==='1'; }catch(e){}
  $('expColors').addEventListener('change', function(){ try{ localStorage.setItem('drumExpColors', this.checked?'1':'0'); }catch(e){} paint(); }); $('expLoop').addEventListener('change', paint);
  $('expPdf').addEventListener('click', go('pdf',$('expPdf'))); $('expImg').addEventListener('click', go('img',$('expImg'))); $('expMidi').addEventListener('click', go('midi',$('expMidi')));
})();
