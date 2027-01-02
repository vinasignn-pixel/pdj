"""급락(급등) 뒤 되돌림 진입 시험. 사용자가 2027-01-02에 좋았다고 한 숏(49,300, 손절 49,800)과 같은 모양을 과거 전체에서 센다.
정의는 결과를 보기 전에 정함. 롱은 거울.
 ① 급락봉: 그 차트 마감봉 몸통 -1.5ATR(앞 봉까지) 이상, 거래량 직전 20봉 중앙값 2배 이상(conf.js 장대봉과 같은 기준)
 ② 진입: 급락봉 저점을 다시 깨기 전에, 12봉 안에 급락봉 고점~저점의 0.618까지 되돌리면 지정가로 바로 진입(10분 신호를 기다리지 않음)
 ③ 손절: 급락봉 고점 + 1ATR(급락봉 포함). 익절 1.5R·2R·3R·4R, 1R 절반 뒤 본절 2R. 최대 48봉. 같은 5분봉에 겹치면 손절
 ④ 큰 힘: 마감된 12H·8H 대파동 %K가 둘 다 %D 아래(같은 쪽) / 둘 다 위(반대) / 엇갈림
비교: 같은 큰 힘·같은 손절 폭으로 아무 때나 들어간 것(ctl). 비용 왕복 0.11% + 롱 펀딩 8시간 0.01%.
통과 기준(미리 정함): 1H·같은 쪽·2R이 BTC 두 기간·ETH·SOL 모두 R>0 이고 합계 90% 하한>0.
python3 pullback-bt.py <자산> <5m.bin> <out.pkl>  ·  python3 pullback-bt.py sum <out.json> <pkl...>"""
import importlib.util,sys,os,json,numpy as np,pandas as pd
sp=importlib.util.spec_from_file_location('f',os.path.join(os.path.dirname(os.path.abspath(__file__)),'flow-bt.py')); f=importlib.util.module_from_spec(sp); sp.loader.exec_module(f); sh,sma,M5=f.sh,f.sma,f.M5
K={'30분':6,'1H':12,'2H':24,'4H':48,'6H':72,'8H':96,'12H':144}; TG=(1.5,2,3,4); CAP=48; RT=float(os.environ.get('RT','.618')); BUF=float(os.environ.get('BUF','1')); BODY=float(os.environ.get('BODY','1.5')) # 민감도 확인용
def fr(b,k):
    g=(b[:,0]//(k*M5)).astype('i8'); u,s=np.unique(g,return_index=True); e=np.r_[s[1:],len(b)]
    return [x[:-1] for x in (u*k*M5+k*M5,b[s,1],np.maximum.reduceat(b[:,2],s),np.minimum.reduceat(b[:,3],s),b[e-1,4],np.add.reduceat(b[:,5],s))]
def play(h,l,c,i,e,sl,cap,long): # 롱 기준으로 뒤집힌 5분봉. i 봉 안에서 e 에 체결
    r=e-sl; fee=.0011*abs(e)/r; H=h[i:i+cap+1]; L=l[i:i+cap+1]; out={}
    st=np.flatnonzero(L<=sl); st=st[0] if len(st) else 10**9; fin=(c[min(i+cap,len(c)-1)]-e)/r
    fund=lambda j:(.0001*min(j,cap)/96*abs(e)/r) if long else 0
    hit=lambda y:(lambda q:q[0]+1 if len(q) else 10**9)(np.flatnonzero(H[1:]>=y))
    for g in TG: j=hit(e+g*r); out[f'R{g}']=(-1 if st<=j and st<10**9 else g if j<10**9 else fin)-fee-fund(min(st,j))
    j=hit(e+r)
    if st<=j: out['half']=(-1 if st<10**9 else fin)-fee-fund(st)
    else:
        be=np.flatnonzero(L[j+1:]<=e); be=be[0]+j+1 if len(be) else 10**9; t=hit(e+2*r); t=10**9 if t<j else t
        out['half']=.5+.5*(2 if t<be else 0 if be<10**9 else fin)-fee-fund(min(t,be))
    out['mfe']=(H[1:min(st,cap)+1].max()-e)/r if min(st,cap)>0 and len(H)>1 else 0
    return out
def run(a,p):
    b=np.fromfile(p).reshape(-1,6); B={t:fr(b,k) for t,k in K.items()}; rng=np.random.default_rng(3); rows=[]; t5=b[:,0]
    for s in (1,-1):
        fl=lambda x:(x[1],x[2],x[3],x[4]) if s>0 else (-x[1],-x[3],-x[2],-x[4])
        o5,h5,l5,c5=fl(b.T); S={}
        for t in ('1H','4H','8H','12H'): o,h,l,c=fl(B[t]); k,d=f.stoch(h,l,c,*f.W['대']); S[t]=(B[t][0],np.where(np.isfinite(d),np.sign(k-d),0))
        at=lambda t,T:S[t][1][np.maximum(np.searchsorted(S[t][0],T,side='right')-1,0)]
        o,h,l,c=fl(B['6H']); m6,m12=sma(c,60),sma(c,120); up=(m6>sh(m6,3))&(m12>sh(m12,3)); slope=lambda T:up[max(np.searchsorted(B['6H'][0],T,side='right')-1,0)]
        BG=[] # 4H~12H 장대봉: 마감 시각, 살아 있는 끝, 방향(가장 최근 하나만 봄)
        for t in ('4H','6H','8H','12H'):
            o,h,l,c=fl(B[t]); v=B[t][5]; pc=sh(c); a_=sh(sma(np.fmax(h-l,np.fmax(abs(h-pc),abs(l-pc))),14)); z=np.flatnonzero((abs(c-o)>=1.5*a_)&(v>=2*sh(pd.Series(v).rolling(20).median().values))); BG+=[(B[t][0][q],B[t][0][q]+8*K[t]*M5,np.sign(c[q]-o[q])) for q in z]
        BG=np.array(sorted(BG)); bigc=lambda T:(lambda y:bool(len(y) and y[-1,2]>0))(BG[(BG[:,0]<=T)&(BG[:,1]>T)])
        for t in ('30분','1H','2H','4H'):
            T,o,h,l,c=B[t][0],*fl(B[t]); v=B[t][5]; pc=sh(c); atr=sma(np.fmax(h-l,np.fmax(abs(h-pc),abs(l-pc))),14); md=sh(pd.Series(v).rolling(20).median().values)
            for i in np.flatnonzero((c-o>=BODY*sh(atr))&(v>=2*md)&(T>=f.EDGE[0])):
                i0=np.searchsorted(t5,T[i]); w=slice(i0,i0+12*K[t]); e=h[i]-RT*(h[i]-l[i]); sl=l[i]-BUF*atr[i]
                if c[i]<=e or i0+13*K[t]+CAP*K[t]>=len(t5): continue
                q=np.flatnonzero(l5[w]<=e); x=np.flatnonzero(h5[w]>h[i]); 
                if not len(q) or (len(x) and x[0]<=q[0]): rows.append(dict(a=a,s=s,tf=t,t=T[i],ev=0)); continue
                j=i0+q[0]; e=min(e,o5[j]); 
                if e<=sl: continue
                F=at('12H',t5[j])+at('8H',t5[j]); base=dict(a=a,s=s,tf=t,t=t5[j],rp=(e-sl)/abs(e),f=int(np.sign(F)) if abs(F)==2 else 0,f12=at('12H',t5[j]),h1=at('1H',t5[j]),sl6=bool(slope(t5[j])),n=int(slope(t5[j]))+int(bigc(t5[j])))
                rows.append(dict(base,ev=1,e=abs(e),**play(h5,l5,c5,j,e,sl,CAP*K[t],s>0)))
                for _ in range(200): # 같은 기간(±60일)에서 큰 힘이 같은 아무 때
                    z=j+int(rng.integers(-17280,17280))
                    if 0<z<len(t5)-CAP*K[t]-2 and t5[z]>=f.EDGE[0]:
                        G=at('12H',t5[z])+at('8H',t5[z])
                        if (int(np.sign(G)) if abs(G)==2 else 0)==base['f']: e2=c5[z]; rows.append(dict(base,ev=2,e=abs(e2),**play(h5,l5,c5,z,e2,e2-base['rp']*abs(e2),CAP*K[t],s>0))); break
    return pd.DataFrame(rows)
if __name__=='__main__':
    if sys.argv[1]!='sum': run(sys.argv[1],sys.argv[2]).to_pickle(sys.argv[3]); sys.exit()
    D=pd.concat([pd.read_pickle(x) for x in sys.argv[3:]]); D['mo']=(D.t//(30*864e5)).astype(int); D['p']=D.t>=f.EDGE[1]; rng=np.random.default_rng(5); J={'note':'[건수, 평균R, 이긴 비율, 90% 구간(월 단위 재추출)]'}
    def st(x,c):
        if len(x)<5: return [len(x)]
        g=x.groupby('mo')[c].agg(['sum','count']).values; z=g[rng.integers(0,len(g),(2000,len(g)))].sum(1); z=z[z[:,1]>0]; return [len(x),round(x[c].mean(),3),round((x[c]>0).mean(),3),*np.percentile(z[:,0]/z[:,1],[5,95]).round(3).tolist()]
    def show(k,x,c='R2'): J[k]=st(x,c); print(f'{k:42}',J[k])
    E=D[D.ev==1]; C=D[D.ev==2]; G={'BTC~23':lambda x:(x.a=='BTC')&~x.p,'BTC23~':lambda x:(x.a=='BTC')&x.p,'ETH':lambda x:x.a=='ETH','SOL':lambda x:x.a=='SOL','합계':lambda x:x.a!=''}
    for t in ('30분','1H','2H','4H'):
        for fn,fv in (('같은쪽',1),('엇갈림',0),('반대',-1)):
            for g,m in G.items():
                if fv!=1 and g!='합계': continue
                x=E[(E.tf==t)&(E.f==fv)]; y=C[(C.tf==t)&(C.f==fv)]; show(f'{t} {fn} {g}',x[m(x)]); show(f'{t} {fn} {g} 아무때나',y[m(y)])
    for t in ('30분','1H','2H','4H'):
        x=E[(E.tf==t)&(E.f==1)]
        for c in ('R1.5','R3','R4','half'): show(f'{t} 같은쪽 합계 {c}',x,c); show(f'{t} 같은쪽 BTC {c}',x[x.a=='BTC'],c)
        for n,m in (('숏',x.s<0),('롱',x.s>0),('BTC 숏',(x.s<0)&(x.a=='BTC')),('BTC 롱',(x.s>0)&(x.a=='BTC')),('1H대파동 같은쪽',x.h1>0),('1H대파동 반대',x.h1<0),('6H기울기 맞음',x.sl6),('6H기울기 안맞음',~x.sl6.astype(bool)),*[(f'조건 {q}/2',x.n==q) for q in (0,1,2)],*[(f'BTC 조건 {q}/2',(x.n==q)&(x.a=='BTC')) for q in (0,1,2)]): show(f'{t} 같은쪽 {n}',x[m])
    J['count']={t:int(((E.tf==t)&(E.f==1)&(E.a=='BTC')).sum()) for t in ('30분','1H','2H','4H')}; print(J['count'])
    json.dump(J,open(sys.argv[2],'w'),ensure_ascii=False,indent=0)
