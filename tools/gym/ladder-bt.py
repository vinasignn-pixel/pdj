"""10분 대파동 힘이 큰 차트로 번지는 단계 시험(사용자 요청 2027-01-02). 정의는 결과를 보기 전에 정함. 짝은 책 PDF p.118, 힘의 소멸은 p.195~196.
시작 = 10분 대파동 쌍바닥(차이 3 이하는 비슷) 확정. 단계 = 마감된 봉에서 %K>%D: 1 1H소(10분 대파동의 짝) 2 1H중 3 1H대 4 4H소(1H대의 짝) 5 4H중 6 4H대. 숏은 거울.
끊김 = 바닥 가격 이탈. 비교군 = 여섯 단계 상태·기간·바닥까지 거리(1H ATR 4칸)가 같고 10분 대파동이 %D 위인 아무 10분봉(30분마다), 바닥은 최근 60봉 저점.
python3 ladder-bt.py <out.json> <자산=5m.bin ...>"""
import importlib.util, sys, json, os, numpy as np
d_=os.path.dirname(os.path.abspath(__file__)); sp=importlib.util.spec_from_file_location('f',d_+'/flow-bt.py'); f=importlib.util.module_from_spec(sp); sp.loader.exec_module(f)
D={a.split('=')[0]:a.split('=')[1] for a in sys.argv[2:]}; rng=np.random.default_rng(1); ST=['1H 소','1H 중','1H 대','4H 소','4H 중','4H 대']; HZ=288; EV=[]; CT=[]; DY=[]; CD=[]
def roll_min(x,k): return f.pd.Series(x).rolling(k).min().values
for ai,(a,p) in enumerate(D.items()):
    b=np.fromfile(p).reshape(-1,6); t,o,h,l,c=f.frame(b,2); n=len(c); per=(t>=f.EDGE[1]).astype(int); ok=(t>=f.EDGE[0])&(t<f.EDGE[2])
    for s in (1,-1):
        H,L,C=(h,l,c) if s>0 else (-l,-h,-c); S=[]; 
        for k in (12,48):
            T,_,h2,l2,c2=f.frame(b,k); q=(h2,l2,c2) if s>0 else (-l2,-h2,-c2); ix=np.maximum(np.searchsorted(T,t,side='right')-1,0)
            for w in f.W.values(): kk,dd=f.stoch(*q,*w); S.append((kk>dd)[ix])
            if k==12: pc=f.sh(q[2]); at=f.sma(np.fmax(q[0]-q[1],np.fmax(abs(q[0]-pc),abs(q[1]-pc))),14)[ix]
        S=np.array(S).T
        K,Dd=f.stoch(H,L,C,20,10,10); x,A=f.trig(K,Dd,L); sig=x&(A[:,1]>=A[:,0]-3)&ok&np.isfinite(at); stop=np.fmin(A[:,2],A[:,3])
        mk,md=f.stoch(H,L,C,10,5,5); xt,At=f.trig(100-mk,100-md,-H); top=xt&(At[:,1]>=At[:,0]-3)  # 중파동 쌍봉(힘의 소멸)
        ctl=np.zeros(n,bool); ctl[::3]=True; ctl&=ok&np.isfinite(at)&(K>Dd)
        for src,mask,stp in ((EV,sig,stop),(CT,ctl,roll_min(L,60))):
            i=np.flatnonzero(mask); i=i[i<n-HZ-2]; m=len(i); up=dn=None; win=np.full(m,np.nan); R=np.full(m,np.nan); lv=np.ones(m,bool); lr=lv.copy(); e=C[i]; W2=2*at[i]; r15=1.5*at[i]; alive=lv.copy(); rk=np.full((m,6),0,'i4'); brk=np.zeros(m,'i4'); tp=np.zeros(m,'i4'); best=np.zeros(m,'i4')
            for j in range(0,HZ+1):
                k=i+j
                if j:
                    z=lv&(L[k]<=e-W2); win[z]=0; lv&=~z; z=lv&(H[k]>=e+W2); win[z]=1; lv&=~z
                    z=lr&(L[k]<=e-r15); R[z]=-1; lr&=~z; z=lr&(H[k]>=e+2*r15); R[z]=2; lr&=~z
                    z=alive&(L[k]<stp[i]); brk[z]=j; alive&=~z; z=(tp==0)&top[k]; tp[z]=j
                tog=np.cumprod(S[k],1).sum(1); best=np.where(alive,np.maximum(best,tog),best)  # 아래부터 끊기지 않고 켜진 단계 수
                new=S[k]&(rk==0)&alive[:,None]; rk[new]=j+1
            z=lr; R[z]=((C[i+HZ]-e)/r15)[z]; R-=.0011*abs(e)/r15
            code=(S[i]*(1<<np.arange(6))).sum(1); tog0=np.cumprod(S[i],1).sum(1); src.append(np.c_[np.full(m,ai),np.full(m,s),t[i],per[i],code,tog0,best,brk,tp,win,R,rk,np.digitize((e-stp[i])/at[i],[.7,1.3,2.2])])
            # 번진 순간: 시작 뒤 24시간 안, 바닥이 안 깨진 채 끊기지 않은 단계 수가 처음 g 에 닿은 봉에서 1H 1.5ATR 손절
        tg=np.cumprod(S,1).sum(1); pv=np.r_[0,tg[:-1]]; si=np.flatnonzero(sig); last=np.searchsorted(si,np.arange(n),side='right')-1; ls=si[np.maximum(last,0)]; csL=f.pd.Series(L).rolling(145,min_periods=1).min().values
        for g in range(1,7):
            z=np.flatnonzero((tg>=g)&(pv<g)&ok&np.isfinite(at)); z=z[z<n-HZ-2]; fr=(last[z]>=0)&(z-ls[z]<=144); un=np.array([L[q0:q1+1].min()>=stop[q0] if y else False for q0,q1,y in zip(ls[z],z,fr)]) if len(z) else fr
            e=C[z]; r15=1.5*at[z]; R=np.full(len(z),np.nan); lr=np.ones(len(z),bool); w=np.full(len(z),np.nan); lv=lr.copy(); W2=2*at[z]
            for j in range(1,HZ+1):
                k=z+j; q=lr&(L[k]<=e-r15); R[q]=-1; lr&=~q; q=lr&(H[k]>=e+2*r15); R[q]=2; lr&=~q; q=lv&(L[k]<=e-W2); w[q]=0; lv&=~q; q=lv&(H[k]>=e+W2); w[q]=1; lv&=~q
            R[lr]=((C[z+HZ]-e)/r15)[lr]; R-=.0011*abs(e)/r15; DY.append(np.c_[np.full(len(z),ai),t[z],per[z],np.full(len(z),g),fr&un,w,R])
E=np.vstack(EV);X=np.vstack(CT);Y=np.vstack(DY); J={}
def ci(t,x):
    g=np.isfinite(x);t,x=t[g],x[g]
    if len(x)<30:return [len(x)]
    _,q=np.unique((t//(30*864e5)).astype(int),return_inverse=True);s=np.bincount(q,x);n=np.bincount(q);r=rng.integers(0,len(s),(1500,len(s)));return [len(x),round(x.mean(),3),*np.round(np.quantile(s[r].sum(1)/n[r].sum(1),[.05,.95]),3).tolist()]
cell=lambda M:(M[:,4]+64*M[:,3]+128*M[:,0]+512*(M[:,1]>0)+1024*M[:,-1]).astype(int)
ce,cx=cell(E),cell(X)
def matched(v): # 같은 상태 비교군 평균을 신호마다 붙임
    g=np.isfinite(v); s=np.bincount(cx[g],v[g],4096);n=np.bincount(cx[g],minlength=4096); return (s/np.maximum(n,1))[ce]
print('① 번진 비율: 신호 때 꺼져 있던 단계가 바닥이 깨지기 전 24시간 안에 켜짐. 신호 vs 같은 상태 비교군')
for p in (0,1):
    for q,nm in enumerate(ST):
        off=(E[:,11+q]!=1)&(E[:,3]==p); v=lambda M:((M[:,11+q]>0)&(M[:,11+q]<=145)).astype(float); m=matched(v(X)); J[f'번짐|{nm}|{p}']=[int(off.sum()),round(v(E)[off].mean(),3),round(m[off].mean(),3)]; print(p,nm,J[f'번짐|{nm}|{p}'])
print('② 신호 때 이미 켜진 단계 수(아래부터)별: 1:1 방향 적중, 비교군과 차이, R')
mw,mr=matched(X[:,9]),matched(X[:,10])
for p in (0,1):
    for g in range(7):
        z=(E[:,5]==g)&(E[:,3]==p); J[f'신호때|{g}|{p}']=[ci(E[z,2],E[z,9]),ci(E[z,2],E[z,9]-mw[z]),ci(E[z,2],E[z,10]),ci(E[z,2],E[z,10]-mr[z])]; print(p,g,*J[f'신호때|{g}|{p}'])
print('③ 번진 순간 진입: 10분 신호에서 시작된 것 / 아닌 것')
for p in (0,1):
    for g in range(1,7):
        for y in (1,0):
            z=(Y[:,3]==g)&(Y[:,2]==p)&(Y[:,4]==y); J[f'번진순간|{g}|{y}|{p}']=[ci(Y[z,1],Y[z,5]),ci(Y[z,1],Y[z,6])]; print(p,g,'10분 시작' if y else '그 밖  ',*J[f'번진순간|{g}|{y}|{p}'])
print('④ 힘의 소멸: 시작 1H소 이하에서 2시간 안에 10분 중파동 반대 패턴이 나옴/안 나옴 → 24시간 안 1H 대파동까지 번진 비율(2시간 시점에 아직 안 번지고 바닥도 안 깨진 것만)')
for p in (0,1):
    for y in (1,0):
        z=(E[:,5]<=1)&(E[:,3]==p)&((E[:,13]==0)|(E[:,13]>13))&((E[:,7]==0)|(E[:,7]>12))&(((E[:,8]>0)&(E[:,8]<=12))==y); v=((E[:,13]>0)&(E[:,13]<=145))[z]; J[f'소멸|{y}|{p}']=[int(z.sum()),round(v.mean(),3)]; print(p,'반대 패턴 있음' if y else '없음',J[f'소멸|{y}|{p}'])
print('⑤ 어디까지 번지고 끝나나(신호 때 0단계, 48시간)',{p:np.round(np.bincount(E[(E[:,5]==0)&(E[:,3]==p),6].astype(int),minlength=7)/((E[:,5]==0)&(E[:,3]==p)).sum(),3).tolist() for p in (0,1)})
json.dump(J,open(sys.argv[1],'w'),ensure_ascii=False)
