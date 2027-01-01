"""캔들·이평선·거래량 움직임에서 놓친 신호 찾기(사용자 요청 2027-01-01). 사건 정의는 결과를 보기 전에 정했고 롱·숏은 거울.
채점: 신호 봉 마감 뒤 다음 5분 시가 진입, 손절 1.5 ATR, 익절 3 ATR, 최대 48봉, 비용 0.11%+펀딩. 비교군은 같은 TF·방향의 모든 봉(최대 6000개).
python3 events-bt.py <out.json> <이름=5m.bin ...>   거래량 쪽 근거: 책 PDF p.33(반전 캔들+거래량) p.35(돌파) p.36(돌파 실패) p.37(앞선 저항 때보다 많은 거래량) p.54(3파 끝) p.90(이격+거래량)"""
import numpy as np, sys, json, pandas as pd
TF={'1H':12,'2H':24,'3H':36,'4H':48,'6H':72,'8H':96,'12H':144,'1D':288}; M5=300000
def frame(b,k):
    g=(b[:,0]//(k*M5)).astype('i8'); u,s=np.unique(g,return_index=True); e=np.r_[s[1:],len(b)]; n=e-s
    o=b[s,1]; h=np.maximum.reduceat(b[:,2],s); l=np.minimum.reduceat(b[:,3],s); c=b[e-1,4]; v=np.add.reduceat(b[:,5],s); return (u*k*M5)[:-1],o[:-1],h[:-1],l[:-1],c[:-1],v[:-1],e[:-1]
sma=lambda x,p: pd.Series(x).rolling(p).mean().values
rmax=lambda x,p: pd.Series(x).rolling(p).max().shift(1).values
def events(o,h,l,c,v):
    """롱 기준 사건. 숏은 가격을 뒤집어 같은 함수를 부른다"""
    n=len(c); pc=np.r_[np.nan,c[:-1]]; tr=np.fmax(h-l,np.fmax(abs(h-pc),abs(l-pc))); atr=sma(tr,14); rv=v/np.r_[np.nan,pd.Series(v).rolling(20).median().values[:-1]]; A=lambda x,k=1:np.r_[np.full(k,np.nan),x[:-k]]
    m={p:sma(c,p) for p in [5,10,20,60,120,240,480]}; rg=h-l; body=c-o; lw=np.minimum(o,c)-l; lo20=-rmax(-l,20); hi40=rmax(h,40); lo40=-rmax(-l,40); E={}
    ham=(lw>=.6*rg)&(rg>=atr)&(l<=lo20); E['반전캔들(아래꼬리, 20봉 저점) 거래량 2배↑ [p33]']=ham&(rv>=2); E['반전캔들(아래꼬리, 20봉 저점) 거래량 적음 [p33]']=ham&(rv<1.5)
    E['장악형']=(body>0)&(A(body)<0)&(c>A(o))&(o<=A(c)*1.0005)&(body>=.8*atr)&(l<=lo20*1.0+atr*.3)
    big=(body>=1.5*atr); E['장대봉 뒤 이어감 거래량 2배↑']=big&(rv>=2); E['장대봉 뒤 이어감 거래량 적음']=big&(rv<1.5); E['3봉 연속 같은 방향']=(body>0)&(A(body)>0)&(A(body,2)>0)&~(A(body,3)>0)
    for p in [20,60,120,240,480]:
        s=m[p]-A(m[p],3); E[f'{p}이평 눌림 지지(기울기 같은 쪽)']=(l<=m[p])&(c>m[p])&(A(c)>A(m[p]))&(s>0); E[f'{p}이평 종가 돌파']=(c>m[p])&(A(c)<=A(m[p]))
    for p in [20,60,120]:
        s=m[p]-A(m[p]); E[f'{p}이평 기울기 전환']=(s>0)&(A(s)<=0)&(A(s,5)<0)
    E['5/20 골든크로스']=(m[5]>m[20])&(A(m[5])<=A(m[20])); E['20/60 골든크로스']=(m[20]>m[60])&(A(m[20])<=A(m[60]))
    st=np.vstack([m[p] for p in [5,10,20,60,120]]); sp=(st.max(0)-st.min(0))/c; q=pd.Series(sp).rolling(200).quantile(.1).values; brk=(c>st.max(0))&(A(c)<=A(st.max(0)))
    E['이평 밀집(200봉 중 하위 10%) 뒤 돌파']=brk&(A(sp)<=A(q)); E['이평 밀집 뒤 돌파 + 거래량 2배↑']=brk&(A(sp)<=A(q))&(rv>=2)
    ar=(m[5]>m[20])&(m[20]>m[60])&(m[60]>m[120])&(m[120]>m[240]); E['정배열 처음 완성']=ar&~np.r_[False,ar[:-1]]
    far=(c<m[20]-2.5*atr); f1=far&~np.r_[False,far[:-1]]; E['20이평에서 2.5ATR 이격 되돌림 거래량 2배↑ [p90]']=f1&(rv>=2); E['20이평에서 2.5ATR 이격 되돌림 거래량 적음 [p90]']=f1&(rv<1.5)
    b40=(c>hi40)&(A(c)<=A(hi40)); E['40봉 고점 돌파 거래량 2배↑ [p35]']=b40&(rv>=2); E['40봉 고점 돌파 거래량 적음 [p35]']=b40&(rv<1.2)
    ih=np.full(n,-1); w=np.lib.stride_tricks.sliding_window_view(h,40); ih[40:]=np.argmax(w[:-1],1)+np.arange(n-40); pv=np.where(ih>=0,v[ih],np.nan); E['돌파 봉 거래량 > 앞선 고점 봉 거래량 [p37]']=b40&(v>pv); E['돌파 봉 거래량 < 앞선 고점 봉 거래량 [p37]']=b40&(v<pv)
    fb=(l<lo40)&(c>lo40)&(lw>=.5*rg); E['40봉 저점 이탈 실패 거래량 2배↑ [p36]']=fb&(rv>=2); E['40봉 저점 이탈 실패 거래량 적음 [p36]']=fb&(rv<1.5)
    nl=(l<lo40)&(c<o); E['새 저점 + 거래량 3배↑ 되돌림 [p54]']=nl&(rv>=3); E['새 저점 + 거래량 적음 되돌림 [p54]']=nl&(rv<1.5)
    E['정배열 눌림에 거래량 마름(0.6배↓)']=(m[20]>m[60])&(m[60]>m[120])&(l<=m[20])&(c>m[60])&(rv<.6)
    return E,atr
def trade(b,ix,d,at,k,cost=.0011):
    """벡터가 아닌 5분 경로 채점"""
    H,L,O=b[:,2],b[:,3],b[:,1]; out=np.full(len(ix),np.nan)
    for q,(i,a) in enumerate(zip(ix,at)):
        if i+48*k>=len(b) or not a>0: continue
        e=O[i]; s=1.5*a; h=H[i:i+48*k]; l=L[i:i+48*k]; up,dn=(h>=e+2*s,l<=e-s) if d>0 else (l<=e-2*s,h>=e+s); iu=up.argmax() if up.any() else 10**9; il=dn.argmax() if dn.any() else 10**9
        if il<=iu and il<10**9: r=-s;t=il
        elif iu<10**9: r=2*s;t=iu
        else: r=d*(O[i+48*k]-e);t=48*k
        out[q]=(r-e*cost-(e*1e-4*t/96 if d>0 else 0))/s
    return out
if __name__=='__main__':
    rng=np.random.default_rng(3); rows=[]; base={}; C1=pd.Timestamp('2023-11-15').value//10**6; LV=pd.Timestamp('2026-12-18').value//10**6; S0=pd.Timestamp('2018-07-01').value//10**6
    for a in sys.argv[2:]:
        nm,f=a.split('='); b=np.fromfile(f,'f8').reshape(-1,6)
        for tf,k in TF.items():
            T,o,h,l,c,v,e=frame(b,k)
            for d in [1,-1]:
                E,atr=events(o,h,l,c,v) if d>0 else events(-o,-l,-h,-c,v)
                ok=(T>=S0)&(T<LV)&(np.arange(len(T))>500)&(e<len(b)); gp=lambda t:(nm+('1' if t<C1 else '2')) if nm=='BTC' else nm
                I=np.flatnonzero(ok); J=rng.choice(I,min(len(I),6000),replace=False); r=trade(b,e[J],d,atr[J],k); gg=np.array([gp(t) for t in T[J]])
                for g in set(gg): base[f'{g}|{tf}|{d}']=float(np.nanmean(r[gg==g]))
                for name,x in E.items():
                    J=np.flatnonzero(ok&(x==True)); r=trade(b,e[J],d,atr[J],k)
                    for t,z in zip(T[J],r):
                        if z==z: g=gp(t); rows.append((name,g,tf,d,int(t),round(float(z),3),round(float(z)-base[f'{g}|{tf}|{d}'],3)))
    D=pd.DataFrame(rows,columns=['ev','g','tf','d','t','r','x']); D.to_pickle('/tmp/g/ev.pkl'); D['m']=pd.to_datetime(D.t,unit='ms').dt.strftime('%Y-%m')
    def lo(q):
        z=q.groupby('m').x.agg(['sum','count']).values; w=rng.integers(0,len(z),(400,len(z))); s=z[w].sum(1); return np.quantile(s[:,0]/s[:,1],[.05,.95])
    res=[]
    for ev,q in D.groupby('ev',sort=False):
        o={'ev':ev}
        for g in ['BTC1','BTC2','ETH','SOL']:
            z=q[q.g==g]; o[g]=[len(z),round(z.r.mean(),3),round(z.x.mean(),3)]
        o['ci']=[round(float(y),3) for y in lo(q)]; o['all']=[round(q.r.mean(),3),round(q.x.mean(),3)]; res.append(o)
    json.dump({'base':base,'res':res},open(sys.argv[1],'w'),ensure_ascii=False); res.sort(key=lambda o:-o['all'][1])
    for o in res: print(o['ev'],'|',' '.join(f"{g} {o[g][0]}:{o[g][1]:+.2f}({o[g][2]:+.2f})" for g in ['BTC1','BTC2','ETH','SOL']),'| 합계',o['all'],'비교대비90%',o['ci'])
