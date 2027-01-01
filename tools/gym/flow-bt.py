"""이평선 × 스토캐스틱 흐름 조합 시험(사용자 요청 2027-01-02). 조건은 결과를 보기 전에 정했고 롱·숏은 거울로 합쳐 센다.
방아쇠(소·중·대파동 %K가 %D를 넘는 봉, 바닥 모양 5가지) × 이평 상태 13가지 × 나머지 파동·상위 TF 상태 9가지.
채점: 신호 봉 종가 진입, 손절 1.5 ATR, 익절 3 ATR, 최대 48봉, 같은 봉에 둘 다 닿으면 손절, 비용 0.11%. 초과 = 같은 TF·기간·방향의 모든 봉 평균을 뺀 값.
python3 flow-bt.py <자산> <5m.bin> <TF> <out.npz>   (상태는 마감된 봉만, 상위 TF도 그 시각까지 마감된 봉만)"""
import numpy as np, pandas as pd, sys
TF={'10m':2,'30m':6,'1H':12,'2H':24,'4H':48,'6H':72,'12H':144,'1D':288}; PAR={'10m':'1H','30m':'2H','1H':'4H','2H':'12H','4H':'1D','6H':'1D','12H':'2D','1D':'W'}; K5={**TF,'2D':576,'W':2016}; M5=300000
T=lambda s:pd.Timestamp(s).value//10**6
EDGE=[T('2018-07-01'),T('2023-11-15'),T('2026-12-18')]
sma=lambda x,p:pd.Series(x).rolling(p).mean().values
def frame(b,k):
    off=4*864e5 if k==2016 else 0; g=((b[:,0]-off)//(k*M5)).astype('i8'); u,s=np.unique(g,return_index=True); e=np.r_[s[1:],len(b)]
    return tuple(x[:-1] for x in (u*k*M5+off+k*M5,b[s,1],np.maximum.reduceat(b[:,2],s),np.minimum.reduceat(b[:,3],s),b[e-1,4]))
def stoch(h,l,c,n,m,d):
    H=pd.Series(h).rolling(n).max().values;L=pd.Series(l).rolling(n).min().values
    with np.errstate(all='ignore'): f=np.where(H>L,(c-L)/(H-L)*100,50.); 
    f[:n-1]=np.nan; k=sma(f,m); return k,sma(k,d)
W={'소':(5,3,3),'중':(10,5,5),'대':(20,10,10)}
sh=lambda x,k=1:np.r_[np.full(k,np.nan),x[:-k]]
def trig(k,d,l):
    """%K 상향 돌파 봉과, 방금 끝난 바닥·그 앞 바닥의 %K 최저값과 가격 저점"""
    n=len(k); up=k>d; x=up&~np.r_[False,up[:-1]]&np.isfinite(sh(d)); x[:2]=False
    dn=(~up)&np.isfinite(d); s=np.flatnonzero(dn&~np.r_[False,dn[:-1]]); e=np.flatnonzero(x); K=np.where(np.isfinite(k),k,999.); 
    A=np.full((n,4),np.nan)
    if len(s)==0: return x,A
    j=np.searchsorted(s,e,side='left')-1; ok=j>=1; e=e[ok]; j=j[ok]
    end=np.r_[s[1:],n]; mk=np.minimum.reduceat(K,s); ml=np.minimum.reduceat(l,s) # 구간은 다음 하락 구간 시작까지지만 %K 최저는 하락 구간 안에 있음
    mk2=np.array([K[s[q]:i+1].min() for i,q in zip(e,j)]); ml2=np.array([l[s[q]:i+1].min() for i,q in zip(e,j)])
    A[e]=np.c_[mk[j-1],mk2,ml[j-1],ml2]; return x,A
def side(o,h,l,c,t,pr):
    n=len(c); pc=sh(c); atr=sma(np.fmax(h-l,np.fmax(abs(h-pc),abs(l-pc))),14); m={p:sma(c,p) for p in (5,10,20,60,120,240)}; sl={p:m[p]-sh(m[p],3) for p in m}
    st={w:stoch(h,l,c,*a) for w,a in W.items()}; TR={}
    for w,(k,d) in st.items():
        x,A=trig(k,d,l); k0,k1,p0,p1=A.T; hb=k1>=k0-3
        TR[w+' 돌파']=x; TR[w+' 쌍바닥']=x&hb; TR[w+' 과매도 쌍바닥']=x&hb&(k0<20); TR[w+' 낮아진 바닥']=x&(k1<k0-3); TR[w+' 다이버전스']=x&(k1>k0+3)&(p1<p0)
    f5=(m[5]>sh(m[5]))&(sh(m[5])<=sh(m[5],2)); i=np.flatnonzero(f5); db=np.zeros(n,bool); v=m[5][i-1]; last=np.zeros(n)-1
    if len(i)>1:
        g=np.r_[False,v[1:]>v[:-1]]; pos=np.searchsorted(i,np.arange(n),side='right')-1; db=(pos>=0)&g[np.maximum(pos,0)]&(np.arange(n)-i[np.maximum(pos,0)]<=6)&(m[5]>=sh(m[5]))
    turn=sl[20]>0; fresh=turn&(pd.Series((~turn).astype(float)).rolling(6).max().values>0)
    MA={'전체':np.ones(n,bool),'정배열(5>20>60>120)':(m[5]>m[20])&(m[20]>m[60])&(m[60]>m[120]),'역배열':(m[5]<m[20])&(m[20]<m[60])&(m[60]<m[120]),'20위·20상승':(c>m[20])&(sl[20]>0),'60위·20아래(눌림)':(c>m[60])&(c<m[20]),'20위·60아래(반등)':(c>m[20])&(c<m[60]),
        '5-20 변곡':(m[5]>m[20])&(sl[20]>0),'20-60 변곡':(m[20]>m[60])&(sl[60]>0),'20기울기 막 전환':fresh,'5이평 쌍바닥':db,'5·10·20·60 기울기 일치':(sl[5]>0)&(sl[10]>0)&(sl[20]>0)&(sl[60]>0),'20아래 2ATR 이격':c<m[20]-2*atr,'60 상승·120 상승':(sl[60]>0)&(sl[120]>0)}
    b=lambda w:st[w][0]>st[w][1]; po,ph,pl,pc_,ix=pr; pk,pd_=stoch(ph,pl,pc_,20,10,10); mk,md=stoch(ph,pl,pc_,10,5,5); p5,p20=sma(pc_,5),sma(pc_,20); ps=p20-sh(p20,3)
    at=lambda a:np.where(ix>=0,a[np.maximum(ix,0)],False).astype(bool)
    SS={'전체':np.ones(n,bool),'중파동 상승':b('중'),'대파동 상승':b('대'),'세 파동 모두 상승':b('소')&b('중')&b('대'),'대파동 20 아래':st['대'][0]<20,'대파동 80 위':st['대'][0]>80,'상위TF 대파동 상승':at(pk>pd_),'상위TF 중·대 상승 + 5-20 변곡':at((pk>pd_)&(mk>md)&(p5>p20)&(ps>0)),'상위TF 대파동 하락':at(pk<pd_)}
    # 채점
    e=c; S=1.5*atr; R=np.full(n,np.nan); live=np.isfinite(S)&(S>0); R_=np.zeros(n); 
    for j in range(1,49):
        H=np.r_[h[j:],np.full(j,np.nan)];L=np.r_[l[j:],np.full(j,np.nan)]
        a=live&(L<=e-S); R[a]=-1; live&=~a; a=live&(H>=e+2*S); R[a]=2; live&=~a; live&=~np.isnan(H)
    C48=np.r_[c[48:],np.full(48,np.nan)]; R[live]=((C48-e)/S)[live]; R-=.0011*np.abs(e)/S
    ok=np.isfinite(R)&np.isfinite(m[240])&(t>=EDGE[0])&(t<EDGE[2]); return TR,MA,SS,R,ok,(t>=EDGE[1]).astype(int)
def run(f,tf):
    b=np.fromfile(f).reshape(-1,6); t,o,h,l,c=frame(b,K5[tf]); P=frame(b,K5[PAR[tf]]); ix=np.searchsorted(P[0],t,side='right')-1; out=[]
    for s in (1,-1):
        a=(o,h,l,c) if s>0 else (-o,-l,-h,-c); q=P[1:] if s>0 else (-P[1],-P[3],-P[2],-P[4]); out.append(side(*a,t,(*q,ix)))
    return t,out
if __name__=='__main__':
    as_,f,tf,dst=sys.argv[1:]; t,out=run(f,tf); names=[];acc={}
    for TR,MA,SS,R,ok,per in out:
        X=R.copy()
        for p in (0,1): q=ok&(per==p); X[q]-=R[q].mean()
        for a,x in TR.items():
            i=np.flatnonzero(x&ok); r,z,p=R[i],X[i],per[i]
            for m_,u in MA.items():
                j=u[i]
                for s_,v in SS.items():
                    g=j&v[i]; w=acc.setdefault((a,m_,s_),np.zeros((2,4)))
                    for q in (0,1): y=g&(p==q); w[q]+=[y.sum(),r[y].sum(),z[y].sum(),(z[y]**2).sum()]
    np.savez(dst,keys=np.array(list(acc)),v=np.array(list(acc.values()))); print(as_,tf,'끝')
