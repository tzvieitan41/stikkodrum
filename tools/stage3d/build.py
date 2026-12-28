# python build.py -> web/index.html, the page with everything inside it
import gzip,base64,json,os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
z=lambda f: base64.b64encode(gzip.compress(open(f,'rb').read(),9,mtime=0)).decode(); demo='../../demo/'; d=json.load(open(demo+'demo.json')); snd={k:base64.b64encode(open(demo+k+'.mp3','rb').read()).decode() for k in ('demo','drums')}
m=json.load(open('man_model.json')); m['poses']=json.load(open('poses.json')); e=open('head.js').read().replace('/*PLAY*/',open('play.js').read()).replace('/*DRAW*/',open('draw.js').read()+open('frame.js').read()); open('stage3d.js','w').write(e)
h=open('page.html').read().replace('/*ENGINE*/',e)
for k,v in (('KIT',json.load(open('kit.json'))),('KITBIN',z('kit.bin')),('MAN',{q:m[q] for q in ('parts','bones','hip','neck','headp','arms','legs','eye','gaze','poses')}),('MANBIN',z('man.bin')),('FACE',base64.b64encode(open('face.jpg','rb').read()).decode()),('SND',snd),('HITS',d['hits']),('BEATS',d['beats'])): h=h.replace('/*'+k+'*/',json.dumps(v))
os.makedirs('web',exist_ok=True); open('web/index.html','w').write(h); print('page',len(h)//1000,'KB, kit',len(z('kit.bin'))//1000,'man',len(z('man.bin'))//1000)
