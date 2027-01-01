"""확신도 두 조건(① 6H 60·120이평 기울기 ② 장대봉)을 다른 코드로 다시 확인하고, 실제 셋업처럼 10분 신호로 들어갈 때도 통하는지 본다.
기준은 결과를 보기 전에 정함: BTC 두 기간·ETH·SOL 모두 2개 맞음 R>0 이고, 합계 (2개 - 0개) 차이의 90% 하한>0 이면 통한다고 본다.
A) 4H~1D 중·대파동 쌍바닥 확정 봉 종가 진입, 손절 1.5ATR·익절 3ATR, 48봉.  장대봉은 신호 TF 것. ATR 을 앞 봉까지(prev) / 그 봉 포함(incl, tools/depth.js 방식) 두 가지로 센다.
B) 10분 중·대파동 쌍바닥 확정 + 마감된 1H 대파동이 같은 쪽(U4)일 때 종가 진입, 손절 1.5 × 1H ATR·익절 3 × 1H ATR, 48시간. 장대봉은 4H~12H 가운데 가장 최근 것.
비용 0.11% + 롱 펀딩 8시간마다 0.01%. 숏은 거울. python3 conf-bt.py <자산> <5m.bin> <out.pkl> · python3 conf-bt.py sum <out.json> <pkl...>"""
import importlib.util,sys,os,json,pickle,numpy as np,pandas as pd
sp=importlib.util.spec_from_file_location('f',os.path.join(os.path.dirname(os.path.abspath(__file__)),'flow-bt.py')); f=importlib.util.module_from_spec(sp); sp.loader.exec_module(f); sh,sma=f.sh,f.sma
K={'10m':2,'1H':12,'4H':48,'6H':72,'8H':96,'12H':144,'1D':288}
def fr(b,k): # 거래량까지
    g=(b[:,0]//(k*f.M5)).astype('i8'); u,s=np.unique(g,return_index=True); e=np.r_[s[1:],len(b)]
    return [x[:-1] for x in (u*k*f.M5+k*f.M5,b[s,1],np.maximum.reduceat(b[:,2],s),np.minimum.reduceat(b[:,3],s),b[e-1,4],np.add.reduceat(b[:,5],s))]
def play(q,i,A,cap,hr,long): # i 봉 종가 진입
    o,h,l,c=q; n=len(c); e=c[i]; R=np.full(len(i),np.nan); H=np.full(len(i),float(cap)); lv=np.isfinite(A)&(A>0)&(i+cap<n)
    R[lv]=0; ok=lv.copy()
    for j in range(1,cap+1):
        k=np.minimum(i+j,n-1); a=lv&(l[k]<=e-1.5*A); R[a]=-1; H[a]=j; lv&=~a; a=lv&(h[k]>=e+3*A); R[a]=2; H[a]=j; lv&=~a
    k=np.minimum(i+cap,n-1); R[lv]=((c[k]-e)/(1.5*A))[lv]; return np.where(ok,R-(.0011+(.0001*H*hr/8 if long else 0))*abs(e)/(1.5*A),np.nan)
def run(a,p):
    b=np.fromfile(p).reshape(-1,6); B={t:fr(b,k) for t,k in K.items()}; out=[]
    for s in (1,-1):
        M={t:((x[0],*x[1:5]) if s>0 else (x[0],-x[1],-x[3],-x[2],-x[4])) for t,x in B.items()}; Z={}
        for t,(T,o,h,l,c) in M.items():
            pc=sh(c); atr=sma(np.fmax(h-l,np.fmax(abs(h-pc),abs(l-pc))),14); v=B[t][5]; md=sh(pd.Series(v).rolling(20).median().values); r={'atr':atr}
            for nm,at in (('prev',sh(atr)),('incl',atr)):
                big=(abs(c-o)>=1.5*at)&(v>=2*md); r[nm]=pd.Series(np.where(big,np.sign(c-o),np.nan)).ffill(limit=7).values; r[nm+'T']=pd.Series(np.where(big,T,np.nan)).ffill(limit=7).values
            tr={}
            for w in ('중','대'): k,d=f.stoch(h,l,c,*f.W[w]); x,A=f.trig(k,d,l); tr[w]=x&(A[:,1]>=A[:,0]-3)&(A[:,0]<=30); r[w]=(k,d)
            r['sig']=tr['중']|tr['대']; Z[t]=r
        c6=M['6H'][4]; m6,m12=sma(c6,60),sma(c6,120); up=(m6>sh(m6,3))&(m12>sh(m12,3))
        def at(t,T,x): i=np.searchsorted(M[t][0],T,side='right')-1; return np.where(i>=0,x[np.maximum(i,0)],np.nan)
        for t in ('4H','6H','8H','12H','1D','10m'):
            T,o,h,l,c=M[t]; q=(o,h,l,c); hr=K[t]/12; g=Z[t]['sig'].copy()
            if t=='10m': k,d=Z['1H']['대']; g&=at('1H',T,(k>d).astype(float))==1
            i=np.flatnonzero(g&(T>=f.EDGE[0])&(T<f.EDGE[2])); T=T[i]
            if t=='10m': A=at('1H',T,Z['1H']['atr']); cap=288
            else: A=Z[t]['atr'][i]; cap=48
            R=play(q,i,A,cap,hr,s>0); S=at('6H',T,up.astype(float))==1; d={'t':T,'R':R,'S':S}
            for nm in ('prev','incl'):
                if t!='10m': d[nm]=Z[t][nm][i]>0
                else: # 살아 있는 것 중 가장 최근
                    X=np.array([at(z,T,Z[z][nm+'T']) for z in ('4H','6H','8H','12H')]); Y=np.array([at(z,T,Z[z][nm]) for z in ('4H','6H','8H','12H')]); life=np.array([K[z]*f.M5*8 for z in ('4H','6H','8H','12H')])[:,None]
                    X=np.where(np.isfinite(X)&(T<X+life),X,-1); j=X.argmax(0); d[nm]=(X.max(0)>0)&(Y[j,np.arange(len(T))]>0)
            d=pd.DataFrame(d); d['a']=a; d['s']=s; d['tf']=t; d['p']=(d.t>=f.EDGE[1]).astype(int); out.append(d.dropna(subset=['R']))
    return pd.concat(out)
if sys.argv[1]!='sum': run(sys.argv[1],sys.argv[2]).to_pickle(sys.argv[3]); sys.exit()
D=pd.concat([pd.read_pickle(x) for x in sys.argv[3:]]); D['mo']=(D.t//(30*864e5)).astype(int); rng=np.random.default_rng(5); J={'note':'[건수, 평균R, 승률] · diff = 2개-0개 차이 [5%, 95%]'}
for lab,x in (('A 4H~1D',D[D.tf!='10m']),('B 10분 진입',D[D.tf=='10m'])):
    for nm in ('prev','incl'):
        n=x.S.astype(int)+x[nm].astype(int); G={'BTC 18~23':(x.a=='BTC')&(x.p==0),'BTC 23~26':(x.a=='BTC')&(x.p==1),'ETH':x.a=='ETH','SOL':x.a=='SOL','합계':x.a!=''}; r={g:{v:[int((m&(n==v)).sum()),round(x.R[m&(n==v)].mean(),3),round((x.R[m&(n==v)]>0).mean(),3)] for v in (0,1,2)} for g,m in G.items()}
        w=pd.DataFrame({'mo':x.mo,'a':x.R*(n==2),'na':(n==2)*1,'b':x.R*(n==0),'nb':(n==0)*1}).groupby('mo').sum().values; v=w[rng.integers(0,len(w),(3000,len(w)))].sum(1)
        r['2개 90%']=np.percentile(v[:,0]/v[:,1],[5,95]).round(3).tolist(); r['diff']=np.percentile(v[:,0]/v[:,1]-v[:,2]/v[:,3],[5,95]).round(3).tolist(); J[lab+' / '+nm]=r
        print('==',lab,nm); [print('  ',k,z) for k,z in r.items()]
json.dump(J,open(sys.argv[2],'w'),ensure_ascii=False)
