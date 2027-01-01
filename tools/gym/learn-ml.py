import numpy as np, json, lightgbm as lgb, warnings, sys, datetime as dt
warnings.filterwarnings('ignore')
def load(a):
    j=json.load(open(f'/tmp/g/f-{a}.json')); F=np.fromfile(f'/tmp/g/f-{a}.f32',dtype='f4').reshape(j['rows'],-1); return j,F
D={a:load(a) for a in ['btc','eth','sol']}; N=D['btc'][0]['names']; nx=D['btc'][0]['nx']; I={n:i for i,n in enumerate(N)}
X=np.vstack([D[a][1] for a in D]); A=np.concatenate([np.full(len(D[a][1]),k) for k,a in enumerate(D)])
T=np.round(X[:,0].astype('f8')*1e6/108e5)*108e5/1e3
Y=np.array([dt.datetime.utcfromtimestamp(t).year for t in T]); ym=np.array([dt.datetime.utcfromtimestamp(t).strftime('%Y-%m') for t in T])
feat=[i for i in range(2,nx)]; LIVE=dt.datetime(2026,12,18).timestamp()
P=dict(n_estimators=300,learning_rate=.03,num_leaves=15,min_child_samples=400,subsample=.5,subsample_freq=1,colsample_bytree=.2,reg_lambda=20,verbose=-1,n_jobs=4)
def wf(y,obj='binary',alpha=None,cols=feat,years=range(2020,2028),**k):
    out=np.full(len(y),np.nan)
    for yr in years:
        s=dt.datetime(yr,1,1).timestamp(); tr=(T<s-7*86400)&np.isfinite(y); te=(Y==yr)
        if te.sum()==0: continue
        m=(lgb.LGBMClassifier(**{**P,**k}) if obj=='binary' else lgb.LGBMRegressor(objective='quantile',alpha=alpha,**{**P,**k}))
        m.fit(X[tr][:,cols],y[tr]); out[te]=m.predict_proba(X[te][:,cols])[:,1] if obj=='binary' else m.predict(X[te][:,cols])
    return out
rng=np.random.default_rng(1)
def ci(v,mask,B=500):
    v=v[mask]; m=ym[mask]; u,inv=np.unique(m,return_inverse=True); s=np.bincount(inv,v); n=np.bincount(inv); r=[]
    for _ in range(B):
        q=rng.integers(0,len(u),len(u)); r.append(s[q].sum()/n[q].sum())
    return round(float(v.mean()),4),round(float(np.quantile(r,.05)),4),round(float(np.quantile(r,.95)),4)
per={'BTC20-23':(A==0)&(T<dt.datetime(2023,11,15).timestamp()),'BTC23-26':(A==0)&(T>=dt.datetime(2023,11,15).timestamp())&(T<LIVE),'ETH':(A==1)&(T<LIVE),'SOL':(A==2)&(T<LIVE),'live':(A==0)&(T>=LIVE)}
