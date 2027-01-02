"""확정 전에 따라가기 시험(사용자 요청 2027-01-02 03:17). 정의는 결과를 보기 전에 정함. 숏은 거울로 합침(아래는 롱 기준).
상태 = 큰 차트 대파동이 첫 바닥을 만들고 돌아섰다가 다시 내려오는 중(%K<%D, 미확정)이고 지금까지의 %K 최저가 첫 바닥 -3 이상.
방아쇠(그 하강 구간에서 처음 한 번만) = 같은 차트 중파동 쌍바닥 / 같은 차트 소파동 쌍바닥 / 짝 차트 대파동 쌍바닥 / 짝 차트 중파동 쌍바닥.
확정 = 같은 구간의 대파동 %K가 %D 를 넘고 바닥이 첫 바닥 -3 이상. 쌍바닥이 안 된 경우(더 낮아짐)도 예상 진입에는 모두 들어 있음.
손절 1.5 ATR·익절 3 ATR(큰 차트 ATR), 또는 두 바닥 중 낮은 가격 손절·2배 익절. 큰 차트 48봉까지, 비용 0.11% + 펀딩 0.01%/8시간. 체결은 10분봉 종가, 같은 봉이면 손절.
python3 predict-bt.py <out.json> <자산=5m.bin ...>"""
import importlib.util, sys, json, os, numpy as np
d_='/home/user/pdj/tools/gym'; sp=importlib.util.spec_from_file_location('f',d_+'/flow-bt.py'); f=importlib.util.module_from_spec(sp); sp.loader.exec_module(f)
D={a.split('=')[0]:a.split('=')[1] for a in sys.argv[2:]}; rng=np.random.default_rng(1)
TF={'1H':(12,2,'10분'),'2H':(24,6,'30분'),'4H':(48,12,'1H'),'6H':(72,24,'2H'),'12H':(144,24,'2H'),'1D':(288,72,'6H')}; ROW=[]
def fr(b,k,s): t,o,h,l,c=f.frame(b,k); return (t,h,l,c) if s>0 else (t,-l,-h,-c)
def db(h,l,c,w): k,d=f.stoch(h,l,c,*f.W[w]); x,A=f.trig(k,d,l); return x&(A[:,1]>=A[:,0]-3)
for ai,(a,p) in enumerate(D.items()):
    b=np.fromfile(p).reshape(-1,6)
    for s in (1,-1):
        t0,h0,l0,c0=fr(b,2,s); n0=len(t0)
        def play(T,risk,mult,cap,sl=None):
            i=np.searchsorted(t0,T); 
            if i>=n0-2: return np.nan,np.nan
            e=c0[i]; r=risk if sl is None else e-sl
            if r<=0: return np.nan,e
            j=min(n0,i+1+cap); L=l0[i+1:j]<=e-r; H=h0[i+1:j]>=e+mult*r; x=L.argmax() if L.any() else 10**9; y=H.argmax() if H.any() else 10**9
            if min(x,y)==10**9:
                if j==n0: return np.nan,e
                R=(c0[j-1]-e)/r; q=j-1-i
            else: R=-1. if x<=y else float(mult); q=min(x,y)+1
            return R-(.0011+.0001*q/48)*abs(e)/r,e
        th,_h,_l,_c=fr(b,12,s); k1,d1=f.stoch(_h,_l,_c,20,10,10); t4,_h,_l,_c=fr(b,48,s); k4,d4=f.stoch(_h,_l,_c,10,5,5)
        G1=lambda T:(lambda q:q>=0 and k1[q]>d1[q])(np.searchsorted(th,T,side='right')-1); G4=lambda T:(lambda q:q>=0 and k4[q]>d4[q])(np.searchsorted(t4,T,side='right')-1); up1=np.flatnonzero((k1>d1)&~np.r_[False,(k1>d1)[:-1]])
        def late(T,sl,cap): # 1H 대파동이 %D 를 넘어 마감할 때까지 기다림(48시간, 그 전에 손절가에 닿으면 안 들어감)
            q=np.searchsorted(th[up1],T,side='right')
            if q>=len(up1) or th[up1[q]]-T>48*3.6e6: return np.nan
            T2=th[up1[q]]; a,z_=np.searchsorted(t0,T),np.searchsorted(t0,T2)
            if z_>=n0-2 or (l0[a+1:z_+1]<=sl).any(): return np.nan
            return play(T2,0,2,cap,sl)[0]
        for tf,(k,kp,_) in TF.items():
            t,h,l,c=fr(b,k,s); n=len(t); K,Dd=f.stoch(h,l,c,20,10,10); pc=f.sh(c); at=f.sma(np.fmax(h-l,np.fmax(abs(h-pc),abs(l-pc))),14); m60,m120=f.sma(c,60),f.sma(c,120); sl6=(m60>f.sh(m60,3))&(m120>f.sh(m120,3)); sl_=(m60<f.sh(m60,3))&(m120<f.sh(m120,3))
            dn=(K<=Dd)&np.isfinite(Dd); st=np.flatnonzero(dn&~np.r_[False,dn[:-1]]); en=np.array([x+np.argmax(~dn[x:]) if (~dn[x:]).any() else n for x in st]); cap=48*k//2
            tp,hp,lp,cp=fr(b,kp,s); tr=[(t,db(h,l,c,'중')),(t,db(h,l,c,'소')),(tp,db(hp,lp,cp,'대')),(tp,db(hp,lp,cp,'중'))]; tt=[q[0][np.flatnonzero(q[1])] for q in tr]
            for q in range(1,len(st)):
                x,e=st[q],en[q]
                if e>=n or not(f.EDGE[0]<=t[x]<f.EDGE[2]) or not np.isfinite(at[x]) or not np.isfinite(m120[x-3]): continue
                k0=K[st[q-1]:en[q-1]].min(); p0=l[st[q-1]:en[q-1]].min(); run=np.minimum.accumulate(K[x:e]); done=run[-1]>=k0-3; per=int(t[x]>=f.EDGE[1]); pmn=np.minimum.accumulate(l[x:e])
                cf=play(t[e],1.5*at[e],2,cap)+(play(t[e],0,2,cap,min(p0,l[x:e+1].min()))[0],) if done else (np.nan,)*3
                for g in range(4):
                    i0=np.searchsorted(tt[g],t[x],side='left'); hit=None
                    while i0<len(tt[g]) and tt[g][i0]<t[e]:
                        z=min(np.searchsorted(t,tt[g][i0],side='right')-1,e-1)-x
                        if run[z]>=k0-3: hit=(tt[g][i0],z)
                        break_=hit is not None; i0+=1
                        if break_: break
                    if hit is None: continue
                    T,z=hit; a1=at[x+z]; r1,e1=play(T,1.5*a1,2,cap); r2,_e=play(T,0,2,cap,min(p0,pmn[z]) )
                    _s=min(p0,pmn[z]); ROW.append((ai,s,list(TF).index(tf),per,T,g,done,r1,r2,cf[0],cf[2],(cf[1]-e1)/a1 if done else np.nan,1 if sl6[x+z] else -1 if sl_[x+z] else 0,k0<20,K[x+z]<50,(t[e]-T)/3.6e6,G1(T),G4(T),late(T,_s,cap)))
np.save(sys.argv[1],np.array(ROW,float))
