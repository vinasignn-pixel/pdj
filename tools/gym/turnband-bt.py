"""이평 변곡의 오차 폭 시험(사용자 말씀 2027-01-02 03:34 "정석보다 조금 위·조금 밑에서 진행되는 경우가 많다"). 정의는 결과를 보기 전에 정함. 하락 변곡은 거울로 합침.
변곡 모양(책 PDF p.66·88): 하락하던 20이평 아래에서 5이평이 첫 바닥 → 반등 → 두 번째 바닥(첫 바닥 -0.25ATR 이상) → 다시 오름. 정석은 두 번째 바닥이 20이평에 딱 닿음.
5이평 고점·저점은 0.25ATR 되돌림으로 확정(확정된 봉에서만 안다). z2 = 두 번째 바닥에서 (5이평-20이평)/ATR, zP = 사이 봉우리에서 같은 값(0 미만 = 20이평을 못 넘고 꺾임).
완성 = 60봉 안에 5이평이 사이 봉우리를 먼저 넘음(두 번째 바닥을 먼저 깨면 실패). 방향 = 같은 거리(2ATR) 먼저 닿은 쪽, R = 손절 1.5·익절 3ATR, 비용 0.11%. 차이 = 같은 자산·TF·기간·방향 아무 봉 평균을 뺀 값.
python3 turnband-bt.py <out.json> <자산=5m.bin ...>"""
import importlib.util, sys, json, os, numpy as np
d_=os.path.dirname(os.path.abspath(__file__)); sp=importlib.util.spec_from_file_location('f',d_+'/flow-bt.py'); f=importlib.util.module_from_spec(sp); sp.loader.exec_module(f)
D=dict(a.split('=') for a in sys.argv[2:]); TF=f.TF; rng=np.random.default_rng(1); ROW=[]
def race(c,h,l,at,i,up,dn,cap):
    out=np.full(len(i),np.nan); px=c[i]; n=len(c); a=at[i]; live=np.arange(len(i))
    for s in range(1,cap+1):
        j=i[live]+s; live=live[j<n]; j=j[j<n]
        if not len(live): break
        lo=l[j]<=px[live]-dn*a[live]; hi=h[j]>=px[live]+up*a[live]; out[live[lo]]=-dn; out[live[hi&~lo]]=up; live=live[~(lo|hi)]
    return out
for ai,(a,p) in enumerate(D.items()):
    b=np.fromfile(p).reshape(-1,6)
    for ti,(tf,k) in enumerate(TF.items()):
        t,o,h0,l0,c0=f.frame(b,k)
        for s in (1,-1):
            h,l,c=(h0,l0,c0) if s>0 else (-l0,-h0,-c0); n=len(c); pc=f.sh(c); at=f.sma(np.fmax(h-l,np.fmax(abs(h-pc),abs(l-pc))),14); m5,m20,m60=(f.sma(c,x) for x in (5,20,60)); d3=m20-f.sh(m20,3)
            v,A=m5.tolist(),at.tolist(); hi=lo=v[30]; ih=il=30; d=0; T=P=None; ev=[]
            for i in range(31,n):
                x=v[i]; r=.25*A[i]
                if d>=0:
                    if x>hi: hi=x;ih=i
                    elif x<=hi-r: P=ih;d=-1;lo=x;il=i;continue
                if d<=0:
                    if x<lo: lo=x;il=i
                    elif x>=lo+r:
                        if T is not None and P is not None and T<P: ev.append((T,P,il,i))
                        T=il;d=1;hi=x;ih=i
            E=np.array(ev); T1,Pk,T2,I=E.T; z=lambda q:(m5[q]-m20[q])/at[q]
            per=np.where(t<f.EDGE[0],-1,np.where(t<f.EDGE[1],0,np.where(t<f.EDGE[2],1,2))); g=(per[I]>=0)&(per[I]<2)&(z(T1)<0)&(d3[T1]<0)&(m5[T2]>=m5[T1]-.25*at[T2])&np.isfinite(m60[I]); E=E[g]; T1,Pk,T2,I=E.T
            dn=np.full(len(I),np.nan)
            for q,(pk,t2,i) in enumerate(zip(Pk,T2,I)):
                w=m5[i:i+61]; u=w>m5[pk]; y=w<m5[t2]; U=u.argmax() if u.any() else 999; Y=y.argmax() if y.any() else 999; dn[q]=np.nan if U==Y else float(U<Y)
            al=np.flatnonzero((per>=0)&(per<2)&np.isfinite(at)); al=al[::max(1,len(al)//20000)]; bd=race(c,h,l,at,al,2,2,240)>0; bn=np.isfinite(race(c,h,l,at,al,2,2,240)); br=race(c,h,l,at,al,3,1.5,48)
            dr=race(c,h,l,at,I,2,2,240); r3=race(c,h,l,at,I,3,1.5,48); e2=np.minimum(I+48,n-1); r3=np.where(np.isfinite(r3),r3,(c[e2]-c[I])/at[I])/1.5-.0011*abs(c[I])/at[I]/1.5
            B=[bd[bn&(per[al]==q)].mean() for q in (0,1)]
            for q in range(len(I)): ROW.append((ai,ti,s,per[I[q]],t[I[q]],z(T2)[q],z(Pk)[q],dn[q],dr[q]>0 if np.isfinite(dr[q]) else np.nan,B[per[I[q]]],r3[q],m5[I[q]]>m20[I[q]] and d3[I[q]]>0,z(I)[q],d3[I[q]]/at[I[q]]))
M=np.array(ROW,float); np.save('/tmp/fl/tb.npy',M); J={}
def ci(t,x):
    k=np.isfinite(x);t,x=t[k],x[k]
    if len(x)<25:return [len(x)]
    _,q=np.unique((t//(30*864e5)).astype(int),return_inverse=True);s=np.bincount(q,x);n=np.bincount(q);r=rng.integers(0,len(s),(1000,len(s)));return [len(x),float(round(x.mean(),3)),*np.round(np.quantile(s[r].sum(1)/n[r].sum(1),[.05,.95]),3).tolist()]
GR={'10분~1H':(0,1,2),'2H~6H':(3,4,5),'12H~1D':(6,7)}; BIN=[-99,-1.5,-1,-.5,-.25,-.1,.1,.25,.5,1,1.5,99]
print('① 완성된 변곡에서 두 번째 바닥 위치(ATR)')
for g,x in GR.items():
    for p in (0,1):
        y=M[np.isin(M[:,1],x)&(M[:,3]==p)]; w=y[y[:,7]==1]; q=np.round(np.quantile(w[:,5],[.1,.25,.5,.75,.9]),2).tolist(); wi={str(z):float(round((abs(w[:,5])<=z).mean(),3)) for z in (.1,.25,.5,.75,1,1.5)}
        o=dict(n=len(w),q=q,within=wi,above=float(round((w[:,5]>.1).mean(),3)),below=float(round((w[:,5]<-.1).mean(),3)),peakUnder=float(round((w[:,6]<0).mean(),3))); J[f'분포|{g}|{p}']=o; print(g,p,o)
print('② 두 번째 바닥 위치별 완성·방향·R')
def line(lab,y):
    o=dict(n=len(y),done=float(round(np.nanmean(y[:,7]),3)),dir=float(round(np.nanmean(y[:,8]),3)),diff=ci(y[:,4],y[:,8]-y[:,9])[1:],R=ci(y[:,4],y[:,10])[1:]); J[lab]=o; print(lab,o)
for g,x in GR.items():
    for p in (0,1):
        y=M[np.isin(M[:,1],x)&(M[:,3]==p)]
        for lo,hi in zip(BIN[:-1],BIN[1:]):
            w=y[(y[:,5]>lo)&(y[:,5]<=hi)]
            if len(w)>40: line(f'{g}|{p}|{lo}~{hi}',w)
print('③ 허용 폭(±)을 넓힐 때')
for g,x in GR.items():
    for z in (.1,.25,.5,.75,1,1.5,99):
        for p in (0,1):
            y=M[np.isin(M[:,1],x)&(M[:,3]==p)]; w=y[abs(y[:,5])<=z]; line(f'{g}|±{z}|{p}',w); J[f'{g}|±{z}|{p}']['caught']=float(round(((abs(y[:,5])<=z)&(y[:,7]==1)).sum()/(y[:,7]==1).sum(),3))
json.dump(J,open(sys.argv[1],'w'),ensure_ascii=False)
