exec(open(__file__.rsplit('/',1)[0]+'/learn-ml.py').read())
S={}
print('== 방향: 16개 TF 전체로 학습(해마다 그 전 자료만), 적중')
for h in [6,24,72]:
    r=X[:,I[f'y_r{h}']].astype('f8'); y=np.where(np.isfinite(r),(r>0)*1.,np.nan); p=wf(y); S[f'dir{h}']=p
    for k,m in per.items():
        q=m&np.isfinite(p)&np.isfinite(y); hit=((p>.5)==(y>.5))*1.; c=np.abs(p-.5); t=np.quantile(c[q],.8); print(h,k,q.sum(),'적중',ci(hit,q),'늘상승',round(y[q].mean(),3),'확신상위20%',ci(hit,q&(c>=t)),'그때 24h수익(방향곱)',ci(np.where(p>.5,r,-r),q&(c>=t)) )
print('== 힘 방향(6봉 뒤 대파동 K>D) vs 지금 그대로')
for t in ['60','120','180','240','360','480','720','D','2D']:
    v=X[:,I['y_kd_'+t]].astype('f8'); y=np.where(np.isfinite(v),(v>0)*1.,np.nan); p=wf(y,n_estimators=150); S['kd'+t]=p; now=X[:,I[t+'_big_kd']]>0
    print(t,' | '.join(f"{k} 학습{((p>.5)==(y>.5))[q].mean():.3f} 그대로{(now==(y>.5))[q].mean():.3f}" for k,m in per.items() for q in [m&np.isfinite(p)&np.isfinite(y)]))
np.savez('/tmp/g/S.npz',**S)
