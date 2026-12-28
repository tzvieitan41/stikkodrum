# man.npz -> man.bin/man_model.json: 24 bytes a point (place, material, soft shadow, normal, tint, 4 bones, 4 weights, uv)
import bpy,json,numpy as np
z=np.load('man.npz'); Z=z={k:z[k] for k in z.files}; names=list(dict.fromkeys(k.split('|')[0] for k in z)); bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.samples=40; w=bpy.data.worlds.new('w'); S.world=w; w.light_settings.distance=.30
MATS=json.load(open('kit.json'))['mats']+['shoe','hand']; O={}
for n in names:
    x,f=Z[n+'|x'],Z[n+'|f']
    if n in('eyes','seat','stool','feet') and (np.cross(x[f[:,2]]-x[f[:,0]],x[f[:,3]]-x[f[:,1]])*(x[f].mean(1)-x.mean(0) if n!='eyes' else np.array([0,-1.,0]))).sum()<0: f=Z[n+'|f']=f[:,::-1]
    me=bpy.data.meshes.new(n); me.from_pydata(x.tolist(),[],[list(dict.fromkeys(q)) for q in f.tolist()]); me.validate(); o=bpy.data.objects.new(n,me); S.collection.objects.link(o); O[n]=o
    for p in me.polygons: p.use_smooth=True
B=bytearray(); H={}
def quant(P):
    lo,hi=P.min(0),P.max(0); return lo,hi,np.round((P-lo)/np.maximum(hi-lo,1e-6)*65535).astype('<u2')
for n in names:
    o=O[n]; me=o.data; me.color_attributes.new('ao','FLOAT_COLOR','CORNER'); me.color_attributes.active_color=me.color_attributes['ao']; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.bake(type='AO',target='VERTEX_COLORS')
    vi=np.zeros(len(me.loops),int); me.loops.foreach_get('vertex_index',vi); ca=np.zeros(len(me.loops)*4); me.color_attributes['ao'].data.foreach_get('color',ca); ca=ca.reshape(-1,4)[:,0]; ao=np.bincount(vi,ca,len(me.vertices))/np.maximum(1,np.bincount(vi,minlength=len(me.vertices)))
    X=np.zeros(len(me.vertices)*3); me.vertices.foreach_get('co',X); X=X.reshape(-1,3)
    if n in('face','arms'):     # smooth over the uv seams: one normal for points at the same place
        q=np.round(X*2e4).astype(int); u,inv=np.unique(q,axis=0,return_inverse=True); inv=inv.ravel()
    else: inv=np.arange(len(X))
    F=z[n+'|f']; nn=np.cross(X[F[:,2]]-X[F[:,0]],X[F[:,3]]-X[F[:,1]]); N=np.zeros((inv.max()+1,3)); [np.add.at(N,inv[F[:,k]],nn) for k in range(4)]; N=N[inv]; N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-12; a2=np.bincount(inv,ao)/np.maximum(1,np.bincount(inv)); ao=a2[inv]
    T=np.concatenate([F[:,[0,1,2]],F[:,[0,2,3]]]); T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])]
    lo,hi,q=quant(X); r=np.zeros(len(X),dtype=[('p','<u2',3),('m','u1'),('a','u1'),('n','i1',3),('t','u1'),('b','u1',4),('w','u1',4),('u','<u2',2)]); r['p']=q; mt=np.atleast_1d(z[n+'|mat']); r['m']=np.array([MATS.index(str(q)) for q in mt])[np.arange(len(X)) if len(mt)>1 else np.zeros(len(X),int)]; r['a']=np.clip(np.round((np.maximum(ao,.55) if n=='eyes' else ao)*255),0,255); r['n']=np.clip(np.round(N*127),-127,127); r['t']=np.clip(np.round(z[n+'|tint']*200),0,255); r['b']=z[n+'|bi']; ww=np.round(z[n+'|bw']*255).astype(int); ww[:,0]+=255-ww.sum(1); r['w']=ww; r['u']=np.round(np.clip(z[n+'|uv'],0,1)*65535)
    while len(B)%4: B.append(0)
    a=len(B); B+=r.tobytes()
    while len(B)%4: B.append(0)
    b=len(B); B+=T.astype('<u2').tobytes(); H[n]=dict(v=a,nv=len(X),i=b,ni=T.size,wide=False,lo=lo.round(5).tolist(),hi=hi.round(5).tolist()); print(n,len(X),len(T),'ao',ao.mean().round(2))
open('man.bin','wb').write(bytes(B)); json.dump(dict(parts=H,**json.load(open('man.json'))),open('man_model.json','w')); print('bytes',len(B))
