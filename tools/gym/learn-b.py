exec(open(__file__.rsplit('/',1)[0]+'/learn-ml.py').read())
S={}
def depth(h,side):
    return X[:,I[f'y_{side}{h}']].astype('f8')
lv=json.load(open('/tmp/g/live.json'))
print('== 눌림 깊이·반등 높이: 예상 대비 실제')
px={p:X[:,I[f'{p}']] for p in ['60_ma20','60_ma60','240_ma20','240_ma60']}
def near(side): # 지금 방식: 가장 가까운 아래(위) 이평 자리
    M=np.stack([px[k] for k in px],1); v=np.where(side=='lo',M,-M); v=np.where(v>0.15,v,np.nan); return np.nanmin(np.where(np.isnan(v),1e9,v),1)
for h in [12,24,72]:
  for side in ['lo','hi']:
    y=depth(h,side); b=near(side); b=np.where(b>100,np.nan,b); rg=X[:,I['rg240med']]
    p5=wf(y,'q',.5); p8=wf(y,'q',.8); S[f'{side}{h}_50']=p5; S[f'{side}{h}_80']=p8
    # 단순: 지난 10일 폭 중앙값 * 상수(첫 2년에서 맞춤)
    tr=(Y<2020)&np.isfinite(y)&np.isfinite(rg); c=np.median(y[tr]/rg[tr]); c8=np.quantile(y[tr]/rg[tr],.8)
    S[f'{side}{h}_s50']=c*rg; S[f'{side}{h}_s80']=c8*rg
    for k,m in per.items():
        q=m&np.isfinite(y)&np.isfinite(p5); qb=q&np.isfinite(b)
        pin=lambda y,p,a:np.mean(np.maximum(a*(y-p),(a-1)*(y-p)))
        print(h,side,k,'실제중앙',round(np.median(y[q]),2),'| 이평자리',round(np.median(b[qb]),2),'더감',round((y>b)[qb].mean(),2),'오차',round(np.abs(y-b)[qb].mean(),2),'| 10일폭x%.2f'%c,'더감',round((y>c*rg)[q].mean(),2),'오차',round(np.abs(y-c*rg)[q].mean(),2),'| 학습 더감',round((y>p5)[q].mean(),2),'오차',round(np.abs(y-p5)[q].mean(),2),'80%선 더감 단순/학습',round((y>c8*rg)[q].mean(),2),round((y>p8)[q].mean(),2))
y=X[:,I['y_lofirst24']].astype('f8'); p=wf(y); S['lofirst']=p
for k,m in per.items():
    q=m&np.isfinite(y)&np.isfinite(p); print('저점 먼저?',k,ci(((p>.5)==(y>.5))*1.,q),'늘',round(max(y[q].mean(),1-y[q].mean()),3))
np.savez('/tmp/g/S2.npz',**S)
