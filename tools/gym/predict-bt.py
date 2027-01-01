"""확정 전에 따라가기 시험(사용자 요청 2027-01-02 03:17). 정의는 결과를 보기 전에 정함. 숏은 거울로 합침(아래는 롱 기준).
상태 = 큰 차트 대파동이 첫 바닥을 만들고 돌아섰다가 다시 내려오는 중(%K<%D, 미확정)이고 지금까지의 %K 최저가 첫 바닥 -3 이상.
방아쇠(그 하강 구간에서 처음 한 번만) = 같은 차트 중파동 쌍바닥 / 같은 차트 소파동 쌍바닥 / 짝 차트 대파동 쌍바닥 / 짝 차트 중파동 쌍바닥.
확정 = 같은 구간의 대파동 %K가 %D 를 넘고 바닥이 첫 바닥 -3 이상. 쌍바닥이 안 된 경우(더 낮아짐)도 예상 진입에는 모두 들어 있음.
손절 1.5 ATR·익절 3 ATR(큰 차트 ATR), 또는 두 바닥 중 낮은 가격 손절·2배 익절. 큰 차트 48봉까지, 비용 0.11% + 펀딩 0.01%/8시간. 체결은 10분봉 종가, 같은 봉이면 손절.
python3 predict-bt.py <out.json> <자산=5m.bin ...>"""
import importlib.util, sys, json, os, numpy as np
d_=os.path.dirname(os.path.abspath(__file__)); sp=importlib.util.spec_from_file_location('f',d_+'/flow-bt.py'); f=importlib.util.module_from_spec(sp); sp.loader.exec_module(f)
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
                    ROW.append((ai,s,list(TF).index(tf),per,T,g,done,r1,r2,cf[0],cf[2],(cf[1]-e1)/a1 if done else np.nan,1 if sl6[x+z] else -1 if sl_[x+z] else 0,k0<20,K[x+z]<50,(t[e]-T)/3.6e6))
M=np.array(ROW,float); J={}
def ci(t,x):
    g=np.isfinite(x);t,x=t[g],x[g]
    if len(x)<25:return [len(x)]
    _,q=np.unique((t//(30*864e5)).astype(int),return_inverse=True);s=np.bincount(q,x);n=np.bincount(q);r=rng.integers(0,len(s),(1500,len(s)));return [len(x),round(x.mean(),3),*np.round(np.quantile(s[r].sum(1)/n[r].sum(1),[.05,.95]),3).tolist()]
G=['같은 차트 중파동','같은 차트 소파동','짝 차트 대파동','짝 차트 중파동']
def rep(z,lab):
    for g in range(4):
        y=M[z&(M[:,5]==g)]
        if len(y)<40: continue
        o=dict(n=len(y),done=round(y[:,6].mean(),3),pred=ci(y[:,4],y[:,7]),conf=ci(y[:,4],y[:,9]),pred2=ci(y[:,4],y[:,8]),conf2=ci(y[:,4],y[:,10]),gain=round(np.nanmean(y[:,11]),2),failR=round(np.nanmean(y[y[:,6]==0,7]),2) if (y[:,6]==0).any() else None,okR=round(np.nanmean(y[y[:,6]==1,7]),2),h=round(np.median(y[:,15]),1)); J[lab+'|'+G[g]]=o
        print(lab,G[g],f"{o['n']}건 완성 {o['done']} | 예상 {o['pred'][1:]} 확정뒤 {o['conf']} | 바닥손절 예상 {o['pred2'][1:]} 확정뒤 {o['conf2'][1:]} | 더 싸게 {o['gain']}ATR, 완성때 {o['okR']} 실패때 {o['failR']}, 확정까지 {o['h']}h")
for i,tf in enumerate(TF):
    for p in (0,1): rep((M[:,2]==i)&(M[:,3]==p),f'{tf}|{p}')
print()
for p in (0,1): rep(M[:,3]==p,f'모든TF|{p}')
print('--- 첫 바닥 과매도 + %K 50 아래')
for p in (0,1): rep((M[:,3]==p)&(M[:,13]==1)&(M[:,14]==1),f'과매도|{p}')
print('--- 60·120 기울기 같은 쪽 / 반대')
for v,nm in ((1,'기울기 같은쪽'),(-1,'기울기 반대')):
    for lo,hi,tn in ((0,2,'1~4H'),(3,5,'6H~1D'),(3,3,'6H')):
        for p in (0,1): rep((M[:,3]==p)&(M[:,12]==v)&(M[:,2]>=lo)&(M[:,2]<=hi),f'{nm} {tn}|{p}')
json.dump(J,open(sys.argv[1],'w'),ensure_ascii=False); np.save('/tmp/fl/pred.npy',M)
