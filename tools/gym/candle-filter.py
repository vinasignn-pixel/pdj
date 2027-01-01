from candle_bt import *
def state(a,ks=(48,72,96,144),look=8,bd=1.5,vm=2):
    b=F[a]; ev=[]
    for k in ks:
        for d in [1,-1]:
            T,e,at,x=sig(b,k,d,bd,vm); ev+= [(T[j]+k*300000,T[j]+(1+look)*k*300000,d) for j in np.flatnonzero(x)]
    return sorted(ev)
EV={a:state(a) for a in F}
def side(a,t,d):
    z=[x for x in EV[a] if x[0]<=t<x[1]]
    if not z: return '없음'
    return '같은쪽' if z[-1][2]==d else '반대쪽'
if __name__=='__main__':
    d=pd.read_pickle('fm.pkl'); d=d[d.t.isin(['60','120','180','240','360','480','720'])&d.S.isin(['S2','S3','S4','SL'])]
    import bisect
    def fast(a,t,dd,cache={}):
        if a not in cache: cache[a]=(np.array([x[0] for x in EV[a]]),np.array([x[1] for x in EV[a]]),np.array([x[2] for x in EV[a]]))
        s,e,v=cache[a]; i=np.searchsorted(s,t,'right'); 
        for j in range(i-1,max(-1,i-12),-1):
            if e[j]>t: return '같은쪽' if v[j]==dd else '반대쪽'
        return '없음'
    d['v']=[fast(a,t,1 if L else -1) for a,t,L in zip(d.a,d['T'],d.L)]
    g=d.groupby(['S','v','g']); print(pd.DataFrame({'n':g.size(),'ATR1':g.e1.mean(),'maR':g.mar.mean(),'fxR':g.fxr.mean()}).round(3).unstack('g').swaplevel(axis=1).sort_index(axis=1).to_string())
