"""후보 '6H 중파동 쌍바닥(쌍봉) + 60·120이평 기울기 같은 쪽'의 마지막 확인: python3 flow-final.py <out.json> <자산=5m.bin ...>
① 손절·익절 네 가지 ② 1:1 방향 적중 ③ 한 번에 한 건만 ④ 해마다 ⑤ 시세를 잘라도 같은 신호인지 ⑥ 작은 차트 신호를 큰 흐름으로 거르기"""
import importlib.util, sys, json, numpy as np, os
d_=os.path.dirname(os.path.abspath(__file__)); g_={}
def load(n):
    sp=importlib.util.spec_from_file_location(n,os.path.join(d_,n+'.py')); m=importlib.util.module_from_spec(sp); sp.loader.exec_module(m); return m
f=load('flow-bt'); D={a.split('=')[0]:a.split('=')[1] for a in sys.argv[2:]}; rng=np.random.default_rng(1); J={}
def ci(t,x):
    if len(x)<20: return None
    _,g=np.unique((t//(30*864e5)).astype(int),return_inverse=True); s=np.bincount(g,x); n=np.bincount(g); q=rng.integers(0,len(s),(3000,len(s))); return np.round(np.quantile(s[q].sum(1)/n[q].sum(1),[.05,.95]),3).tolist()
def play(o,h,l,c,i,S,sl,tp,cap):
    """다음 봉 시가 진입. 돌려주는 값 = R, 끝난 봉. 비용 0.11% + 8시간마다 펀딩 0.01%(늘 낸다고 침, 6H봉 기준)"""
    n=len(c); R=[];E=[]
    for k in i:
        if k+1>=n: R.append(np.nan);E.append(k);continue
        e=o[k+1]; a=S[k]; r=None
        for j in range(k+1,min(n,k+1+cap)):
            if l[j]<=e-sl*a: r=-sl;break
            if h[j]>=e+tp*a: r=tp;break
        if r is None: r=(c[j]-e)/a
        R.append(r/sl-(.0011+.0001*.75*(j-k))*abs(e)/(a*sl)); E.append(j)
    return np.array(R),np.array(E)
P={}
def sig(tf,a):
    b=np.fromfile(D[a]).reshape(-1,6); t,o,h,l,c=f.frame(b,f.K5[tf]); out=[]
    _,r=f.run(D[a],tf)
    for s,(TR,MA,SS,R,ok,per) in zip((1,-1),r):
        q=(o,h,l,c) if s>0 else (-o,-l,-h,-c); pc=f.sh(q[3]); atr=f.sma(np.fmax(q[1]-q[2],np.fmax(abs(q[1]-pc),abs(q[2]-pc))),14); out.append((s,t,q,atr,TR,MA,ok,per))
    return out
print('① ② 손절×익절(ATR) → 평균 R [90%], 이긴 비율')
SG={a:sig('6H',a) for a in D}
def collect(tr,ma,sl,tp,one=False):
    X=[]
    for a in D:
        for s,t,q,atr,TR,MA,ok,per in SG[a]:
            m=MA[ma] if ma!='역' else [z for z in SG[a] if z[0]==-s][0][5]['60 상승·120 상승']
            i=np.flatnonzero(TR[tr]&m&ok); R,E=play(*q,i,atr,sl,tp,48)
            if one:
                keep=[];last=-1
                for z,(k,e) in enumerate(zip(i,E)):
                    if k>=last: keep.append(z);last=e
                i,R=i[keep],R[keep]
            X+= [(a,s,t[k],r,per[k]) for k,r in zip(i,R) if np.isfinite(r)]
    return np.array([(list(D).index(x[0]),*x[1:]) for x in X],float)
def show(x,lab):
    o=[]
    for nm,g in (('BTC 18~23',(x[:,0]==0)&(x[:,4]==0)),('BTC 23~26',(x[:,0]==0)&(x[:,4]==1)),('ETH·SOL 23~26',(x[:,0]>0)&(x[:,4]==1)),('SOL 전체',x[:,0]==2),('안 쓴 자료 전부',(x[:,4]==1)|(x[:,0]==2)),('모두',x[:,0]>=0)):
        v=x[g]; o.append((nm,int(g.sum()),round(v[:,3].mean(),3),ci(v[:,2],v[:,3]),round((v[:,3]>0).mean(),3)))
    J[lab]=o; print(lab); [print('   ',*z) for z in o]
for sl,tp in ((1.5,3),(2,2),(2,4),(3,3)):
    for ma in ('60 상승·120 상승','전체','역'): show(collect('중 쌍바닥',ma,sl,tp),f'중 쌍바닥 / {ma} / {sl}:{tp}')
x=collect('중 쌍바닥','60 상승·120 상승',1.5,3,True); show(x,'한 번에 한 건 1.5:3')
y=(x[:,2]/(365.25*864e5)+1970).astype(int); J['year']={int(k):[int((y==k).sum()),round(x[y==k,3].mean(),2)] for k in np.unique(y)}; print('해마다',J['year'])
# ⑤ 잘라 보기
b=np.fromfile(D['BTC']).reshape(-1,6); cut=f.T('2024-06-01'); b[b[:,0]<cut].tofile('/tmp/fl/cut.bin'); t1,r1=f.run(D['BTC'],'6H'); t2,r2=f.run('/tmp/fl/cut.bin','6H'); n=len(t2)
J['leak']=bool(all((r1[z][0]['중 쌍바닥'][:n]==r2[z][0]['중 쌍바닥']).all() and (r1[z][1]['60 상승·120 상승'][:n]==r2[z][1]['60 상승·120 상승']).all() for z in (0,1))); print('자른 자료와 일치',J['leak'])
# ⑥ 작은 차트
print('⑥ 작은 차트 신호(중·대파동 쌍바닥) 1:1(3ATR) 방향 적중, 초과 아님')
big={a:{tf:f.run(D[a],tf) for tf in ('1H','4H','6H')} for a in D}
for tf in ('10m','30m','1H'):
    for w in ('중 쌍바닥','대 쌍바닥'):
        acc={}
        for a in D:
            for z,(s,t,q,atr,TR,MA,ok,per) in enumerate(sig(tf,a)):
                i=np.flatnonzero(TR[w]&ok); c=q[3];n=len(c); win=np.full(len(i),np.nan); e=c[i];A=3*atr[i]; lv=np.ones(len(i),bool)
                for j in range(1,241):
                    k=np.minimum(i+j,n-1); dn=lv&(q[2][k]<=e-A); win[dn]=0; lv&=~dn; up=lv&(q[1][k]>=e+A); win[up]=1; lv&=~up
                def st(tf2,fn):
                    T2,r=big[a][tf2]; ix=np.searchsorted(T2,t[i],side='right')-1; return np.where(ix>=0,fn(r[z])[np.maximum(ix,0)],False).astype(bool)
                G={'전체':np.ones(len(i),bool),'같은 차트 5-20 변곡':MA['5-20 변곡'][i],'같은 차트 60·120 기울기':MA['60 상승·120 상승'][i]}
                for t2 in ('4H','6H'): G[t2+' 60·120 기울기 같은 쪽']=st(t2,lambda r:r[1]['60 상승·120 상승']); G[t2+' 60·120 + 중파동 같은 쪽']=st(t2,lambda r:r[1]['60 상승·120 상승']&r[2]['중파동 상승'])
                for g,v in G.items():
                    for p in (0,1): acc.setdefault((g,p),[]).append(np.c_[t[i],win][v&(per[i]==p)&np.isfinite(win)])
        for g in G: 
            o=[]; 
            for p in (0,1): v=np.vstack(acc[g,p]); o.append((len(v),round(v[:,1].mean(),3),ci(v[:,0],v[:,1])))
            J[f'작은|{tf}|{w}|{g}']=o; print(tf,w,g,*o)
json.dump(J,open(sys.argv[1],'w'),ensure_ascii=False)
