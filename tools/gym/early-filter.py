"""선진입 거르기 시험(사용자 요청 2027-01-03 '같은 실수 반복 금지'): 신호 때 1H 대파동과 4H 중파동이 둘 다 매매 반대쪽이면 '준비'로만 두고, 1H 대파동이 %D 를 넘어 마감할 때 들어감.
입력은 predict-bt.py 의 행에 (1H 대파동 같은 쪽, 4H 중파동 같은 쪽, 기다렸다 들어간 R)을 붙인 것. python3 early-filter.py <out.json> <btc.npy> <eth.npy> <sol.npy>
손절 두 바닥 중 낮은 가격, 익절 2R, 비용·펀딩 포함. 기다림 = 48시간 안, 그 전에 손절가에 닿으면 안 들어감(0R)."""
import sys,json,numpy as np
A=[np.load(p) for p in sys.argv[2:]]
for i,a in enumerate(A): a[:,0]=i
M=np.vstack(A);rng=np.random.default_rng(1);O=[]
def ci(t,x):
    g=np.isfinite(x);t,x=t[g],x[g]
    if len(x)<25: return [len(x)]
    _,q=np.unique((t//(30*864e5)).astype(int),return_inverse=True);s=np.bincount(q,x);n=np.bincount(q);r=rng.integers(0,len(s),(1500,len(s)));return [len(x),round(x.mean(),3),*np.round(np.quantile(s[r].sum(1)/n[r].sum(1),[.05,.95]),3).tolist()]
for g,gn in ((0,'중파동 먼저'),(2,'짝 차트 먼저')):
  for hn,h in (('과열권',M[:,13]==1),('전체',M[:,13]>=0)):
    for tn,tf in (('1H',M[:,2]==0),('1~6H',M[:,2]<=3)):
      for w in ('셋','BTC'):
        for p,pn in ((0,'2018-07~2023-11'),(1,'2023-11~')):
          y=M[(M[:,5]==g)&h&tf&(M[:,3]==p)&((M[:,0]==0)|(w=='셋'))&np.isfinite(M[:,8])];b=(y[:,16]==0)&(y[:,17]==0);c=y[b];lt=c[:,18];go=np.isfinite(lt)
          o=dict(trig=gn,pool=hn,tf=tn,who=w,period=pn,all=ci(y[:,4],y[:,8]),keep=ci(y[~b][:,4],y[~b][:,8]),cut=ci(c[:,4],c[:,8]),wait=ci(c[go][:,4],lt[go]),sumAll=round(y[:,8].sum(),1),sumCutOnly=round(y[~b][:,8].sum(),1),sumWait=round(y[~b][:,8].sum()+lt[go].sum(),1),missed=round(c[~go][:,8].clip(0).sum(),1),cutWin=round(float(c[c[:,8]>0][:,8].sum()),1),cutLoss=round(float(c[c[:,8]<0][:,8].sum()),1)); O.append(o)
          print(gn,hn,tn,w,p,'전체',o['all'],'남김',o['keep'],'거름',o['cut'],'기다림',o['wait'],'| 합',o['sumAll'],'거르기만',o['sumCutOnly'],'기다림까지',o['sumWait'],'거른 이익/손실',o['cutWin'],o['cutLoss'])
# 기울기까지: 거르기 기준 비교(과열권 1~6H)
for nm,f in (('1H대&4H중 반대',lambda y:(y[:,16]==0)&(y[:,17]==0)),('4H중 반대',lambda y:y[:,17]==0),('기울기 반대',lambda y:y[:,12]==-1),('기울기 반대&4H중 반대',lambda y:(y[:,12]==-1)&(y[:,17]==0))):
  for g in (0,2):
    for p in (0,1):
      y=M[(M[:,5]==g)&(M[:,13]==1)&(M[:,2]<=3)&(M[:,3]==p)&np.isfinite(M[:,8])];b=f(y);r=dict(rule=nm,trig=g,period=p,keep=ci(y[~b][:,4],y[~b][:,8]),cut=ci(y[b][:,4],y[b][:,8]));O.append(r);print('--',nm,g,p,'남김',r['keep'],'거름',r['cut'])
json.dump({'rows':O},open(sys.argv[1],'w'),ensure_ascii=False)
# 마지막 비교: 두 기준을 함께 쓸 때(과열권 1~6H, 둘 중 하나라도 걸리면 '준비')
for w in ('셋','BTC'):
  for g in (0,2):
    for p in (0,1):
      y=M[(M[:,5]==g)&(M[:,13]==1)&(M[:,2]<=3)&(M[:,3]==p)&((M[:,0]==0)|(w=='셋'))&np.isfinite(M[:,8])];b=((y[:,16]==0)&(y[:,17]==0))|(y[:,12]==-1);r=dict(rule='둘 중 하나',who=w,trig=g,period=p,keep=ci(y[~b][:,4],y[~b][:,8]),cut=ci(y[b][:,4],y[b][:,8]));O.append(r);print('==',w,g,p,'남김',r['keep'],'거름',r['cut'])
      for L in (1,-1): z=y[y[:,1]==L];bz=b[y[:,1]==L];print('     ','롱' if L>0 else '숏','남김',round(z[~bz][:,8].mean(),3),'거름',round(z[bz][:,8].mean(),3))
json.dump({'rows':O},open(sys.argv[1],'w'),ensure_ascii=False)
