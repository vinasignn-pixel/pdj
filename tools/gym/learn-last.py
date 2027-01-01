exec(open(__file__.rsplit('/',1)[0]+'/learn-ml.py').read())
S=np.load('S.npz')
print('힘을 맞히면 가격도 맞나')
for t,h in [('60',6),('120',12),('240',24),('720',72)]:
    p=S['kd'+t]; r=X[:,I[f'y_r{h}']]; yk=X[:,I['y_kd_'+t]]; now=X[:,I[t+'_big_kd']]>0
    for k,m in per.items():
        if k=='live': continue
        q=m&np.isfinite(p)&np.isfinite(r)&np.isfinite(yk); c=q&(abs(p-.5)>.3)
        print(t,k,'확신구간 힘적중',round(((p>.5)==(yk>0))[c].mean(),3),'그때 가격적중',round(((p>.5)==(r>0))[c].mean(),3),'| 실제 힘을 미리 안다면 가격',round(((yk>0)==(r>0))[q].mean(),3), '| 꺾임예측(지금과 반대) 힘',round(((p>.5)==(yk>0))[q&((p>.5)!=now)].mean(),3),'가격',round(((p>.5)==(r>0))[q&((p>.5)!=now)].mean(),3))
# 실전 50건
lv=json.load(open('live.json')); print(lv[0])
