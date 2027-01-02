"""큰 힘 쪽(12H·4H 대파동 둘 다 같은 쪽)으로, 단기 차트 반대 패턴이 끌고 갈 이평에서 진입. 정의는 결과 보기 전에 정함. 롱 기준, 숏은 거울.
패턴: 단기 TF 소/중/대파동 %K가 두 번째 봉우리(첫 봉우리+3 이하)에서 %D 아래로 마감. 도달 이평: 소 10·20, 중 20·60, 대 60·120. 그 이평이 현재가 아래일 때만.
주문: 직전 마감봉 이평값에 지정가, 24봉 유효. A=닿자마자(손절 2ATR), B=닿은 뒤 12봉 안 소파동이 %D 위로 마감하면 종가 진입(손절 저점-0.5ATR). 손절폭 최소 0.4%. 최대 48봉."""
import importlib.util,sys,numpy as np,pandas as pd
P=''+__import__('os').path.dirname(__import__('os').path.abspath(__file__))+'/pullback-bt.py'
sp=importlib.util.spec_from_file_location('g',P);g=importlib.util.module_from_spec(sp);sp.loader.exec_module(g);f=g.f;sh,sma,M5=f.sh,f.sma,f.M5
a,tf=sys.argv[1:3];K={'10m':2,'15m':3,'30m':6,'1H':12,'2H':24,'4H':48}[tf];b=np.fromfile(sys.argv[3]).reshape(-1,6);t5=b[:,0];rows=[];rng=np.random.default_rng(1)
for s in (1,-1):
    fl=lambda x:(x[1],x[2],x[3],x[4]) if s>0 else (-x[1],-x[3],-x[2],-x[4])
    o5,h5,l5,c5=fl(b.T);S={}
    for t in ('1H','4H','12H'):
        B=g.fr(b,g.K[t]);o,h,l,c=fl(B);k,d=f.stoch(h,l,c,*f.W['대']);S[t]=(B[0],np.where(np.isfinite(d),np.sign(k-d),0))
    st=lambda t,T:S[t][1][np.maximum(np.searchsorted(S[t][0],T,side='right')-1,0)]
    B6=g.fr(b,72);c6=fl(B6)[3];x6,y6=sma(c6,60),sma(c6,120);U=(x6>sh(x6,3))&(y6>sh(y6,3));DD=(x6<sh(x6,3))&(y6<sh(y6,3));slope=lambda T:(lambda i:int(U[i])-int(DD[i]))(max(np.searchsorted(B6[0],T,side='right')-1,0))
    big5=(st('4H',t5)==1)&(st('12H',t5)==1);cand=np.flatnonzero(big5&(t5>=f.EDGE[0]))
    B=g.fr(b,K);T=B[0];o,h,l,c=fl(B);pc=sh(c);atr=sma(np.fmax(h-l,np.fmax(abs(h-pc),abs(l-pc))),14);ma={p:sma(c,p) for p in (10,20,60,120)}
    ks,ds=f.stoch(h,l,c,*f.W['소']);ups=(ks>ds)&(sh(ks)<=sh(ds))
    for w,tg in (('소',(10,20)),('중',(20,60)),('대',(60,120))):
        k,d=f.stoch(h,l,c,*f.W[w]);x,A=f.trig(-k,-d,-h);pk0,pk1=-A[:,0],-A[:,1];ev=np.flatnonzero(x&(pk1<=pk0+3)&(T>=f.EDGE[0])&(st('4H',T)==1)&(st('12H',T)==1))
        for p in tg:
            m=ma[p];busy=-1
            for i in ev:
                if i<=busy or not np.isfinite(m[i]) or c[i]<=m[i] or i+76>=len(T):continue
                i0=np.searchsorted(t5,T[i]);n=24*K
                if i0+n+50*K>=len(t5):continue
                lv=np.repeat(m[i:i+24],K)[:n];q=np.flatnonzero(l5[i0:i0+n]<=lv);base=dict(a=a,tf=tf,s=s,w=w,p=p,t=T[i],dist=(c[i]-m[i])/abs(c[i])*100,slope=slope(T[i]),h1=int(st('1H',T[i])))
                if not len(q):rows.append(dict(base,ev=0));busy=i+24;continue
                j=i0+q[0];e=min(lv[q[0]],o5[j]);bi=i+q[0]//K;r=max(2*atr[bi],.004*abs(e));busy=bi
                rows.append(dict(base,ev=1,h=(q[0]+1)/12,rp=r/abs(e)*100,**g.play(h5,l5,c5,j,e,e-r,48*K,s>0)))
                z=int(cand[rng.integers(0,len(cand)-50*K)]);
                if z+50*K<len(t5):rows.append(dict(base,ev=2,**g.play(h5,l5,c5,z,c5[z],c5[z]-r/abs(e)*abs(c5[z]),48*K,s>0)))
                u=np.flatnonzero(ups[bi+1:bi+13])
                if len(u):
                    v=bi+1+u[0];lo=l[bi+1:v+1].min();e2=c[v];r2=max(e2-lo+.5*atr[v],.004*abs(e2));j2=np.searchsorted(t5,T[v])-1;rows.append(dict(base,ev=3,rp=r2/abs(e2)*100,**g.play(h5,l5,c5,j2,e2,e2-r2,48*K,s>0)))
pd.DataFrame(rows).to_pickle(sys.argv[4]);print(a,tf,len(rows))
