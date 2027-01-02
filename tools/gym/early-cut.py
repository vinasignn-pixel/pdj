"""확정 전 선진입 성적을 기울기별로 나눔: python3 predict-bt.py 가 남긴 /tmp/fl/pred.npy 를 읽어 python3 early-cut.py <out.json>
첫 바닥 과열권(20/80)만. 손절 = 두 바닥 중 낮은 가격, 익절 2R, 비용·펀딩 포함. BTC·ETH·SOL 1H·2H·4H·6H. slope = 그 차트 60·120이평 기울기. 과열권·기울기 나누기는 결과를 본 뒤 한 것이라 후보."""
import sys,json,numpy as np
M=np.load('/tmp/fl/pred.npy');rng=np.random.default_rng(1);O=[]
def ci(t,x):
    g=np.isfinite(x);t,x=t[g],x[g];_,q=np.unique((t//(30*864e5)).astype(int),return_inverse=True);s=np.bincount(q,x);n=np.bincount(q);r=rng.integers(0,len(s),(1500,len(s)));return [round(x.mean(),3),*np.round(np.quantile(s[r].sum(1)/n[r].sum(1),[.05,.95]),3).tolist()]
for g,gn in ((0,'같은 차트 중파동'),(2,'짝 차트 대파동')):
    for v,vn in ((1,'같음'),(0,'엇갈림'),(-1,'반대')):
        for who in ('셋','BTC'):
            for p,pn in ((0,'2018-07~2023-11'),(1,'2023-11~')):
                y=M[(M[:,5]==g)&(M[:,13]==1)&(M[:,12]==v)&(M[:,2]<=3)&(M[:,3]==p)&((M[:,0]==0)|(who=='셋'))]
                O.append(dict(trig=gn,slope=vn,who=who,period=pn,n=len(y),done=round(y[:,6].mean(),3),win=round(float((y[:,8]>0).mean()),3),early=ci(y[:,4],y[:,8]),confirm=ci(y[:,4],y[:,10])))
json.dump({'rows':O},open(sys.argv[1],'w'),ensure_ascii=False,indent=0)
