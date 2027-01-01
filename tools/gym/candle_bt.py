import sys; sys.path.insert(0,'/home/user/pdj/tools/gym')
import importlib,numpy as np,pandas as pd; E=importlib.import_module('events-bt')
C1=pd.Timestamp('2023-11-15').value//10**6; LV=pd.Timestamp('2026-12-18').value//10**6; S0=pd.Timestamp('2018-07-01').value//10**6
F={a:np.fromfile(f'/tmp/g/{a}5m.bin','f8').reshape(-1,6) for a in ['btc','eth','sol']}
def sig(b,k,d,bd,vm):
    T,o,h,l,c,v,e=E.frame(b,k); 
    if d<0:o,h,l,c=-o,-l,-h,-c
    pc=np.r_[np.nan,c[:-1]]; tr=np.fmax(h-l,np.fmax(abs(h-pc),abs(l-pc))); a=E.sma(tr,14); rv=v/np.r_[np.nan,pd.Series(v).rolling(20).median().values[:-1]]; return T,e,a,(c-o>=bd*a)&(rv>=vm)
def tr(b,i,a,d,k,sm,rr,mx=48):
    e=b[i,1]; s=sm*a; h=b[i:i+mx*k,2]; l=b[i:i+mx*k,3]; up,dn=(h>=e+rr*s,l<=e-s) if d>0 else (l<=e-rr*s,h>=e+s); iu=up.argmax() if up.any() else 10**9; il=dn.argmax() if dn.any() else 10**9
    if min(iu,il)==10**9:
        if i+mx*k>=len(b): return None
        r,t=d*(b[i+mx*k,1]-e),mx*k
    else: r,t=(-s,il) if il<=iu else (rr*s,iu)
    return (r-e*.0011-(e*1e-4*t/96 if d>0 else 0))/s,t
def run(ks,bd,vm,sm,rr,one=False):
    out=[]
    for a,b in F.items():
        ev=[]
        for k in ks:
            for d in [1,-1]:
                T,e,at,x=sig(b,k,d,bd,vm)
                for j in np.flatnonzero(x&(T>=S0)&(np.arange(len(T))>60)&(e<len(b))): ev.append((e[j],d,at[j],k,b[e[j],0]))
        ev.sort(); free=-1
        for i,d,at,k,t in ev:
            if one and i<free: continue
            r=tr(b,i,at,d,k,sm,rr)
            if r: out.append((a if a!='btc' else ('live' if t>=LV else 'btc1' if t<C1 else 'btc2'),d,k,t,r[0])); free=i+r[1]
    return pd.DataFrame(out,columns=['g','d','k','t','r'])
S=lambda D:' '.join(f"{g}:{len(q)} {q.r.mean():+.2f}" for g,q in D.groupby('g'))
if __name__=='__main__':
    H=[48,72,96,144,288]
    for p in [(1.5,2,1.5,2),(1.2,2,1.5,2),(2,2,1.5,2),(1.5,1.5,1.5,2),(1.5,3,1.5,2),(1.5,0,1.5,2),(1.5,2,1,2),(1.5,2,2,1.5),(1.5,2,1.5,1),(1.5,2,1.5,3)]: print('몸통%s 거래량%s 손절%s 익절%sR'%p,S(run(H,*p)))
    D=run(H,1.5,2,1.5,2,True); D['m']=pd.to_datetime(D.t,unit='ms').dt.strftime('%Y-%m'); D['y']=D.m.str[:4]; print('동시에 한 건만',S(D)); q=D[D.g!='live']; rng=np.random.default_rng(1); z=q.groupby('m').r.agg(['sum','count']).values; w=rng.integers(0,len(z),(1000,len(z))); s=z[w].sum(1); print('합계',len(q),q.r.mean(),np.quantile(s[:,0]/s[:,1],[.05,.95]),'승률',(q.r>0).mean()); print(D.pivot_table(index='y',columns='g',values='r').round(2)); print(D[D.g=='live']); 
    b=F['btc'];print('최근 BTC 신호'); 
    for k,n in [(12,'1H'),(24,'2H'),(48,'4H'),(72,'6H'),(144,'12H')]:
        for d in [1,-1]:
            T,e,at,x=sig(b,k,d,1.5,2); print(n,d,[str(pd.Timestamp(t+k*300000,unit='ms')+pd.Timedelta('9h'))[5:16] for t in T[x&(T>LV)]][-6:])
