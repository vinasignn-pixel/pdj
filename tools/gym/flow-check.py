"""flow-bt.py 에서 나온 후보의 재확인: python3 flow-check.py <out.json> <자산=5m.bin ...>
① 이평 상태만·스토캐스틱만일 때와 비교 ② 탐색에 안 쓴 3H·8H 와 SOL ③ 달 단위로 묶은 90% 구간 ④ 해마다 ⑤ 손절·익절 바꿔 보기 ⑥ 작은 차트 신호를 4H·6H 흐름과 같은 쪽만 봤을 때"""
import importlib.util, sys, json, numpy as np, os
sp=importlib.util.spec_from_file_location('f',os.path.join(os.path.dirname(os.path.abspath(__file__)),'flow-bt.py')); f=importlib.util.module_from_spec(sp); sp.loader.exec_module(f)
f.K5.update({'3H':36,'8H':96}); f.PAR.update({'3H':'12H','8H':'2D'}); rng=np.random.default_rng(1)
def ci(t,x):
    if len(x)<20: return None
    g=(t//(30*864e5)).astype(int); _,g=np.unique(g,return_inverse=True); s=np.bincount(g,x); n=np.bincount(g); q=rng.integers(0,len(s),(2000,len(s))); return np.round(np.quantile(s[q].sum(1)/n[q].sum(1),[.05,.95]),3).tolist()
C={'중파동 돌파 + 60·120 기울기':('중 돌파','60 상승·120 상승'),'중파동 쌍바닥 + 60·120 기울기':('중 쌍바닥','60 상승·120 상승'),'중파동 쌍바닥 + 20-60 변곡':('중 쌍바닥','20-60 변곡'),'소파동 돌파 + 기울기 4개 일치':('소 돌파','5·10·20·60 기울기 일치'),
   '[비교] 60·120 기울기만':(None,'60 상승·120 상승'),'[비교] 20-60 변곡만':(None,'20-60 변곡'),'[비교] 중파동 돌파만':('중 돌파','전체'),'[비교] 중파동 돌파 + 60·120 기울기 반대':('중 돌파','역')}
res=[];D={a.split('=')[0]:a.split('=')[1] for a in sys.argv[2:]}
for tf in ('3H','4H','6H','8H','12H'):
    for a,p in D.items():
        t,o=f.run(p,tf); U=[]
        for s,(TR,MA,SS,R,ok,per) in zip((1,-1),o): 
            MA['역']=None; U.append((s,TR,MA,R,ok,per))
        U[0][2]['역'],U[1][2]['역']=U[1][2]['60 상승·120 상승'],U[0][2]['60 상승·120 상승']
        for nm,(x,m) in C.items():
            T=[];V=[];P=[];S=[]
            for s,TR,MA,R,ok,per in U: g=ok&MA[m]&(TR[x] if x else True); T.append(t[g]);V.append(R[g]);P.append(per[g]);S.append(np.full(g.sum(),s))
            T,V,P,S=map(np.concatenate,(T,V,P,S)); y=(T//(365.25*864e5)+1970).astype(int)
            for q in (0,1):
                g=P==q; res.append(dict(tf=tf,a=a,c=nm,p=q,n=int(g.sum()),R=round(float(V[g].mean()),3) if g.any() else None,ci=ci(T[g],V[g]),L=round(float(V[g&(S>0)].mean()),3),S=round(float(V[g&(S<0)].mean()),3)))
            res[-1]['year']={int(k):[int((y==k).sum()),round(float(V[y==k].mean()),2)] for k in np.unique(y)}
json.dump(res,open(sys.argv[1],'w'),ensure_ascii=False)
for nm in C:
    print('\n',nm)
    for tf in ('3H','4H','6H','8H','12H'):
        r=[x for x in res if x['c']==nm and x['tf']==tf]; print('  ',tf.ljust(3),' | '.join(f"{x['a']}{x['p']+1} {x['n']}건 {x['R']} {x['ci']} (롱{x['L']} 숏{x['S']})" for x in r))
