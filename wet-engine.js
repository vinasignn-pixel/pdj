/* 파동에너지 판단 엔진 v2 — 사이트와 백테스트가 같은 코드를 쓴다.
   입력: 시간봉별 '마감된' 캔들 배열 {t,o,h,l,c,v}. 출력: 기준차트·에너지·작전(진입/손절/익절)·근거·점수. */
(function(G){
'use strict';
const MS={'5':3e5,'10':6e5,'15':9e5,'30':18e5,'60':36e5,'120':72e5,'180':108e5,'240':144e5,'360':216e5,'480':288e5,'720':432e5,'D':864e5,'2D':1728e5,'3D':2592e5,'W':6048e5,'M':2592e6};
const NAME={'5':'5분','10':'10분','15':'15분','30':'30분','60':'1H','120':'2H','180':'3H','240':'4H','360':'6H','480':'8H','720':'12H','D':'1D','2D':'2D','3D':'3D','W':'1W','M':'1M'};
const UP={'5':'30','10':'60','15':'60','30':'120','60':'240','120':'720','240':'D','720':'D','D':'W'};   // 한 차트 위(약 4배)
const HALF={'5':'10','10':'30','15':'30','30':'60','60':'120','120':'240','240':'720','720':'D'};       // 반 차트 위(2~3배)
const DOWN={'10':'5','15':'5','30':'10','60':'15','120':'30','240':'60','720':'120','D':'240'};        // 한 차트 아래
const KEYS=['30','60','120','240'];
const WAVES={small:[5,3,3],mid:[10,5,5],big:[20,10,10]};
const WAVES_X={w40:[40,20,20],w80:[80,40,40]};/* 사용자 지표와 같은 5단 스토캐스틱(5-3-3·10-5-5·20-10-10·40-20-20·80-40-40) */
const TREND_BARS={small:5,mid:10,big:20};
const REF={small:'low',mid:5,big:10};

function sma(a,p){const o=new Array(a.length).fill(NaN);let s=0,n=0,st=-1;for(let i=0;i<a.length;i++){const x=a[i];if(!isFinite(x)){s=0;n=0;continue}s+=x;n++;if(n>p){s-=a[i-p];n=p}if(n===p)o[i]=s/p}return o}
function stoch(b,N,m,d){const n=b.length,fk=new Array(n).fill(NaN);for(let i=N-1;i<n;i++){let hh=-Infinity,ll=Infinity;for(let j=i-N+1;j<=i;j++){if(b[j].h>hh)hh=b[j].h;if(b[j].l<ll)ll=b[j].l}fk[i]=hh>ll?(b[i].c-ll)/(hh-ll)*100:50}const k=sma(fk,m),dd=sma(k,d);return{k,d:dd}}
function atrS(b,n=14){const tr=b.map((x,i)=>i?Math.max(x.h-x.l,Math.abs(x.h-b[i-1].c),Math.abs(x.l-b[i-1].c)):x.h-x.l);return sma(tr,n)}

/* 스토캐스틱 구간: K<D 구간 = 바닥, K>D 구간 = 봉우리 (교차가 경계라 미래를 보지 않는다) */
function segments(st,b,ref,rv){const out=[];out.meta={st,b,ref,rv};let cur=null;for(let i=0;i<st.k.length;i++){const k=st.k[i],d=st.d[i];if(!isFinite(k)||!isFinite(d))continue;const dn=k<d;
  if(!cur||cur.dn!==dn){cur={dn,s:i,e:i,ext:k,iExt:i,px:dn?b[i].l:b[i].h,iPx:i,rf:ref?ref[i]:NaN,vol:rv[i]||0};out.push(cur)}
  else{cur.e=i;if(dn?k<cur.ext:k>cur.ext){cur.ext=k;cur.iExt=i}if(dn?b[i].l<cur.px:b[i].h>cur.px){cur.px=dn?b[i].l:b[i].h;cur.iPx=i}
   if(ref&&isFinite(ref[i])&&(!isFinite(cur.rf)||(dn?ref[i]<cur.rf:ref[i]>cur.rf)))cur.rf=ref[i];if((rv[i]||0)>cur.vol)cur.vol=rv[i]||0}}
 return out}
/* 시점 i 기준 구간 목록(마지막 구간은 진행 중), 짧은 잡음 교차는 합친다 */
function segsAt(all,i,minW){let lo=0,hi=all.length-1,idx=-1;while(lo<=hi){const md=(lo+hi)>>1;if(all[md].s<=i){idx=md;lo=md+1}else hi=md-1}
 const L=[];for(let q=Math.max(0,idx-18);q<=idx;q++){const s=all[q];L.push(s.e>i?trunc(s,i,all.meta):Object.assign({},s))}
 // 합치기: 너비가 minW 미만이고 진폭이 작은 반대 구간을 앞뒤와 합친다(진행 중인 마지막 구간은 그대로)
 for(let j=L.length-2;j>=1;j--){const x=L[j];if(x.e-x.s+1<minW&&L[j-1].dn===L[j+1].dn&&j+1<L.length){const a=L[j-1],c=L[j+1];const m=Object.assign({},a);m.e=c.e;const dn=a.dn;
   if(dn?c.ext<a.ext:c.ext>a.ext){m.ext=c.ext;m.iExt=c.iExt}if(dn?c.px<a.px:c.px>a.px){m.px=c.px;m.iPx=c.iPx}if(isFinite(c.rf)&&(!isFinite(a.rf)||(dn?c.rf<a.rf:c.rf>a.rf)))m.rf=c.rf;m.vol=Math.max(a.vol,c.vol,x.vol);L.splice(j-1,3,m);j--}}
 const last=L[L.length-1];if(last)last.open=last.e>=i;return L}
function trunc(s,i,M){const o=Object.assign({},s,{e:i});const dn=s.dn,{st,b,ref,rv}=M;o.ext=st.k[s.s];o.iExt=s.s;o.px=dn?b[s.s].l:b[s.s].h;o.iPx=s.s;o.rf=ref?ref[s.s]:NaN;o.vol=rv[s.s]||0;
 for(let j=s.s+1;j<=i;j++){const k=st.k[j];if(dn?k<o.ext:k>o.ext){o.ext=k;o.iExt=j}if(dn?b[j].l<o.px:b[j].h>o.px){o.px=dn?b[j].l:b[j].h;o.iPx=j}if(ref&&isFinite(ref[j])&&(!isFinite(o.rf)||(dn?ref[j]<o.rf:ref[j]>o.rf)))o.rf=ref[j];if((rv[j]||0)>o.vol)o.vol=rv[j]||0}return o}

function analyzeTF(b,tf){const n=b.length;if(n<80)return null;const c=b.map(x=>x.c),v=b.map(x=>x.v);
 const ma={};[5,10,20,40,60,80,120,240,480].forEach(p=>ma[p]=sma(c,p));const vma=sma(v,20),rv=v.map((x,i)=>isFinite(vma[i])&&vma[i]>0?x/vma[i]:1);
 const atr=atrS(b,14);const st={},seg={};
 for(const w in WAVES){const[N,m,d]=WAVES[w];st[w]=stoch(b,N,m,d);const ref=REF[w]==='low'?null:ma[REF[w]];seg[w]=segments(st[w],b,ref,rv)}
 /* 사용자 TradingView 스토캐스틱의 더 큰 두 단(40-20-20, 80-40-40): 연계 판단의 배경 흐름으로만 사용 */
 for(const w in WAVES_X){const[N,m,d]=WAVES_X[w];st[w]=stoch(b,N,m,d)}
 return{tf,b,n,c,ma,atr,st,seg,rv}}

/* 이평 바닥/천장(기울기 전환점) */
function maTurns(s,i,look){const T=[];for(let j=Math.max(2,i-look);j<=i;j++){const a=s[j-2],b=s[j-1],c=s[j];if(!isFinite(a)||!isFinite(c))continue;if(b<a&&c>=b)T.push({j:j-1,v:b,dn:true});if(b>a&&c<=b)T.push({j:j-1,v:b,dn:false})}return T}

function arrangement(A,i){const c=A.c[i],m=p=>A.ma[p][i];const v=[c,m(5),m(10),m(20),m(60),m(120),m(240)];
 if(v.some(x=>!isFinite(x)))return{lvl:0,txt:'데이터 부족'};
 let up=0;for(let j=1;j<v.length-1;j++){if(v[j]>v[j+1])up++;else break}
 let dn=0;for(let j=1;j<v.length-1;j++){if(v[j]<v[j+1])dn++;else break}
 // up/dn = 5-10,10-20,20-60,60-120,120-240 중 단기부터 연속 정/역배열 개수(0~5)
 const slope=p=>{const a=A.ma[p][i],b=A.ma[p][i-3];return a>b?1:a<b?-1:0};
 const rising=[5,20,60,120,240].filter(p=>slope(p)>0).length;
 let txt;if(up===5)txt='240까지 완전 정배열';else if(dn===5)txt='240까지 완전 역배열';else if(up>=4)txt='120까지 정배열';else if(dn>=4)txt='120까지 역배열';else if(up>=3)txt='60까지 정배열';else if(dn>=3)txt='60까지 역배열';else txt='혼조';
 return{up,dn,rising,slope,txt,c,m5:m(5),m10:m(10),m20:m(20),m60:m(60),m120:m(120),m240:m(240)}}

/* 파동 상태: 바닥(롱)·천장(숏) 시퀀스 */
function waveState(A,w,i,dirLong){const st=A.st[w];const minW=w==='big'?3:w==='mid'?2:1;const L=segsAt(A.seg[w],i,minW);
 const k=st.k[i],d=st.d[i],k1=st.k[i-1];const ob=80,os=20;
 const want=dirLong; // true: 바닥 시퀀스(K<D 구간), false: 천장 시퀀스
 const tr=L.filter(s=>s.dn===want);const pk=L.filter(s=>s.dn!==want);
 // 바탕(base): 사이 봉우리가 과매수(바닥일 때)/과매도(천장일 때)를 넘지 않는 연속 바닥들
 const base=[];for(let j=L.length-1;j>=0&&base.length<4;j--){const s=L[j];if(s.dn===want){base.unshift(s)}else{const lim=want?(s.ext>=ob):(s.ext<=os);if(lim&&base.length)break;if(lim&&!base.length)break}}
 const n=base.length;const last=base[n-1],prev=base[n-2],p2=base[n-3];
 const val=s=>want?s.ext:100-s.ext; // 바닥 높이(롱 기준으로 통일: 클수록 '저점 상승')
 const pxBetter=(a,b)=>want?a.px>b.px:a.px<b.px; // 가격 저점이 높아짐(롱)/고점이 낮아짐(숏)
 const refWorse=(a,b)=>isFinite(a.rf)&&isFinite(b.rf)&&(want?a.rf<b.rf:a.rf>b.rf); // 이평 저점이 낮아짐(롱 다이버 조건)
 const res={w,n,k,d,turning:want?(k>k1):(k<k1),inExt:want?k<=os:k>=ob,cross:want?(k>d):(k<d),open:last?!!last.open:false,base,clean:false,triple:false,div:false,grade:0,amb:false,width:last?last.e-last.s+1:0,age:last&&!last.open?i-last.e:0,txt:''};
 if(!last)return res;
 const lv=val(last);const isOS=s=>val(s)<=20;
 if(n>=2){const hl=val(last)>val(prev)+2;const wOK=(prev.e-prev.s+1)>=0.5*(last.e-last.s+1);const lastW=last.e-last.s+1;
  res.div=hl&&(refWorse(last,prev)||!pxBetter(last,prev));
  res.clean=hl&&!isOS(last)&&wOK&&lastW>=(w==='big'?4:w==='mid'?3:2);
  // 책의 강도 6단계(1이 가장 강함): 두 번째 바닥 위치·첫 바닥 위치·너비
  const b2=val(last),b1=val(prev);res.grade=b2>=70?1:(b1>=40&&b2>=50)?2:(b1<=20&&b2>=50)?3:(b2>20&&hl)?4:(isOS(prev)&&isOS(last)&&wOK)?5:6;
  res.amb=!res.clean;
  if(n>=3){const t3=val(last)>val(prev),eag=!t3;res.triple=true;res.eagle=eag;res.t3up=t3}
  res.os1=isOS(prev);res.clean6=hl&&!isOS(prev)&&!isOS(last)&&(prev.e-prev.s+1)>=0.8*lastW&&lastW>=(w==='big'?4:w==='mid'?3:2)}
 res.lowPx=Math.min(...base.map(s=>want?s.px:-s.px))*(want?1:-1);if(!want)res.lowPx=Math.max(...base.map(s=>s.px));else res.lowPx=Math.min(...base.map(s=>s.px));
 res.lastPx=last.px;res.vol1=base[0].vol;res.firstVolSpike=base[0].vol>=1.5;
 res.txt=(n>=3?(want?'쓰리바닥':'쓰리봉')+(res.eagle?(want?'(3번째 저점 낮음)':'(3번째 고점 높음)'):''):n===2?(res.clean?'깔끔한 ':'애매한 ')+(want?'쌍바닥':'쌍봉'):(want?'바닥 1개':'봉우리 1개'))+(res.div?'·다이버전스':'')+(res.open?'(형성 중)':'');
 return res}

/* 매물대: 최근 N봉 거래량 분포 상위 구간 */
function volNodes(A,i,N=200){const s=Math.max(0,i-N+1),b=A.b;let lo=Infinity,hi=-Infinity;for(let j=s;j<=i;j++){if(b[j].l<lo)lo=b[j].l;if(b[j].h>hi)hi=b[j].h}
 const at=A.atr[i]||((hi-lo)/50);const bw=Math.max(at*0.5,(hi-lo)/80);const nb=Math.max(1,Math.ceil((hi-lo)/bw));const h=new Array(nb).fill(0);
 for(let j=s;j<=i;j++){const x=b[j];const a=Math.floor((x.l-lo)/bw),z=Math.min(nb-1,Math.floor((x.h-lo)/bw));const per=x.v/(z-a+1);for(let q=a;q<=z;q++)h[q]+=per}
 const avg=h.reduce((p,q)=>p+q,0)/nb;const nodes=[];for(let q=0;q<nb;q++)if(h[q]>=avg*1.6&&(q===0||h[q]>=h[q-1])&&(q===nb-1||h[q]>=h[q+1]))nodes.push({px:lo+(q+0.5)*bw,w:h[q]/avg});
 return nodes}

function lastSwing(A,i,long,look=60){let best=null;for(let j=Math.max(2,i-look);j<i-1;j++){const b=A.b;const isH=b[j].h>=b[j-1].h&&b[j].h>=b[j-2].h&&b[j].h>=b[j+1].h&&b[j].h>=(b[j+2]?b[j+2].h:0);const isL=b[j].l<=b[j-1].l&&b[j].l<=b[j-2].l&&b[j].l<=b[j+1].l&&b[j].l<=(b[j+2]?b[j+2].l:Infinity);
  if(long&&isH&&b[j].h>A.c[i]&&(!best||b[j].h<best))best=b[j].h;if(!long&&isL&&b[j].l<A.c[i]&&(!best||b[j].l>best))best=b[j].l}return best}

/* ───── 셋업 카탈로그(책 공식 → 백테스트로 걸러낸 것) ─────
 R1 대파동 바닥(천장) 패턴 → 하나 작은 중파동의 2파 눌림이 끝나는 교차에서 진입, 목표 60이평
 R2 중파동 바닥(천장) 패턴 → 소파동 2파 끝 진입, 목표 20이평
 C1 정배열(역배열)·캔들이 20이평 위(아래) → 중파동 교차에서 추세 지속 진입, 목표 직전 고점(저점)
 C2 같은 조건에서 소파동 교차 */
const KIND={R1:{src:'big',ent:'mid',tgt:60,wait:20,H:80,nm:'대파동 {p} → 중파동 2파 끝 진입'},R2:{src:'mid',ent:'small',tgt:20,wait:10,H:40,nm:'중파동 {p} → 소파동 2파 끝 진입'},C1:{w:'mid',H:40,nm:'{a}·20이평 {z} 중파동 {x} (추세 지속)'},C2:{w:'small',H:40,nm:'{a}·20이평 {z} 소파동 {x} (추세 지속)'},C3:{H:40},C4:{H:40}};
const SET_TFS=['5','10','15','30','60','120','240','720'];const SHORT={'5':1,'10':1,'15':1,'30':1};
const FEE=0.0008; // 왕복 수수료·슬리피지 가정(0.08%)
const MINRISK={'5':0.0025,'10':0.003,'15':0.0035,'30':0.004}; // 단기봉 최소 손절폭(수수료에 먹히지 않게)
const crossAt=(st,i,long)=>{const k=st.k[i],d=st.d[i],k1=st.k[i-1],d1=st.d[i-1];return long?(k>d&&k1<=d1):(k<d&&k1>=d1)};
function lcIdx(A,T,ms){let lo=0,hi=A.b.length-1,r=-1;while(lo<=hi){const m=(lo+hi)>>1;if(A.b[m].t+ms<=T){r=m;lo=m+1}else hi=m-1}return r}
/* 문맥: 일봉 배열(반대 방향 역배열 깊이), 12H 중파동 방향 */
function ctxOf(M,T,long){const o={};const D=M.D;if(D){const j=lcIdx(D,T,MS.D);if(j>=250){const ar=arrangement(D,j);o.dCtr=long?ar.dn:ar.up;o.dTr=long?ar.up:ar.dn;o.dBigWith=long?D.st.big.k[j]>D.st.big.d[j]:D.st.big.k[j]<D.st.big.d[j];o.dTxt=ar.txt}}
 const H=M['720'];if(H){const j=lcIdx(H,T,MS['720']);if(j>=80)o.hMid=long?H.st.mid.k[j]>H.st.mid.d[j]:H.st.mid.k[j]<H.st.mid.d[j]}return o}
function upCtx(M,tf,T,long){const U=M[UP[tf]];if(!U)return{};const j=lcIdx(U,T,MS[UP[tf]]);if(j<250)return{};const ar=arrangement(U,j);const bw=U.st.big.k[j]>U.st.big.d[j],mw=U.st.mid.k[j]>U.st.mid.d[j];
 return{bigWith:long?bw:!bw,midWith:long?mw:!mw,tr:long?ar.up:ar.dn,ctr:long?ar.dn:ar.up,above20:long?U.c[j]>ar.m20:U.c[j]<ar.m20,bigK:U.st.big.k[j],txt:ar.txt}}
function tagOf(kd,tf,f,cx,u){if(!SHORT[tf]){if(kd[0]==='R')return(cx.dCtr>=2)?'dA':'dN';return(f.sl20?'s':'x')+(f.tr>=5?'F':'p')}
 // 단기봉: 위 차트(약 4~6배) 대파동 방향 일치 여부 + (반전형) 위 차트 배열 / (지속형) 20이평 기울기
 const b=u.bigWith?'B':'b';if(kd[0]==='R')return b+(u.ctr>=2?'A':'N');return b+(f.sl20?'s':'x')}
/* 시간봉 tf의 i번째 봉 마감에서 새로 발생한 셋업들 */
/* 익절폭 ≥ 손절폭 원칙: 목표가 손절폭보다 가까우면 손절폭 1배까지 넓힌다 */
function minRR(s){if(Math.abs(s.tp-s.entry)<s.risk){s.tp=s.long?s.entry+s.risk:s.entry-s.risk;s.rr=1;s.tpLab=`${s.tpLab} 대신 손절폭 1배`}return s}
/* 목표 재조정: 목표 도달 65%를 넘기도록 셋업별로 목표가를 원래 거리의 f배로 당긴다(tools/retune.js 백테스트 결과) */
let TUNE={};
function tune(s){const t=TUNE[s.id];if(!t||!(t.f<1))return s;s.tp=s.entry+(s.tp-s.entry)*t.f;s.rr=Math.abs(s.tp-s.entry)/s.risk;s.tpLab=`${s.tpLab}까지 거리의 ${Math.round(t.f*100)}%`;s.tuned=t.f;return s}
function detectAt(M,tf,i){return detectAt0(M,tf,i).map(minRR).map(tune)}
function detectAt0(M,tf,i){const A=M[tf];if(!A||i<260)return[];const out=[];const at=A.atr[i],px=A.c[i];if(!isFinite(at))return out;const T=A.b[i].t+MS[tf];
 for(const long of[true,false]){const S=long?1:-1;const cx=ctxOf(M,T,long);const u=SHORT[tf]?upCtx(M,tf,T,long):{};const mr=(MINRISK[tf]||0)*px;
  // R1/R2
  for(const kd of['R1','R2']){const K=KIND[kd];const st=A.st[K.src],s2=A.st[K.ent];if(!crossAt(s2,i,long))continue;
   for(let i0=i-1;i0>=Math.max(260,i-K.wait);i0--){if(!crossAt(st,i0,long))continue;const ws=waveState(view(A,i0),K.src,i0,long);if(ws.n<2)break;const at0=A.atr[i0];const stopB=ws.lowPx-S*0.35*at0;
    let saw=false,first=true,ext=long?Infinity:-Infinity,broke=false;for(let j=i0+1;j<i;j++){const pull=long?s2.k[j]<s2.d[j]:s2.k[j]>s2.d[j];if(pull){saw=true;ext=long?Math.min(ext,A.b[j].l):Math.max(ext,A.b[j].h)}else if(saw){first=false;break}if(long?A.b[j].l<=stopB:A.b[j].h>=stopB){broke=true;break}}
    if(!saw||!first||broke)break;ext=long?Math.min(ext,A.b[i].l):Math.max(ext,A.b[i].h);
    const tgt=A.ma[K.tgt][i];if(long?tgt<=px+0.3*at:tgt>=px-0.3*at)break;const sl=ext-S*0.35*at;const risk=Math.abs(px-sl);if(risk<0.3*at||risk<mr)break;
    const ar0=arrangement(A,i0),ctr=long?ar0.dn:ar0.up;const T5=maTurns(A.ma[5],i0,40).filter(t=>t.dn===long);const ma5DB=T5.length>=2&&(long?T5[T5.length-1].v>T5[T5.length-2].v:T5[T5.length-1].v<T5[T5.length-2].v);
    const big=kd==='R1';let turnOK;if(ctr>=5)turnOK=ma5DB||(big&&(ws.triple||ws.div));else if(ctr>=4)turnOK=big?(ws.clean6||ws.triple):ws.triple;else if(ctr>=3)turnOK=big?true:(ws.clean6||ws.triple);else turnOK=true;
    const f={clean6:!!ws.clean6,tri:!!ws.triple,div:!!ws.div,os1:!!ws.os1,ctr,ma5DB,turnOK,vol1:!!ws.firstVolSpike,amb:!ws.clean6&&!ws.triple};
    const tag=tagOf(kd,tf,f,cx,u);out.push({u,kind:kd,tf,long,tag,id:`${kd}-${tf}-${long?'L':'S'}-${tag}`,i,T,entry:px,sl,tp:tgt,tpLab:`${K.tgt}이평`,H:K.H,at,risk,rr:Math.abs(tgt-px)/risk,pat:ws,ctx:cx,i0,f,name:K.nm.replace('{p}',ws.txt)});break}}
  // C1/C2
  const ar=arrangement(A,i);const tr=long?ar.up:ar.dn;
  // C3/C4: 정배열(역배열)인데 캔들이 20~60이평 사이 — 소파동 저점상승 쌍바닥(C3) 또는 중파동 쌍바닥(C4)이면 추세 지속 (책 5장 1-2)
  const lt=long?(ar.m20>ar.m60&&ar.m60>ar.m120):(ar.m20<ar.m60&&ar.m60<ar.m120);
  if(lt&&(long?px<=ar.m20&&px>ar.m60:px>=ar.m20&&px<ar.m60)){for(const kd of['C3','C4']){const w=kd==='C3'?'small':'mid';const st=A.st[w];if(!crossAt(st,i,long))continue;const ws=waveState(view(A,i),w,i,long);if(ws.n<2)continue;if(kd==='C3'&&!(ws.div||ws.clean6))continue;
    const last=ws.base[ws.n-1];const sl=last.px-S*0.35*at;const risk=Math.abs(px-sl);if(risk<0.3*at||risk<mr)continue;let tg=long?-Infinity:Infinity;for(let j=i-60;j<i;j++)tg=long?Math.max(tg,A.b[j].h):Math.min(tg,A.b[j].l);if(long?tg<=px+0.3*at:tg>=px-0.3*at)continue;
    const sl20=long?A.ma[20][i]>A.ma[20][i-3]:A.ma[20][i]<A.ma[20][i-3];const f={full:tr>=5,tr,sl20,db:true,cleanDB:!!ws.clean6};const tag=tagOf(kd,tf,f,cx,u);
    out.push({u,kind:kd,tf,long,tag,f,id:`${kd}-${tf}-${long?'L':'S'}-${tag}`,i,T,entry:px,sl,tp:tg,tpLab:'직전 '+(long?'고점':'저점'),H:40,at,risk,rr:Math.abs(tg-px)/risk,pat:ws,ctx:cx,name:`${ar.txt}·20~60이평 사이 ${w==='small'?'소파동 저점상승':'중파동'} ${long?'쌍바닥':'쌍봉'} (추세 지속)`})}}
  if(tr>=3&&(long?px>ar.m20:px<ar.m20)){for(const kd of['C1','C2']){const K=KIND[kd];const st=A.st[K.w];if(!crossAt(st,i,long))continue;const ws=waveState(view(A,i),K.w,i,long);const last=ws.base[ws.n-1];if(!last)continue;
    const sl=last.px-S*0.35*at;const risk=Math.abs(px-sl);if(risk<0.3*at||risk<mr)continue;let tg=long?-Infinity:Infinity;for(let j=i-60;j<i;j++)tg=long?Math.max(tg,A.b[j].h):Math.min(tg,A.b[j].l);if(long?tg<=px+0.3*at:tg>=px-0.3*at)continue;
    const sl20=long?A.ma[20][i]>A.ma[20][i-3]:A.ma[20][i]<A.ma[20][i-3];const f={full:tr>=5,tr,sl20,db:ws.n>=2,cleanDB:!!ws.clean6};
    const tag=tagOf(kd,tf,f,cx,u);out.push({u,kind:kd,tf,long,tag,f,id:`${kd}-${tf}-${long?'L':'S'}-${tag}`,i,T,entry:px,sl,tp:tg,tpLab:'직전 '+(long?'고점':'저점'),H:K.H,at,risk,rr:Math.abs(tg-px)/risk,pat:ws,ctx:cx,name:K.nm.replace('{a}',ar.txt).replace('{z}',long?'위':'아래').replace('{x}',long?'골든크로스':'데드크로스')})}}}
 return out}
/* 결과 판정(백테스트·사이트 공용): 진입 다음 봉부터 손절/목표/시간 */
function outcome(A,s){const L=s.long;const fee=FEE*s.entry/s.risk;let j;for(j=s.i+1;j<Math.min(A.n,s.i+s.H);j++){const b=A.b[j];if(L?b.l<=s.sl:b.h>=s.sl)return{out:'sl',j,R:-1-fee};if(L?b.h>=s.tp:b.l<=s.tp)return{out:'tp',j,R:s.rr-fee}}
 if(j>=A.n)return{out:'open',j:A.n-1};const R=(L?A.c[j-1]-s.entry:s.entry-A.c[j-1])/s.risk-fee;return{out:'time',j,R}}
/* 예비 신호(문제5: 확정 전에 미리 알림) — 패턴은 나왔고 작은 파동 눌림 중 / 두 번째 바닥이 형성 중 */
function pendingAt(M,tf){const A=M[tf];const i=A.n-1;const out=[];if(i<260)return out;
 for(const long of[true,false]){const S=long?1:-1;const cx=ctxOf(M,A.b[i].t+MS[tf],long);const u=SHORT[tf]?upCtx(M,tf,A.b[i].t+MS[tf],long):{};
  for(const kd of['R1','R2']){const tg=tagOf(kd,tf,{},cx,u);const K=KIND[kd];const st=A.st[K.src],s2=A.st[K.ent];
   for(let i0=i;i0>=Math.max(260,i-K.wait);i0--){if(!crossAt(st,i0,long))continue;const ws=waveState(view(A,i0),K.src,i0,long);if(ws.n<2)break;const pull=long?s2.k[i]<s2.d[i]:s2.k[i]>s2.d[i];
    if(pull)out.push({kind:kd,tf,long,id:`${kd}-${tf}-${long?'L':'S'}-${tg}`,stage:'2파 눌림 중',txt:`${NAME[tf]} ${K.src==='big'?'대파동':'중파동'} ${ws.txt} 완성 → ${K.ent==='mid'?'중파동':'소파동'} 눌림이 끝나는(${long?'골든':'데드'}크로스) 봉 마감에 진입`,low:ws.lowPx});break}
   const ws=waveState(A,K.src,i,long);if(ws.open&&ws.n>=2&&ws.turning&&ws.base[ws.n-1].ext!==undefined){const hl=long?ws.base[ws.n-1].ext>ws.base[ws.n-2].ext+2:ws.base[ws.n-1].ext<ws.base[ws.n-2].ext-2;if(hl)out.push({kind:kd,tf,long,id:`${kd}-${tf}-${long?'L':'S'}-${tg}`,stage:'패턴 형성 중',txt:`${NAME[tf]} ${K.src==='big'?'대파동':'중파동'} ${long?'두 번째 바닥이 높게':'두 번째 봉우리가 낮게'} 형성 중(예측) — 아직 교차 전`,low:ws.lowPx})}}}
 return out}

/* 백테스트 통계표(셋업별 과거 성적). bt.html에서 계산해 갱신한다. [n, 목표도달률, 평균R, 검증n, 검증도달률, 검증평균R] */
let STATS={};
function statOf(id){return STATS[id]||null}
const POLICY={mode:'strict',minHit:0.65,minN:12,minNShort:30,minR:0.05,B:{minHit:0.65,minN:12,minR:0.02},F:{minHit:0.55,minR:0.2}};
/* A등급: 작전(목표 도달 70%↑·기대값 플러스). B등급: 단타 신호(5~30분, 도달률 65%↑·검증 60%↑, 이익은 작음) */
/* 2026-12-18 통일 기준: 목표 도달 65% 이상 + 수수료 뺀 평균 +0.05R 이상 + 표본(단기 30건·1H 이상 12건) + 최근 검증 구간(5건 이상)이 마이너스 아님. 엄격·빈도 우선 구분 없음.
   (이전 기준) 최종 기준(2026-12-18 전 셋업 재검증): 수수료 뺀 평균 손익 플러스 + 목표 도달 50% 이상 + 표본(단기 30건·1H 이상 12건) + 최근 검증 구간(5건 이상)이 마이너스가 아님.
   엄격 모드는 여기에 목표 도달 60%·평균 +0.1R 이상만 '검증 통과'로 표시 */
/* 관찰 후보(2026-12-28): 셋업을 고를 때 쓰지 않은 기간(2018-07~2023-11)에도 비용을 뺀 평균이 플러스였던 셋업만 화면에 올린다. [건수, 승률, 평균R]. 근거 data/bt/gym.json
   setWatch(null)이면 예전처럼 기준을 통과한 셋업을 모두 쓴다 */
let WATCH={"C1-240-L-sF":[53,0.585,0.055],"C2-240-S-sF":[60,0.633,0.123],"C4-240-S-xp":[23,0.522,0.244],"R2-240-L-dA":[42,0.548,0.07],"X-240-mid-L-t":[134,0.582,0.164],"X-720-big-L-t":[38,0.5,0.097],"X-720-mid-L-t":[37,0.568,0.119],"X-720-mid-S-d":[58,0.552,0.206]};
const WATCH_WHY='처음 보는 기간(2018~2023년) 성적이 플러스가 아니라 숨김';
function watchOf(id){return WATCH&&WATCH[id]||null}
function passes(id){if(WATCH&&!WATCH[id])return false;const st=statOf(id);if(!st)return false;const[n,h,R,nt,ht,Rt]=st;const sh=!!SHORT[id.split('-')[1]];return n>=(sh?POLICY.minNShort:POLICY.minN)&&h>=POLICY.minHit&&R>=POLICY.minR&&!(nt>=5&&Rt<0)}
function grade(s){const st=statOf(s.id);if(!st)return{ok:false,why:'과거 표본 없음',st:null};if(WATCH&&!WATCH[s.id])return{ok:false,why:WATCH_WHY,st};const[n,h,R,nt,ht,Rt]=st;const sh=!!SHORT[s.id.split('-')[1]];
 if(!passes(s.id)){const why=n<(sh?POLICY.minNShort:POLICY.minN)?`과거 표본 ${n}건 — 판단하기엔 적음`:h<POLICY.minHit?`과거 목표 도달 ${Math.round(h*100)}% — ${Math.round(POLICY.minHit*100)}% 미만`:R<POLICY.minR?`수수료 뺀 평균 손익 ${R.toFixed(2)}R — +${POLICY.minR}R 미만`:`최근 검증 구간 평균 ${Rt.toFixed(2)}R — 성적 하락`;return{ok:false,why,st}}
 return{ok:true,tier:sh?'B':'A',st}}

/* 전장: 큰 시간봉 흐름 */
function battlefield(M,tfs){const out=[];for(const tf of(tfs||['D','720','240','120','60'])){const A=M[tf];if(!A||A.n<250)continue;const i=A.n-1;const ar=arrangement(A,i);const bk=A.st.big.k[i],bd=A.st.big.d[i],mk=A.st.mid.k[i],md=A.st.mid.d[i],sk=A.st.small.k[i],sd=A.st.small.d[i];
  const bl=waveState(A,'big',i,true),bs=waveState(A,'big',i,false);out.push({tf,ar,bigUp:bk>bd,bigK:bk,midUp:mk>md,midK:mk,smallUp:sk>sd,smallK:sk,botTxt:bl.txt,topTxt:bs.txt})}return out}

/* 근거 체크리스트(문제9: 스토캐만이 아니라 이평·거래량·매물대·다중시간봉) */
function evidence(M,s){const A=M[s.tf];const i=s.i;const L=s.long;const items=[];const ar=arrangement(A,i);const at=s.at;
 const add=(ok,cat,txt)=>items.push({ok,cat,txt});
 add(true,'파동',`${NAME[s.tf]} ${s.pat.txt}`+(s.pat.grade?` · 모양 강도 ${s.pat.grade}/6(1이 가장 강함)`:''));
 add((L?ar.up:ar.dn)>=3||((L?ar.dn:ar.up)>=2&&s.kind.startsWith('R')),'이평',`${NAME[s.tf]} ${ar.txt}`+(s.kind.startsWith('R')?` — ${L?'역배열 속 반등':'정배열 속 눌림'} 구간(목표 ${s.tpLab})`:''));
 const rs=L?ar.rising:5-ar.rising;add(rs>=3,'이평',`주요 이평 5개 중 ${rs}개가 ${L?'상승':'하락'} 중`);
 const T5=maTurns(A.ma[5],i,40).filter(t=>t.dn===L);if(T5.length>=2){const a=T5[T5.length-2],b=T5[T5.length-1];const db=L?b.v>a.v:b.v<a.v;add(db,'이평',`5이평 ${L?'저점':'고점'} ${db?(L?'높아짐(5이평 쌍바닥)':'낮아짐(5이평 쌍봉)'):(L?'아직 낮아지는 중':'아직 높아지는 중')}`)}
 const gap=Math.abs(ar.m20-ar.m60)/at;add(gap<4,'이평',`20-60이평 이격 ${gap.toFixed(1)} ATR`+(gap>=4?' — 크게 벌어져 횡보·되돌림 가능':''));
 if(s.pat.vol1)add(s.pat.firstVolSpike,'거래량',`첫 ${L?'바닥':'봉우리'} 거래량 ${s.pat.vol1.toFixed(1)}배`+(s.pat.firstVolSpike?'':' — 터지지 않음(힘 약함)'));
 const rv=A.rv[i];add(rv>=1,'거래량',`진입 봉 거래량 ${rv.toFixed(1)}배`);
 const nodes=volNodes(A,i);const sup=nodes.filter(n=>L?n.px<s.entry&&n.px>s.sl:n.px>s.entry&&n.px<s.sl);add(sup.length>0,'매물대',sup.length?`손절선 안쪽에 매물대 ${sup.map(n=>fmt(n.px)).join(', ')} (받쳐 줌)`:'진입~손절 사이 받쳐 줄 매물대 없음');
 const blk=nodes.filter(n=>L?n.px>s.entry+0.3*s.risk&&n.px<s.tp:n.px<s.entry-0.3*s.risk&&n.px>s.tp).sort((a,b)=>b.w-a.w)[0];add(!blk||blk.w<2.5,'매물대',blk?`목표 전 매물대 ${fmt(blk.px)}(두께 ${blk.w.toFixed(1)})`+(blk.w>=2.5?' — 막힐 수 있음':''):'목표까지 큰 매물대 없음');
 const U=M[UP[s.tf]];if(U){const j=lcIdx(U,s.T,MS[UP[s.tf]]);if(j>80){const up=U.st.big.k[j]>U.st.big.d[j];add(L?up:!up,'다중TF',`위 차트 ${NAME[UP[s.tf]]} 대파동 ${up?'상승':'하락'} 중`)}}
 const Hh=M[HALF[s.tf]];if(Hh){const j=lcIdx(Hh,s.T,MS[HALF[s.tf]]);if(j>80){const up=Hh.st.mid.k[j]>Hh.st.mid.d[j];add(L?up:!up,'다중TF',`반 차트 위 ${NAME[HALF[s.tf]]} 중파동 ${up?'상승':'하락'} — ${(L?up:!up)?'목표까지 밀어 줄 힘':'목표 전 막힐 수 있음'}`)}}
 if(s.ctx.dTxt)add(s.kind.startsWith('R')?s.ctx.dCtr>=2:s.ctx.dTr>=2,'다중TF',`일봉 ${s.ctx.dTxt}`);
 // 책 공식 점검(문제9): 패턴 품질·배열별 필요한 힘·20이평 기울기·인접 이평 크로스 충격
 const f=s.f||{};
 if(s.kind.startsWith('R')){const q=f.clean6?'깔끔한 '+(L?'쌍바닥':'쌍봉')+'(두 '+(L?'바닥':'봉우리')+' 모두 '+(L?'과매도':'과매수')+' 밖·너비 충분)':f.tri?(L?'쓰리바닥':'쓰리봉')+(s.pat.eagle?` — 세 번째가 ${L?'낮아짐':'높아짐'}: 위 파동이 ${L?'쌍바닥':'쌍봉'}을 만드는 중이면 독수리형`:''):'애매한 '+(L?'쌍바닥':'쌍봉')+' — 책은 세 번째를 기다리라고 함';add(f.clean6||f.tri,'책 공식',q);
  const dep=f.ctr>=5?'240까지 전체':f.ctr>=4?'120까지':f.ctr>=3?'60까지':null;add(!!f.turnOK,'책 공식',dep?`${dep} ${L?'역':'정'}배열 — 필요한 힘 ${f.turnOK?'충족 → 추세 전환 가능':'부족 → '+(L?'반등':'눌림')+'까지만'}`:`${L?'역':'정'}배열 아님 — 배열 조건 부담 없음`)}
 else{add(!!f.sl20,'책 공식',`20이평 ${f.sl20?(L?'상승':'하락')+' 중 — 지속 공식 신뢰도↑':'기울기 반대 — 지속 공식 신뢰도↓'}`);add(!!f.full,'책 공식',f.full?`240까지 전체 ${L?'정':'역'}배열`:'전체 배열 아님')}
 const pairs=[[5,20],[20,60],[60,120],[120,240]];for(const[a,b]of pairs){for(let j=i;j>=i-2;j--){const x1=A.ma[a][j]-A.ma[b][j],x0=A.ma[a][j-1]-A.ma[b][j-1];if(x1*x0<0){const gc=x1>0;add(gc!==L,'책 공식',`${a}-${b}이평 ${gc?'골든':'데드'}크로스 직후 — 주가충격(일시 ${gc?'눌림':'반등'}) 주의`);j=-1e9}}}
 return items}

/* 진행 중 계획의 힘 소진 경고: 하나 작은 파동이 반대 패턴(롱이면 고점 낮아지는 쌍봉)을 만들었는가 */
function exhaustion(M,P){const A=M[P.tf];if(!A)return null;const w={R1:'mid',R2:'small',C1:'mid',C2:'small',C3:'small',C4:'mid',P:'small',Q:'small',F:'small',M:'mid',E:'mid'}[(P.setup||'').split('-')[0]]||'small';const st=A.st[w];if(!st)return null;const L=P.long;let j0=lcIdx(A,P.T,MS[P.tf]);if(j0<0)return null;
 const pk=[];let inP=false,m=-1;for(let j=j0+1;j<A.n;j++){const k=st.k[j],d=st.d[j];const up=L?k>d:k<d;if(up){inP=true;m=Math.max(m,L?k:100-k)}else if(inP){pk.push(m);inP=false;m=-1}}
 if(pk.length>=2&&pk[pk.length-1]<pk[pk.length-2]-2)return`${NAME[P.tf]} ${w==='mid'?'중파동':'소파동'}에 ${L?'고점 낮아지는 쌍봉':'저점 높아지는 쌍바닥'} — 책 기준 이번 힘의 끝 신호(일부 익절 검토)`;return null}
/* 예측 지정가(B 단타): 배열이 선 10·15분봉에서 중파동이 추세 반대로 꺾이는 순간,
   그 되돌림이 60이평까지 온다고 예측해 60이평에 지정가를 걸고 기다린다. 손절은 120이평 너머, 목표는 손절폭의 1.2배 */
const PTF={'10':{up:true},'15':{up:false}};const PK={tk:1.2,wait:24,H:120,minRisk:0.003};
function predictAt(M,tf,i){const A=M[tf];if(!PTF[tf]||!A||i<300)return[];const out=[];
 for(const L of[true,false]){const ar=arrangement(A,i);if((L?ar.up:ar.dn)<3)continue;const st=A.st.mid;const k=st.k[i],d=st.d[i],k1=st.k[i-1],d1=st.d[i-1];
  if(!(L?(k<d&&k1>=d1):(k>d&&k1<=d1)))continue;const T=A.b[i].t+MS[tf];let u=null;if(PTF[tf].up){u=upCtx(M,tf,T,L);if(!u.bigWith)continue}
  const lim=A.ma[60][i],px=A.c[i];if(!isFinite(lim)||(L?lim>=px:lim<=px))continue;const at=A.atr[i];const m120=A.ma[120][i];
  const sl=L?Math.min(m120,lim)-0.35*at:Math.max(m120,lim)+0.35*at;const risk=Math.abs(lim-sl);if(risk/lim<PK.minRisk)continue;const tp=L?lim+PK.tk*risk:lim-PK.tk*risk;if(L?px>=tp:px<=tp)continue;/* 지금가가 이미 목표를 넘어 있으면 예측 무효(되돌림 없이 이미 다 감) */
  out.push({kind:'P',tf,long:L,id:`P-${tf}-${L?'L':'S'}`,i,T,entry:lim,sl,tp,risk,rr:PK.tk,at,wait:PK.wait,H:PK.H,px,ar,u,tpLab:`손절폭의 ${PK.tk}배`,name:`${NAME[tf]} ${L?'정배열 눌림':'역배열 반등'} → 60이평 ${L?'롱':'숏'} 지정가`});break}return out}
function pOutcome(A,s){const L=s.long,n=A.n;let fj=-1;for(let j=s.i+1;j<=Math.min(n-1,s.i+s.wait);j++){const b=A.b[j];if(L?b.h>=s.tp:b.l<=s.tp)return{out:'cancel',j};if(L?b.l<=s.entry:b.h>=s.entry){fj=j;break}}
 if(fj<0)return s.i+s.wait<=n-1?{out:'cancel',j:s.i+s.wait}:{out:'wait'};const fee=FEE*s.entry/s.risk;const fb=A.b[fj];if(L?fb.l<=s.sl:fb.h>=s.sl)return{out:'sl',j:fj,fj,R:-1-fee};let cj=fj;
 for(let j=fj+1;j<Math.min(n,fj+s.H);j++){const b=A.b[j];cj=j;if(L?b.l<=s.sl:b.h>=s.sl)return{out:'sl',j,fj,R:-1-fee};if(L?b.h>=s.tp:b.l<=s.tp)return{out:'tp',j,fj,R:s.rr-fee}}
 if(cj>=n-1&&fj+s.H>n-1)return{out:'open',fj,j:cj};return{out:'time',j:cj,fj,R:(L?A.c[cj]-s.entry:s.entry-A.c[cj])/s.risk-fee}}
function pEvidence(M,s){const A=M[s.tf],i=s.i,L=s.long,ar=s.ar;const it=[];const add=(ok,cat,txt)=>it.push({ok,cat,txt});
 add(true,'이평',`${NAME[s.tf]} ${ar.txt} — 추세 방향이 정해진 상태`);add(true,'파동',`중파동이 추세 반대로 꺾임 → ${L?'눌림':'반등'}이 60이평까지 온다고 예측`);
 if(s.u)add(true,'다중TF',`위 차트(${NAME[UP[s.tf]]}) 대파동이 같은 ${L?'상승':'하락'} 방향`);
 add(true,'지정가',`60이평 ${fmt(s.entry)} — 지금가 ${fmt(s.px)}에서 ${(Math.abs(s.entry-s.px)/s.px*100).toFixed(2)}% ${L?'아래':'위'}에서 대기`);
 add(true,'손절',`120이평 너머 ${fmt(s.sl)} — 60·120이평을 모두 넘으면 예측 실패`);add(true,'손익비',`목표 ${fmt(s.tp)} = 손절폭의 ${s.rr}배(익절폭이 손절폭보다 큼)`);
 add(true,'주문',`${s.wait}봉(${Math.round(s.wait*MS[s.tf]/36e5)}시간) 안에 안 닿거나, 닿기 전에 목표가를 먼저 찍으면 취소`);return it}

/* 3파 시나리오(아침 브리핑): 바닥패턴 → 상승 1파 → 2파 되돌림 61.8%에서 지정가 → 상승 3파 목표 (천장은 반대)
   패턴 완성 = 대파동 교차, 1파 끝 = 중파동 반대 교차, 위 차트 대파동이 같은 방향일 때만(백테스트 기준 동일) */
const W3={tfs:['120'],f:0.618,g:0.382,w1:40,wait:40,H:120};
function w3State(M,tf,i){const A=M[tf];if(!A||i<300)return[];const big=A.st.big,mid=A.st.mid,out=[];
 for(const L of[true,false]){let any=false;
  for(let c=Math.max(281,i-W3.w1-W3.wait-W3.H);c<=i;c++){if(!(L?(big.k[c]>big.d[c]&&big.k[c-1]<=big.d[c-1]):(big.k[c]<big.d[c]&&big.k[c-1]>=big.d[c-1])))continue;const ws=waveState(view(A,c),'big',c,L);if(ws.n<2)continue;any=true;
   const P0=ws.lowPx,Tc=A.b[c].t+MS[tf];let j=-1;for(let q=c+1;q<=Math.min(i,c+W3.w1-1);q++){if(L?(mid.k[q]<mid.d[q]&&mid.k[q-1]>=mid.d[q-1]):(mid.k[q]>mid.d[q]&&mid.k[q-1]<=mid.d[q-1])){j=q;break}}
   let P1=L?-Infinity:Infinity;for(let q=c;q<=(j<0?i:j);q++)P1=L?Math.max(P1,A.b[q].h):Math.min(P1,A.b[q].l);
   if(j<0){if(i-c<W3.w1)out.push({tf,long:L,stage:'wave1',Tc,p0:P0,p1:P1,pat:ws.txt});continue}
   const R=Math.abs(P1-P0);if(!(L?P1>P0:P1<P0))continue;const T=A.b[j].t+MS[tf];const u=upCtx(M,tf,T,L);const at=A.atr[j];
   const E=L?P1-W3.f*R:P1+W3.f*R,SL=L?P0-0.35*at:P0+0.35*at,TP=L?P1+W3.g*R:P1-W3.g*R;const risk=Math.abs(E-SL),rew=Math.abs(TP-E);
   if(rew<risk||(L?A.c[j]<=E:A.c[j]>=E))continue;
   let fj=-1,st='wait';for(let q=j+1;q<=i;q++){const b=A.b[q];if(fj<0){if(q>j+W3.wait){st='expired';break}if(L?b.h>=TP:b.l<=TP){st='missed';break}if(L?b.l<=E:b.h>=E){fj=q;st='filled';if(L?b.l<=SL:b.h>=SL){st='sl';break}}continue}if(L?b.l<=SL:b.h>=SL){st='sl';break}if(L?b.h>=TP:b.l<=TP){st='tp';break}if(q>=fj+W3.H-1){st='time';break}}
   out.push({tf,long:L,stage:st,Tc,T,p0:P0,p1:P1,pat:ws.txt,entry:E,sl:SL,tp:TP,rr:rew/risk,risk,upOK:!!u.bigWith,up:u,id:'W3-'+tf,fillT:fj>=0?A.b[fj].t:null,validTo:T+W3.wait*MS[tf]})}
  const nowWs=waveState(view(A,i),'big',i,L);if(nowWs.n>=2&&!(L?big.k[i]>big.d[i]:big.k[i]<big.d[i]))out.push({tf,long:L,stage:'pattern',p0:nowWs.lowPx,pat:nowWs.txt})}
 return out}
/* 20이평 예측 지정가(보충용): 60이평 자리가 이미 무효일 만큼 추세가 강할 때, 되돌림이 20이평까지만 온다고 보고 지정가 */
const Q20={tfs:['10','15','30'],tk:1.2,wait:12,H:60,minRisk:0.003};
function predict20At(M,tf,i){const A=M[tf];if(Q20.tfs.indexOf(tf)<0||!A||i<300)return[];const out=[];
 for(const L of[true,false]){const ar=arrangement(A,i);if((L?ar.up:ar.dn)<3)continue;const st=A.st.mid;const k=st.k[i],d=st.d[i],k1=st.k[i-1],d1=st.d[i-1];if(!(L?(k<d&&k1>=d1):(k>d&&k1<=d1)))continue;
  const px=A.c[i],at=A.atr[i],m20=A.ma[20][i],m60=A.ma[60][i],m120=A.ma[120][i];if(!isFinite(m20)||!isFinite(m60))continue;
  const sl60=L?Math.min(m120,m60)-0.35*at:Math.max(m120,m60)+0.35*at,tp60=L?m60+PK.tk*Math.abs(m60-sl60):m60-PK.tk*Math.abs(m60-sl60);if((L?m60<px:m60>px)&&Math.abs(m60-sl60)/m60>=PK.minRisk&&(L?px<tp60:px>tp60))continue;/* 60이평 자리가 유효하면 그쪽 우선 */
  if(L?m20>=px:m20<=px)continue;const sl=L?Math.min(m60,m20)-0.35*at:Math.max(m60,m20)+0.35*at;const risk=Math.abs(m20-sl);if(risk/m20<Q20.minRisk)continue;const tp=L?m20+Q20.tk*risk:m20-Q20.tk*risk;if(L?px>=tp:px<=tp)continue;
  const T=A.b[i].t+MS[tf];out.push({kind:'P',tf,long:L,id:`Q-${tf}-${L?'L':'S'}`,i,T,entry:m20,sl,tp,risk,rr:Q20.tk,at,wait:Q20.wait,H:Q20.H,px,ar,tpLab:`손절폭의 ${Q20.tk}배`,name:`${NAME[tf]} ${L?'정배열 눌림':'역배열 반등'} → 20이평 ${L?'롱':'숏'} 지정가`});break}return out}
/* 이평 모양 조기 진입(M): 대파동 천장 패턴이 완성(교차)된 뒤 중파동 2파 반등을 기다리지 않고,
   20이평이 아래로 꺾이고 종가가 20이평 아래로 내려오는 순간 진입해 대파동 도달 범위(60이평)를 노린다.
   손절 패턴 고점 너머 0.6 ATR, 목표 진입 시점 60이평, 손익비 1 미만이면 제외. 30분봉 숏만(2년 검증 30건 53%, 롱은 38%로 탈락) */
const MSH={tfs:['30'],dirs:[false],win:12,buf:0.6,tgt:60,H:400};
function maShapeAt(M,tf,i){const A=M[tf];if(!A||i<300||MSH.tfs.indexOf(tf)<0)return[];const out=[];
 for(const L of MSH.dirs){const dir=L?1:-1;let e=-1,s=null;
  for(let q=i;q>=Math.max(300,i-MSH.win);q--){const a=waveState(view(A,q),'big',q,L),b=waveState(view(A,q-1),'big',q-1,L);if(a.n>=2&&a.cross&&!(b.n>=2&&b.cross)){e=q;s=a;break}}
  if(e<0)continue;let fire=-1;const m20=A.ma[20];
  for(let k=e;k<=i;k++){if(dir*(A.c[k]-A.ma[MSH.tgt][k])>=0){fire=-2;break}if(dir*(m20[k]-m20[k-1])>0&&dir*(A.c[k]-m20[k])>0){fire=k;break}}
  if(fire!==i)continue;const ext=L?Math.min(...s.base.map(b=>b.px)):Math.max(...s.base.map(b=>b.px));const en=A.c[i],at=A.atr[i],sl=ext-dir*MSH.buf*at,tp=A.ma[MSH.tgt][i];const risk=dir*(en-sl),rr=dir*(tp-en)/risk;if(risk<=0||rr<1)continue;
  out.push({kind:'D',tf,long:L,id:`M-${tf}-${L?'L':'S'}`,i,T:A.b[i].t+MS[tf],entry:en,sl,tp,risk,rr,at,H:MSH.H,top:ext,tpLab:`대파동 도달 범위 60이평 (손익비 1:${rr.toFixed(1)})`,name:`${NAME[tf]} 대파동 ${L?'바닥':'천장'} 완성 + 20이평 ${L?'상향':'하향'} 꺾임 → 60이평 ${L?'롱':'숏'}`})}return out}
/* 파동 에너지 도달(E): 정확도 우선. 대파동 천장 패턴이 완성되는 교차 봉 마감에 진입, 목표는 책의 도달 이평, 손절은 패턴 고점 너머.
   p1<1이면 목표까지 거리의 p1 지점에서 절반 익절하고 남은 절반은 손절을 진입가(본전)로 옮긴다.
   2년 검증(수수료 반영, 앞·뒤 1년 모두 적중 50%↑·기대값 플러스, 손절폭 0.2% 미만 제외):
   30분 대파동 '깔끔한' 천장 → 60이평: 39건 79% +0.06R (최근 1년 15건 80%)
   1H 천장→120이평 절반 익절 조합은 작은 손절 3건을 빼면 -0.08R이라 제외. 롱은 어떤 조합도 통과하지 못함 */
const ENRG={cfg:[{tf:'30',w:'big',tg:60,buf:0.6,clean:true,p1:1,dirs:[false]}],H:400,minRisk:0.002};
function energyAt(M,tf,i){const A=M[tf];if(!A||i<300)return[];const out=[];
 for(const c of ENRG.cfg){if(c.tf!==tf)continue;for(const L of c.dirs){const a=waveState(view(A,i),c.w,i,L);if(!(a.n>=2&&a.cross))continue;const b=waveState(view(A,i-1),c.w,i-1,L);if(b.n>=2&&b.cross)continue;
  if(c.clean&&!/깔끔/.test(a.txt||''))continue;
  if(c.up){const U=M[c.up];if(!U)continue;const u=lcIdx(U,A.b[i].t+MS[tf],MS[c.up]);if(u<1)continue;if((U.st.big.k[u]>U.st.big.d[u])!==L)continue}
  const d=L?1:-1,en=A.c[i],tp=A.ma[c.tg][i];if(!isFinite(tp)||d*(tp-en)<=0)continue;const ext=L?Math.min(...a.base.map(x=>x.px)):Math.max(...a.base.map(x=>x.px));const at=A.atr[i],sl=ext-d*c.buf*at,risk=d*(en-sl);if(risk<=0||risk/en<ENRG.minRisk)continue;
  const rr=d*(tp-en)/risk,p1=c.p1,tp1=p1<1?en+p1*(tp-en):null;const W=c.w==='big'?'대파동':'중파동';
  out.push({kind:'E',tf,long:L,id:`E-${tf}-${L?'L':'S'}-${c.w==='big'?'B':'M'}`,i,T:A.b[i].t+MS[tf],entry:en,sl,tp,tp1,p1,risk,rr,at,H:ENRG.H,wave:c.w,
   name:`${NAME[tf]} ${W} ${a.txt||(L?'바닥':'천장')} 완성 → ${c.tg}이평 ${L?'롱':'숏'}`,tpLab:`${W} 도달 범위 ${c.tg}이평`+(tp1?` · 1차 ${Math.round(p1*100)}% 지점 절반 익절 후 본전`:'')})}}return out}
function eOutcome(A,s){const L=s.long,d=L?1:-1;const fee=FEE*s.entry/s.risk;if(!s.tp1)return outcome(A,s);const r1=s.p1*s.rr;let st=0,j;
 for(j=s.i+1;j<Math.min(A.n,s.i+s.H);j++){const b=A.b[j];
  if(st===0){if(L?b.l<=s.sl:b.h>=s.sl)return{out:'sl',j,R:-1-fee};if(L?b.h>=s.tp1:b.l<=s.tp1){st=1;if(L?b.h>=s.tp:b.l<=s.tp)return{out:'tp',j,R:0.5*r1+0.5*s.rr-fee};continue}}
  else{if(L?b.l<=s.entry:b.h>=s.entry)return{out:'be',j,R:0.5*r1-fee};if(L?b.h>=s.tp:b.l<=s.tp)return{out:'tp',j,R:0.5*r1+0.5*s.rr-fee}}}
 if(j>=A.n)return{out:st?'tp1':'open',j:A.n-1};const x=d*(A.c[j-1]-s.entry)/s.risk;return{out:'time',j,R:(st?0.5*r1+0.5*x:x)-fee}}
/* 이평·패턴 예보.
   ① 이평 흐름: 단순이평은 다음 봉에서 p봉 전 종가가 빠지므로, 다음 봉 종가가 그 값(기준가)보다 높으면 오르고 낮으면 내린다(정확한 계산).
      지금 가격이 유지된다고 보고 몇 봉 뒤 꺾이는지·교차하는지 계산. 2년 검증(30분·1H·2H): 20이평 3봉 뒤 방향 88%·6봉 뒤 82%, 60이평 3봉 93%·6봉 90%.
      5이평은 3봉 뒤 71%, 그 이상은 50%(예측 불가)라 다음 봉 기준가만 표시.
   ② 패턴 예보: 첫 바닥(봉우리) 뒤 반등 중일 때 스토캐스틱이 과매수(과매도)에 닿기 전에 다시 꺾여 두 번째 바닥이 생길 확률(2년, 봉 기준).
      두 번째 바닥이 더 높은 저점(깔끔)이 될 확률은 33~47%, 두 번째 바닥의 가격 위치는 이평으로 예측되지 않음(70% 이상 어느 이평에도 안 걸림) */
const FC={p2:{'30':{big:{L:[.73,.75,.74,.66],S:[.67,.79,.75,.62]},mid:{L:[.75,.74,.67,.57],S:[.82,.80,.75,.65]}},
 '60':{big:{L:[.65,.74,.70,.60],S:[.85,.85,.81,.64]},mid:{L:[.78,.76,.71,.60],S:[.74,.78,.73,.62]}},
 '120':{big:{L:[.54,.71,.71,.55],S:[.69,.71,.69,.58]},mid:{L:[.64,.76,.71,.59],S:[.86,.86,.79,.58]}}},
 all:{'30':{big:{L:.71,S:.71},mid:{L:.65,S:.73}},'60':{big:{L:.67,S:.76},mid:{L:.68,S:.70}},'120':{big:{L:.64,S:.66},mid:{L:.67,S:.74}}},
 clean:{'30':{big:{L:.39,S:.43},mid:{L:.42,S:.42}},'60':{big:{L:.43,S:.47},mid:{L:.40,S:.43}},'120':{big:{L:.33,S:.34},mid:{L:.41,S:.45}}},
 acc:{5:{1:1,3:.71},20:{3:.88,6:.82},60:{3:.93,6:.90}}};
function forecast(M,tf){const A=M[tf];if(!A||A.n<300||!FC.p2[tf])return null;const i=A.n-1,C=A.c,px=C[i];const H=12;
 const fl=(p,h)=>{let s=0;for(let j=i-p+1+h;j<=i;j++)s+=C[j];return(s+h*px)/p};/* 가격 유지 가정 h봉 뒤 이평 */
 const ma=[5,20,60].map(p=>{const up=A.ma[p][i]>A.ma[p][i-1];const pivot=C[i+1-p];let turn=null;if(p>5)for(let h=1;h<=H;h++){const u=px>C[i+h-p];if(u!==up){turn=h;break}}
  return{p,now:A.ma[p][i],up,pivot,turn,f3:p>5?fl(p,3):null,f6:p>5?fl(p,6):null,acc:FC.acc[p]}});
 const cross=[];for(const[a,b]of[[5,20],[20,60]]){const g=A.ma[a][i]>A.ma[b][i];for(let h=1;h<=H;h++){const x=fl(a,h)>fl(b,h);if(x!==g){cross.push({a,b,h,gold:x});break}}}
 const pat=[];for(const w of['big','mid'])for(const L of[true,false]){const s=waveState(A,w,i,L);if(!s||!s.n)continue;const D=L?'L':'S';const kk=L?s.k:100-s.k;const bk=Math.max(0,Math.min(3,Math.floor(kk/20)));
  const W=w==='big'?'대파동':'중파동',B=L?'바닥':'봉우리',P2=L?'쌍바닥':'쌍봉';
  if(s.n===1&&!s.open){if(kk>=80)continue;pat.push({w,long:L,stage:'p2',prob:FC.p2[tf][w][D][bk],txt:`${W} 첫 ${B} 뒤 ${L?'반등':'하락'} 중(${s.k.toFixed(0)}) → ${L?'80':'20'}에 닿기 전에 다시 꺾이면 ${P2}`,clean:FC.clean[tf][w][D]})}
  else if(s.n===1&&s.open)pat.push({w,long:L,stage:'p1',prob:FC.all[tf][w][D],txt:`${W} 첫 ${B} 만드는 중(${s.k.toFixed(0)}) — 이 ${L?'바닥이':'봉우리가'} 끝나면 ${P2}으로 이어질 확률`,clean:FC.clean[tf][w][D]});
  else if(s.n>=2&&s.open){const bs=s.base||[];const hl=bs.length>=2?(L?bs[bs.length-1].px>bs[bs.length-2].px:bs[bs.length-1].px<bs[bs.length-2].px):null;
   pat.push({w,long:L,stage:'form',prob:null,txt:`${W} ${s.txt||P2+' 형성 중'} — ${W} ${L?'골든':'데드'}크로스가 봉 마감으로 나오면 완성`,hl})}}
 return{tf,px,ma,cross,pat}}
/* ───── 시장 국면 · 매물대 구간 (사용자 실전 원칙) ─────
 국면: 축적(상승 전 바닥권 횡보) · 재축적(상승 뒤 짧은 횡보) · 분배(상승 뒤 고점권 횡보) · 하락 단계(분배 이후 하락) + 추세 진행 중(상승).
 국면별 전략: 축적=박스권 매매, 재축적=돌파 매매, 분배=박스권·숏, 하락=반등 숏, 상승=눌림 롱. */
const PHASE_ST={'축적':'박스권 매매 — 구간 하단 지지 확인 롱, 상단 저항 익절','재축적':'돌파 매매 — 박스 상단 돌파·지지 전환 확인 후 롱','분배':'박스권·숏 — 상단 저항 숏, 하단 이탈 시 추가 숏','하락 단계':'반등 숏 — 저항 구간까지 반등에서 숏, 롱은 짧게','하락 중 횡보':'반등 숏 우선 — 박스 상단 숏, 하단 이탈 추격 금지','상승 추세':'눌림 롱 — 지지 구간까지 눌림에서 롱','전환 중':'관망·짧게 — 국면이 정해질 때까지 구간 양끝만'};
function phaseAt(A,i){if(!A||i<250)return null;const b=A.b,c=A.c,at=A.atr[i];if(!isFinite(at)||!at)return null;
 let hi=-Infinity,lo=Infinity;for(let j=i-39;j<=i;j++){if(b[j].h>hi)hi=b[j].h;if(b[j].l<lo)lo=b[j].l}
 let H=-Infinity,L=Infinity;for(let j=i-249;j<=i;j++){if(b[j].h>H)H=b[j].h;if(b[j].l<L)L=b[j].l}
 const h40=(hi-lo)/at,sl=(A.ma[20][i]-A.ma[20][i-10])/at,pre=(c[i-40]-c[i-120])/at,pos=H>L?(c[i]-L)/(H-L):0.5;
 const mv10=Math.abs(c[i]-c[i-10]);const side=h40<=10&&Math.abs(sl)<1.5&&mv10<0.5*(hi-lo);/* 최근 10봉이 박스 절반 이상 한 방향으로 움직였으면 횡보가 아님 */let ph;
 if(side){if(pre>0)ph=pos>=0.75?'분배':'재축적';else ph=pos<=0.45?'축적':'하락 중 횡보'}
 else if(sl>0&&c[i]>A.ma[60][i])ph='상승 추세';else if(sl<0&&c[i]<A.ma[60][i])ph='하락 단계';else ph='전환 중';
 /* AMD: 앞선 박스(i-45~i-6)를 최근 5봉이 한쪽으로 이탈했다가 종가가 다시 박스 안으로 돌아오면 '조작(가짜 이탈)' 후보 */
 let bh=-Infinity,bl=Infinity;for(let j=i-45;j<=i-6;j++){if(b[j].h>bh)bh=b[j].h;if(b[j].l<bl)bl=b[j].l}let amd=null;
 if((bh-bl)/at<=12){let dn=false,up=false;for(let j=i-5;j<=i;j++){if(b[j].l<bl-0.2*at)dn=true;if(b[j].h>bh+0.2*at)up=true}const inside=c[i]<=bh&&c[i]>=bl;
  if(inside&&dn&&!up)amd={dir:'up',txt:`박스 하단(${Math.round(bl)}) 가짜 이탈 뒤 복귀 — 조작 단계 후보, 위쪽 진짜 파동 대비(하위 차트 바닥 패턴 확인)`};
  else if(inside&&up&&!dn)amd={dir:'dn',txt:`박스 상단(${Math.round(bh)}) 가짜 돌파 뒤 복귀 — 조작 단계 후보, 아래쪽 진짜 파동 대비(하위 차트 천장 패턴 확인)`}}
 /* 20-60 크로스 앞 과열: 골든크로스 직전 과매수(데드크로스 직전 과매도)면 추격 금지 */
 const m20=A.ma[20][i],m60=A.ma[60][i],bk=A.st.big.k[i];let chase=null;
 if(isFinite(m20)&&isFinite(m60)&&Math.abs(m20-m60)<0.6*at){if(m20<m60&&sl>0&&bk>=80)chase='20-60 골든크로스 직전인데 대파동 과매수 — 추격 금지, 눌림 뒤 반등을 공략';if(m20>m60&&sl<0&&bk<=20)chase='20-60 데드크로스 직전인데 대파동 과매도 — 추격 숏 금지, 반등 뒤 하락을 공략'}
 return{ph,st:PHASE_ST[ph],box:{hi,lo},pos:+pos.toFixed(2),h40:+h40.toFixed(1),slope:+sl.toFixed(2),pre:+pre.toFixed(1),amd,chase}}
/* 매물대 구간: 최근 N봉의 스윙 고점·저점(꼬리~몸통 끝)을 가격대로 묶는다.
   점수 = 터치 수 + 거래량(그 봉의 상대 거래량) + 최근성. 종가가 구간을 너무 자주 들락날락하면 제외. 구간은 선이 아니라 [하단, 상단] */
function zonesAt(A,i,N=150){if(!A||i<N)return[];const b=A.b,at=A.atr[i],px=A.c[i];if(!isFinite(at)||!at)return[];const s=i-N+1,k=3;const C=[];
 for(let j=s+k;j<=i-k;j++){let isH=true,isL=true;for(let q=1;q<=k;q++){if(b[j].h<b[j-q].h||b[j].h<b[j+q].h)isH=false;if(b[j].l>b[j-q].l||b[j].l>b[j+q].l)isL=false}
  if(isH)C.push({lo:Math.max(b[j].o,b[j].c),hi:b[j].h,j,v:A.rv[j]||1});if(isL)C.push({lo:b[j].l,hi:Math.min(b[j].o,b[j].c),j,v:A.rv[j]||1})}
 C.forEach(x=>{if(x.hi-x.lo<0.2*at){const m=(x.hi+x.lo)/2;x.lo=m-0.1*at;x.hi=m+0.1*at}if(x.hi-x.lo>1.2*at){const m=(x.hi+x.lo)/2;x.lo=m-0.6*at;x.hi=m+0.6*at}});
 C.sort((a,b)=>(a.lo+a.hi)-(b.lo+b.hi));const Z=[];
 for(const x of C){const z=Z[Z.length-1];if(z&&x.lo<=z.hi+0.3*at){z.m.push(x);z.lo=Math.min(z.lo,x.lo);z.hi=Math.max(z.hi,x.hi)}else Z.push({lo:x.lo,hi:x.hi,m:[x]})}
 const out=[];for(const z of Z){if(z.hi-z.lo>1.6*at){const los=z.m.map(x=>x.lo).sort((a,b)=>a-b),his=z.m.map(x=>x.hi).sort((a,b)=>a-b);z.lo=los[Math.floor(los.length/2)];z.hi=his[Math.floor(his.length/2)];if(z.hi<=z.lo)z.hi=z.lo+0.4*at}
  const first=Math.min(...z.m.map(x=>x.j)),last=Math.max(...z.m.map(x=>x.j));let cross=0,pin=null;for(let j=first+1;j<=i;j++){const side=c=>c>z.hi?1:c<z.lo?-1:0;const sd=side(b[j].c);if(sd!==0){if(pin!==null&&sd!==pin)cross++;pin=sd}}
  if(cross>4)continue;/* 들락날락 — 신뢰도 낮아 제외 */
  const touch=z.m.length,vol=Math.max(...z.m.map(x=>x.v)),age=i-last;const score=touch+Math.min(vol,3)+2*(1-age/N);
  const role=z.lo>px?'저항':z.hi<px?'지지':'현재가 구간';out.push({lo:z.lo,hi:z.hi,touch,vol:+vol.toFixed(1),age,score:+score.toFixed(1),role,grade:score>=6?'상':score>=4?'중':'하'})}
 return out}
/* 지금가 기준 가까운 저항·지지 구간(신뢰도 하 제외, 각 n개) */
function nearZones(A,i,n=2){const Z=zonesAt(A,i).filter(z=>z.grade!=='하');const px=A.c[i];const up=Z.filter(z=>z.role==='저항').sort((a,b)=>a.lo-b.lo).slice(0,n),dn=Z.filter(z=>z.role==='지지').sort((a,b)=>b.hi-a.hi).slice(0,n),cur=Z.filter(z=>z.role==='현재가 구간').sort((a,b)=>b.score-a.score)[0]||null;return{up,dn,cur}}
/* 진입가가 매물대 구간 근처(±0.3 ATR)인지 */
function inZone(A,i,price){const at=A.atr[i];return zonesAt(A,i).filter(z=>z.grade!=='하').find(z=>price>=z.lo-0.3*at&&price<=z.hi+0.3*at)||null}
/* 쌍봉·쌍바닥 합류 점검(카페 글 방식): MACD · 대파동 · 중파동 · 소파동 · 5이평에서 같은 방향 패턴이 몇 개 겹치는지 보고,
   여럿이 겹치면 20이평을 돌려내는(변곡) 힘으로 본다. long=true면 바닥 합류, false면 천장 합류 */
function ema(a,p){const o=new Array(a.length).fill(NaN);const k=2/(p+1);let e=NaN;for(let i=0;i<a.length;i++){const x=a[i];if(!isFinite(x))continue;e=isFinite(e)?x*k+e*(1-k):x;o[i]=e}return o}
function macdOf(A){if(A._macd)return A._macd;const f=ema(A.c,12),sl=ema(A.c,26);const m=A.c.map((_,i)=>f[i]-sl[i]);const sg=ema(m,9);A._macd={m,sg,h:m.map((x,i)=>x-sg[i])};return A._macd}
function macdPat(A,i,long,look=60){const{m,sg}=macdOf(A);const P=[];for(let j=Math.max(2,i-look);j<i;j++){const a=m[j-1],b=m[j],c=m[j+1];if(long?(b<a&&b<=c):(b>a&&b>=c))P.push({j,v:b})}
 /* 작은 흔들림은 무시: 이웃 극값과 0.15σ 이상 차이 */
 const last=P.slice(-2);if(last.length<2)return{ok:false,txt:'MACD '+(long?'바닥':'봉우리')+' 1개'};const[a,b]=last;const better=long?b.v>a.v:b.v<a.v;const turned=long?m[i]>sg[i]:m[i]<sg[i];
 const z=(long?m[i]>0&&sg[i]<=0:m[i]<0&&sg[i]>=0)?` · MACD선만 0선 ${long?'위':'아래'}(시그널 미통과 — 미확정)`:(long?m[i]>0&&sg[i]>0:m[i]<0&&sg[i]<0)?` · 시그널까지 0선 ${long?'위':'아래'}(확정)`:'';
 return{ok:better,txt:`MACD ${long?'쌍바닥':'쌍봉'}${better?'':'(두 번째가 더 '+(long?'낮음':'높음')+')'}${turned?' · 시그널 '+(long?'위':'아래'):''}${z}`}}
function confluenceAt(A,i,long){if(!A||i<120)return null;const items=[];
 const mp=macdPat(A,i,long);items.push({k:'MACD',ok:mp.ok,txt:mp.txt});
 for(const[w,nm]of[['big','대파동'],['mid','중파동'],['small','소파동']]){const ws=waveState(A,w,i,long);const ok=ws.n>=2&&(ws.clean||ws.triple||ws.div);const amb=ws.n>=2&&!ok;items.push({k:nm,ok,amb,txt:ws.n>=2?`${nm} ${ws.txt}`:`${nm} ${long?'바닥':'봉우리'} ${ws.n||0}개`})}
 const T5=maTurns(A.ma[5],i,40).filter(t=>t.dn===long);let ok5=false;if(T5.length>=2){const a=T5[T5.length-2],b=T5[T5.length-1];ok5=long?b.v>a.v:b.v<a.v}items.push({k:'5이평',ok:ok5,txt:`5이평 ${long?'쌍바닥':'쌍봉'}${ok5?'':' 아님'}`});
 const m20=A.ma[20];const s0=m20[i]-m20[i-1],s3=m20[i-3]-m20[i-4];const turn=long?(s0>=0&&s3<0)||(s0>0&&s0>s3&&s3<=0):(s0<=0&&s3>0)||(s0<0&&s0<s3&&s3>=0);const bend=long?s0>s3:s0<s3;
 const n=items.filter(x=>x.ok).length+0.5*items.filter(x=>x.amb).length;
 return{long,n,items,ma20:turn?'20이평 방향 전환':bend?`20이평 ${long?'상향':'하향'}으로 꺾이는 중`:`20이평 아직 ${s0>0?'상승':'하락'}`,strong:n>=3&&(turn||bend)}}
/* 형성 예측(X): 패턴이 확정(스토캐스틱 교차)되기 전, 두 번째·세 번째 바닥(봉우리)에서 K가 돌아서는 첫 봉에 미리 진입한다.
   종류 d=쌍바닥/쌍봉, t=쓰리바닥/쓰리봉, e=독수리/역독수리(세 번째 저점이 더 낮음·고점이 더 높음).
   확정 = maxWait봉 안에 같은 파동 K가 D를 넘고(롱) 그때까지 손절가를 안 깬 경우. 확정 확률은 FORM 성적표(tools/form-bt.js). */
const FORM_W={big:{tgt:60,H:80,wait:12,nm:'대파동'},mid:{tgt:20,H:40,wait:8,nm:'중파동'}};
let FORM={};
function formAt(M,tf,i){const A=M[tf];if(!A||i<260)return[];const out=[];const at=A.atr[i],px=A.c[i];if(!isFinite(at))return out;const T=A.b[i].t+MS[tf];const mr=(MINRISK[tf]||0)*px;
 for(const w in FORM_W){const F=FORM_W[w];const st=A.st[w];
  for(const L of[true,false]){const ws=waveState(A,w,i,L);if(!ws||!ws.open||ws.n<2||!ws.turning)continue;if(L?!(st.k[i]<st.d[i]):!(st.k[i]>st.d[i]))continue;
   const last=ws.base[ws.n-1];const k1=st.k[i-1],k2=st.k[i-2];if(L?!(k1<=k2):!(k1>=k2))continue;/* 돌아서는 첫 봉만 */
   const kd=ws.n>=3?(ws.eagle?'e':'t'):'d';const S=L?1:-1;const sl=last.px-S*0.35*at;const risk=Math.abs(px-sl);if(risk<0.3*at||risk<mr)continue;
   let tp=A.ma[F.tgt][i];if(!isFinite(tp))continue;if(L?tp<=px+0.3*at:tp>=px-0.3*at)tp=px+S*risk;if(Math.abs(tp-px)<risk)tp=px+S*risk;
   const id=`X-${tf}-${w}-${L?'L':'S'}-${kd}`;const egk=kd==='e'&&eagleOk(A,w,i,L);const pn=L?{d:'쌍바닥',t:'쓰리바닥',e:egk?'독수리 패턴':'쓰리바닥(3번째 낮음)'}[kd]:{d:'쌍봉',t:'쓰리봉',e:egk?'역독수리 패턴':'쓰리봉(3번째 높음)'}[kd];
   out.push({kind:'X',tf,w,long:L,kd,id,i,T,entry:px,sl,tp,risk,rr:Math.abs(tp-px)/risk,at,H:F.H,wait:F.wait,low:last.px,k:st.k[i],pn,
    name:`${NAME[tf]} ${F.nm} ${pn} 형성 중 → 확정 전 선진입`,tpLab:Math.abs(tp-px)>risk*1.001||tp===A.ma[F.tgt][i]?`${F.tgt}이평`:'손절폭 1배'})}}
 return out}
/* 확정 여부: wait봉 안에 교차하면 확정, 그 전에 손절가를 깨거나 시간이 지나면 실패 */
function formConfirm(A,s){const st=A.st[s.w];for(let j=s.i+1;j<=Math.min(A.n-1,s.i+s.wait);j++){const b=A.b[j];if(s.long?b.l<=s.sl:b.h>=s.sl)return{ok:false,j};if(crossAt(st,j,s.long))return{ok:true,j}}return s.i+s.wait<=A.n-1?{ok:false,j:s.i+s.wait}:null}
/* 형성 예측 등급: 확정 확률 65% 이상 + 예측 진입 평균 손익 플러스 + 표본 */
function formGrade(id){const f=FORM[id];if(!f)return{ok:false,why:'과거 표본 없음'};if(WATCH&&!WATCH[id])return{ok:false,why:WATCH_WHY,f};const[n,cp,h,R,nt,cpt,Rt]=f;const sh=!!SHORT[id.split('-')[1]];
 if(n<(sh?30:12))return{ok:false,why:`과거 표본 ${n}건 — 적음`,f};if(cp<POLICY.minHit)return{ok:false,why:`확정 확률 ${Math.round(cp*100)}% — ${Math.round(POLICY.minHit*100)}% 미만`,f};
 if(R<=0)return{ok:false,why:`예측 진입 평균 ${R.toFixed(2)}R — 플러스 아님`,f};if(nt>=5&&Rt<0)return{ok:false,why:'최근 검증 구간 마이너스',f};return{ok:true,f,cp,h,R}}
/* 지금 형성 중인 패턴(마지막 마감봉 기준) — 확정 확률 순 */
function formNow(M,tfs){const out=[];for(const tf of(tfs||SET_TFS)){const A=M[tf];if(!A||A.n<270)continue;const i=A.n-1;for(let q=i;q>=i-2;q--)for(const s of formAt(M,tf,q)){const c=formConfirm(A,s);const g=formGrade(s.id);s.g=g;s.age=i-q;s.state=c?(c.ok?'확정':'실패'):'형성 중';if(c&&!c.ok)continue;const o=outcome(A,s);if(o.out!=='open')continue;out.push(s)}}
 return out.sort((a,b)=>(b.g.ok-a.g.ok)||((b.g.cp||b.g.f&&b.g.f[1]||0)-(a.g.cp||a.g.f&&a.g.f[1]||0)))}
/* 하루 할당: 오전 9시 시작 하루 동안 B 최소 4회 · A 최소 1회.
   검증 통과 신호를 먼저 쓰고, 진도가 늦으면(B는 6시간마다 1회, A는 18시간 지나도록 0회) 손익비 1 이상 파동 셋업 중에서 보충한다 */
const QUOTA={B:4,A:1,bLead:6,aAt:0,floorB:-0.15,floorA:-0.2,force:3,gap:30*6e4,ckB:[],ckA:[],fB:'15',fA:'60',minHit:0.5};
/* 적중률(과거 목표 도달) — 셋업별 성적표, 없으면 종류별 백테스트 값 */
function hitOfId(id){const st=statOf(id);if(st)return st[1];const k=id[0];return k==='Q'?0.44:k==='F'?0.30:null}
/* 마지막 보충: 늦게까지 할당이 비면 위 차트 대파동 방향으로, 지금 구조(최근 20봉 고·저 너머 손절, 손절폭 1.2배 목표)로 계획을 만든다 */
function forceAt(M,tf,i){const A=M[tf];if(!A||i<60)return[];const up=M[UP[tf]];if(!up)return[];const T=A.b[i].t+MS[tf];const j=lcIdx(up,T,MS[UP[tf]]);if(j<1)return[];const L=up.st.big.k[j]>up.st.big.d[j];
 const at=A.atr[i],px=A.c[i];let ex=L?Infinity:-Infinity;for(let q=i-20;q<=i;q++)ex=L?Math.min(ex,A.b[q].l):Math.max(ex,A.b[q].h);const sl=L?ex-0.35*at:ex+0.35*at;let risk=Math.abs(px-sl);if(risk/px<0.003){risk=px*0.003}
 const sl2=L?px-risk:px+risk,tp=L?px+1.2*risk:px-1.2*risk;return[{kind:'F',tf,long:L,id:`F-${tf}-${L?'L':'S'}`,i,T,entry:px,sl:sl2,tp,risk,rr:1.2,at,H:tf==='60'?48:96,name:`${NAME[tf]} 위 차트(${NAME[UP[tf]]}) 대파동 ${L?'상승':'하락'} 방향 · 지금 구조 기준 ${L?'롱':'숏'}`,tpLab:'손절폭의 1.2배'}]}
function quotaPlans(M,day0,tEnd,opt={}){const C=[];
 for(const tf of SET_TFS){const A=M[tf];if(!A||A.n<300)continue;let i0=lcIdx(A,day0,MS[tf])+1;if(i0<300)i0=300;
  for(let i=i0;i<A.n;i++){const T=A.b[i].t+MS[tf];if(T>tEnd)break;const cls=SHORT[tf]?'B':'A';
   for(const s of detectAt(M,tf,i))C.push({s,cls,kd:'D'});
   if(PTF[tf])for(const s of predictAt(M,tf,i))C.push({s,cls:'B',kd:'P'});
   if(Q20.tfs.indexOf(tf)>=0)for(const s of predict20At(M,tf,i))C.push({s,cls:'B',kd:'P'});
   if(MSH.tfs.indexOf(tf)>=0)for(const s of maShapeAt(M,tf,i))C.push({s,cls:'B',kd:'M'});
   for(const s of energyAt(M,tf,i))C.push({s,cls:SHORT[tf]?'B':'A',kd:'E'})}}
 const sc=x=>{const st=statOf(x.s.id);return st?st[2]:-0.1};C.sort((a,b)=>a.s.T-b.s.T||sc(b)-sc(a));
 const cnt={A:0,B:0},last={A:-1e15,B:-1e15},out=[],seen=new Set();
 for(const x of C){const s=x.s,T=s.T;const key=s.id+'@'+T;if(seen.has(key))continue;if(!passes(s.id))continue;/* 적중률 50% 미만은 절대 올리지 않음 */const e=(T-day0)/36e5;const g=grade(s);let tier=null,quota=false;
  if(g.ok&&(g.tier==='A'||opt.allowB!==false))tier=g.tier==='A'?'A':'B';
  else{const cls=x.cls;if(cls==='B'&&opt.allowB===false)continue;/* 단기봉 반전·지속은 성적표가 현재 목표 규칙 이전 값이라 보충에서 제외 */const req=cls==='B'?Math.min(QUOTA.B,Math.floor(QUOTA.B*(e+QUOTA.bLead)/24)):(e>=QUOTA.aAt?QUOTA.A:0);const score=sc(x);const floor=cls==='B'?QUOTA.floorB:QUOTA.floorA;
   if(cnt[cls]<req&&T-last[cls]>=QUOTA.gap&&(score>=floor||e>=QUOTA.force)){tier=cls;quota=true}}
  if(!tier)continue;seen.add(key);const A=M[s.tf];let o,fillT=null;
  if(s.kind==='P'){o=pOutcome(A,s);if(o.fj!=null)fillT=A.b[o.fj].t}else if(s.kind==='E')o=eOutcome(A,s);else o=outcome(A,s);
  cnt[tier]++;last[tier]=T;const st=statOf(s.id);
  out.push({tier,quota,kind:s.kind==='P'?'P':s.kind==='E'?'E':'D',id:s.id,key,s,tf:s.tf,long:s.long,T,entry:s.entry,sl:s.sl,tp:s.tp,tp1:s.tp1,rr:Math.abs(s.tp-s.entry)/Math.abs(s.entry-s.sl),name:s.name||label(s.id),tpLab:s.tpLab,st,hit:st?st[1]:null,R:st?st[2]:null,out:o.out,oR:o.R,fillT,
   fillBy:s.kind==='P'?T+s.wait*MS[s.tf]:null,expire:s.kind==='P'?(fillT?fillT+(s.H-1)*MS[s.tf]:T+(s.wait+s.H)*MS[s.tf]):T+((s.H||40)-2)*MS[s.tf]})}
  // 마지막 보충: 체크포인트(B 10·16·22·04시, A 15시)마다 그때까지 몫이 모자라면 바로 채운다
 for(const cls of['B','A']){const cks=cls==='B'?QUOTA.ckB:QUOTA.ckA;const tf=cls==='B'?QUOTA.fB:QUOTA.fA;const A=M[tf];if(!A)continue;
  cks.forEach((h,k)=>{const t0=day0+h*36e5;if(t0>tEnd)return;const need=k+1;let have=out.filter(p=>p.tier===cls&&p.T<=t0+MS[tf]).length;let i=Math.max(60,lcIdx(A,t0,MS[tf]));
   for(;i<A.n&&have<need;i++){const T=A.b[i].t+MS[tf];if(T>tEnd||T>day0+864e5)break;if(T<t0||out.some(p=>p.tier===cls&&Math.abs(p.T-T)<QUOTA.gap))continue;for(const s of forceAt(M,tf,i)){const o=outcome(A,s);have++;out.push({tier:cls,quota:true,force:true,kind:'D',id:s.id,key:s.id+'@'+T,s,tf,long:s.long,T,entry:s.entry,sl:s.sl,tp:s.tp,rr:1.2,name:s.name,tpLab:s.tpLab,st:null,hit:null,R:null,out:o.out,oR:o.R,fillT:null,fillBy:null,expire:T+(s.H-2)*MS[tf]})}}})}
 return out.sort((a,b)=>a.T-b.T)}

/* 이평 변곡 반등(V): 큰 흐름이 반대여도, 중파동 쌍바닥(쌍봉)이 완성되고 5이평이 꺾일 때 단기 반등을 노린다.
   진입 10이평 눌림, 손절 중파동 패턴 저점(고점) 너머 0.35 ATR, 익절 20이평 → 60이평(책의 중파동 도달 범위) */
const VT={tfs:['60','120','240'],lb:3};
function vturnAt(M,tf,i){const A=M[tf];if(!A||i<260||VT.tfs.indexOf(tf)<0)return[];const out=[];
 for(const L of[true,false]){const mid=A.st.mid,sm=A.st.small;if(!(L?mid.k[i]>mid.d[i]:mid.k[i]<mid.d[i]))continue;const wm=waveState(view(A,i),'mid',i,L);if(!(wm.n>=2)||!isFinite(wm.lowPx))continue;
  const ws=waveState(view(A,i),'small',i,L);if(!(ws.n>=2||(L?sm.k[i]>sm.d[i]:sm.k[i]<sm.d[i])))continue;
  const m5=A.ma[5],m10=A.ma[10];const s0=m5[i]-m5[i-1];let turn=-1;for(let q=i;q>i-VT.lb;q--){const a=m5[q]-m5[q-1],b=m5[q-1]-m5[q-2];if(L?(a>0&&b<=0):(a<0&&b>=0)){turn=q;break}}if(turn<0)continue;if(!(L?s0>0:s0<0))continue;
  if(!(L?m10[i]>=m10[i-1]-Math.abs(m10[i-1])*0.0005:m10[i]<=m10[i-1]+Math.abs(m10[i-1])*0.0005))continue;
  const px=A.c[i],at=A.atr[i];const entry=(L?px>m10[i]:px<m10[i])?m10[i]:px;const sl=L?wm.lowPx-0.35*at:wm.lowPx+0.35*at;const risk=Math.abs(entry-sl);if(!(risk>0)||risk/entry<0.003||(L?sl>=entry:sl<=entry))continue;
  const tg=[20,60,120].map(p=>({p,v:A.ma[p][i]})).filter(x=>isFinite(x.v)&&(L?x.v>entry:x.v<entry));if(!tg.length)continue;let t1=tg[0];if(Math.abs(t1.v-entry)<risk&&tg[1])t1=tg[1];if(Math.abs(t1.v-entry)<risk)continue;const t2=tg.find(x=>x.p>t1.p);
  const T=A.b[i].t+MS[tf];out.push({kind:'V',tf,long:L,id:`V-${tf}-${L?'L':'S'}`,i,T,turnT:A.b[turn].t+MS[tf],entry,sl,tp:t1.v,tp2:t2?t2.v:null,tpLab:`${t1.p}이평${t2?' → '+t2.p+'이평':''}`,risk,rr:Math.abs(t1.v-entry)/risk,at,H:40,pat:wm.txt,spat:ws.txt,limit:entry!==px,name:`${NAME[tf]} 이평 변곡 ${L?'반등 롱':'반락 숏'} (중파동 ${wm.txt})`});break}return out}

/* 최종 판단: 최근 마감봉에서 발생했고 아직 유효한 셋업 중 통과한 것 */
function decide(M,opt={}){const now=opt.now||Date.now();const live=[],ref=[];const lb=opt.lookback||2;
 for(const tf of SET_TFS){const A=M[tf];if(!A||A.n<270)continue;const n=A.n;
  for(let i=n-1;i>=n-1-lb;i--){for(const s of detectAt(M,tf,i)){const o=outcome(A,s);if(o.out!=='open')continue;// 이미 끝난 셋업 제외
    const px=A.c[n-1];const moved=(s.long?px-s.entry:s.entry-px)/s.at;if(moved>0.6){s.missed=true}
    const g=grade(s);if(g.ok&&g.tier==='B'&&opt.allowB===false){g.ok=false;g.why='단타 신호 꺼짐(작전만 보기)'}s.g=g;s.ev=evidence(M,s);s.age=n-1-i;(g.ok&&!s.missed?live:ref).push(s)}}}
 for(const tf in PTF){const A=M[tf];if(!A||A.n<300)continue;const n=A.n;for(let i=n-1;i>=n-1-Math.max(lb,PK.wait);i--){for(const s of predictAt(M,tf,i)){const o=pOutcome(A,s);if(o.out!=='wait')continue;const g=grade(s);if(g.ok&&opt.allowB===false){g.ok=false;g.why='단타 신호 꺼짐(작전만 보기)'}s.g=g;s.ev=pEvidence(M,s);s.age=n-1-i;(g.ok?live:ref).push(s)}}}
 const pend=[];for(const tf of SET_TFS)if(M[tf]&&M[tf].n>=270)pend.push(...pendingAt(M,tf));
 const pr=s=>(s.g.tier==='A'?10:0)+(s.g&&s.g.st?s.g.st[1]*Math.max(0,s.g.st[2]+0.5):0);live.sort((a,b)=>pr(b)-pr(a)||SET_TFS.indexOf(b.tf)-SET_TFS.indexOf(a.tf));
 let best=live[0]||null;let mode=best?(best.long?'long':'short'):'wait';
 if(best){const rival=live.find(x=>x.long!==best.long&&x.g.tier===best.g.tier);if(rival){mode='wait';best=null}}
 return{mode,best,live,ref,pend,bf:battlefield(M)}}

/* 오늘의 관점: from 이후 마감된 봉에서 통과한 셋업 전부(결과 포함) */
function viewsSince(M,from,opt={}){const out=[];for(const tf of SET_TFS){const A=M[tf];if(!A||A.n<270)continue;for(let i=Math.max(260,A.n-400);i<A.n;i++){if(A.b[i].t+MS[tf]<from)continue;for(const s of detectAt(M,tf,i)){const g=grade(s);if(!g.ok)continue;if(g.tier==='B'&&opt.allowB===false)continue;const o=outcome(A,s);out.push({id:s.id,tf,long:s.long,T:s.T,entry:s.entry,sl:s.sl,tp:s.tp,tier:g.tier,hit:g.st[1],R:g.st[2],out:o.out,oR:o.R})}}}for(const tf in PTF){const A=M[tf];if(!A||A.n<300)continue;for(let i=Math.max(300,A.n-400);i<A.n;i++){if(A.b[i].t+MS[tf]<from)continue;for(const s of predictAt(M,tf,i)){const g=grade(s);if(!g.ok||opt.allowB===false)continue;const o=pOutcome(A,s);out.push({id:s.id,tf,long:s.long,T:s.T,entry:s.entry,sl:s.sl,tp:s.tp,tier:'B',hit:g.st[1],R:g.st[2],rr:s.rr,out:o.out,oR:o.R})}}}return out.sort((a,b)=>a.T-b.T)}
/* 계획(문제2·7): 한 번 낸 계획은 손절·목표·시간 만료 전까지 유지, 끝난 뒤 쉬는 시간 */
function newPlan(s){if(s.kind==='P')return{tier:'B',kind:'P',id:s.id+'@'+s.T,setup:s.id,name:s.name,tf:s.tf,long:s.long,T:s.T,entry:s.entry,sl:s.sl,tp:s.tp,tpLab:s.tpLab,rr:s.rr,st:s.g&&s.g.st,H:s.H,fillBy:s.T+s.wait*MS[s.tf],expire:s.T+(s.wait+s.H)*MS[s.tf],state:'wait'};return{tier:(s.g&&s.g.tier)||'A',id:s.id+'@'+s.T,setup:s.id,name:s.name,tf:s.tf,long:s.long,T:s.T,entry:s.entry,sl:s.sl,tp:s.tp,tpLab:s.tpLab,rr:s.rr,st:s.g&&s.g.st,expire:s.T+(s.H-2)*MS[s.tf],state:'open'}}
function stepPlan(P,bar){if(P&&P.state==='wait'){const L=P.long;if(bar.t>=P.fillBy){P.state='closed';P.out='cancel';P.R=0;P.closeT=bar.t;return'cancel'}if(L?bar.h>=P.tp:bar.l<=P.tp){P.state='closed';P.out='cancel';P.R=0;P.closeT=bar.t;return'cancel'}
  if(L?bar.l<=P.entry:bar.h>=P.entry){P.state='open';P.filledT=bar.t;P.expire=bar.t+(P.H-1)*MS[P.tf];const fee=FEE*P.entry/Math.abs(P.entry-P.sl);if(L?bar.l<=P.sl:bar.h>=P.sl){P.state='closed';P.out='sl';P.R=-1-fee;P.closeT=bar.t;return'sl'}return'fill'}return null}
 if(!P||P.state!=='open')return null;const L=P.long;const fee=FEE*P.entry/Math.abs(P.entry-P.sl);if(L?bar.l<=P.sl:bar.h>=P.sl){P.state='closed';P.out='sl';P.R=-1-fee;P.closeT=bar.t;return'sl'}
 if(L?bar.h>=P.tp:bar.l<=P.tp){P.state='closed';P.out='tp';P.R=P.rr-fee;P.closeT=bar.t;return'tp'}if(bar.t>=P.expire){P.state='closed';P.out='time';P.R=(L?bar.c-P.entry:P.entry-bar.c)/Math.abs(P.entry-P.sl)-fee;P.closeT=bar.t;return'time'}return null}
function cooldownAfter(P){if(P.out==='cancel')return P.closeT;return P.closeT+(P.out==='sl'?3:1)*MS[P.tf]}

/* 바 배열 → 상위 시간봉 묶기 */
function resample(b,ms){const out=[];let cur=null;for(const x of b){const t=Math.floor(x.t/ms)*ms;if(!cur||cur.t!==t){cur={t,o:x.o,h:x.h,l:x.l,c:x.c,v:x.v};out.push(cur)}else{if(x.h>cur.h)cur.h=x.h;if(x.l<cur.l)cur.l=x.l;cur.c=x.c;cur.v+=x.v}}return out}

function label(id){const[k,tf,d,tag]=id.split('-');const L=d==='L';if(k==='Q')return`${NAME[tf]} ${L?'정배열 눌림':'역배열 반등'} → 20이평 ${L?'롱':'숏'} 지정가 (60이평 자리가 무효일 만큼 추세가 강할 때 · 손절 60이평 너머 · 목표 손절폭의 ${Q20.tk}배)`;if(k==='E')return`${NAME[tf]} 대파동 깔끔한 천장 완성 → 60이평 숏 (정확도 우선 · 손절 패턴 고점 너머 0.6 ATR)`;if(k==='M')return`${NAME[tf]} 대파동 ${L?'바닥':'천장'} 패턴 완성 → 중파동 2파를 기다리지 않고 20이평 ${L?'상향':'하향'} 꺾임에 ${L?'롱':'숏'} (손절 패턴 ${L?'저점':'고점'} 너머 0.6 ATR · 목표 60이평)`;if(k==='F')return`${NAME[tf]} 위 차트 대파동 방향 · 지금 구조 기준 ${L?'롱':'숏'} (최근 20봉 ${L?'저점':'고점'} 너머 손절 · 목표 손절폭의 1.2배)`;if(k==='P')return`${NAME[tf]} ${L?'정배열 눌림':'역배열 반등'} → 60이평 ${L?'롱':'숏'} 지정가 (예측 진입 · 손절 120이평 너머 · 목표 손절폭의 ${PK.tk}배)`;const base={R1:`대파동 ${L?'바닥':'천장'} → 중파동 2파 끝`,R2:`중파동 ${L?'바닥':'천장'} → 소파동 2파 끝`,C1:`${L?'정배열 눌림':'역배열 반등'} · 중파동 교차`,C2:`${L?'정배열 눌림':'역배열 반등'} · 소파동 교차`,C3:`${L?'정배열':'역배열'} 20~60이평 사이 · 소파동 ${L?'저점상승 쌍바닥':'고점하락 쌍봉'}`,C4:`${L?'정배열':'역배열'} 20~60이평 사이 · 중파동 ${L?'쌍바닥':'쌍봉'}`}[k];
 const tg=SHORT[tf]&&tag?`${tag[0]==='B'?'위 차트 대파동 같은 방향':'위 차트 대파동 아직 반대'} · ${tag[1]==='A'?'위 차트 반대 배열 뚜렷':tag[1]==='N'?'위 차트 반대 배열 약함':tag[1]==='s'?'20이평 '+(L?'상승':'하락')+' 중':'20이평 기울기 반대'}`:({dA:`일봉 ${L?'역배열':'정배열'}일 때`,dN:`일봉 ${L?'역배열':'정배열'} 아닐 때`})[tag]||(tag&&tag.length===2?`20이평 ${tag[0]==='s'?(L?'상승':'하락')+' 중':'기울기 반대'} · ${tag[1]==='F'?'240까지 전체 '+(L?'정배열':'역배열'):'부분 '+(L?'정배열':'역배열')}`:'');return`${NAME[tf]} ${base} ${L?'롱':'숏'}`+(tg?` (${tg})`:'')}
function fmt(x){return isFinite(x)?Math.round(x).toLocaleString('en-US'):'-'}
function view(A,i){const o=Object.create(A);o.n=i+1;return o}
/* 타임프레임 연계분석(책 원문 순서): 배열 진단 → 힘의 근원(어느 TF·파동·패턴)을 찾아 그 TF를 기준 차트로 → 파동 짝(큰 TF 소파동 = 작은 TF 대파동) → 판정 → 도달 범위 → 힘의 소멸 → 10분 타점. TF 역할은 고정하지 않는다(사용자 실행 세트 1D-4H-1H-10분) */
/* TF 사다리(사용자 지시 2026-12-20): 1W → 3D → 2D → 1D → 12H → 6H → 4H → 2H → 1H → 30분 → 10분. 있는 TF만 쓴다.
   LINK_DOWN = 한 차트 아래(이 TF 소파동 ≈ 그 TF 대파동, 책 4장·원문 정리본 2절: 1D 소 = 6H 대, 6H 소 = 2H 대, 가상자산 맥 2H-6H-1D-2D-1W) */
const LINK_TF=['W','3D','2D','D','720','360','240','120','60','30','10'],LINK_ROLE={};
const LINK_DOWN={W:'2D','3D':'720','2D':'720',D:'360','720':'120','360':'120','240':'60','120':'30','60':'10','30':null,'10':null},LINK_DOWN_ALT={D:'240'};
function wdir(A,w,i){const s=A.st[w],k=s.k[i],d=s.d[i],k1=s.k[i-1];if(!isFinite(k)||!isFinite(d))return{v:0,k:null,txt:'–'};
 const v=k>d&&k>=k1?1:k<d&&k<=k1?-1:k>k1?0.5:k<k1?-0.5:0;const z=k>=80?'과매수':k<=20?'과매도':'';
 const txt=v===1?'상승':v===-1?'하락':v>0?'상승 전환 시도':v<0?'하락 전환 시도':'정체';return{v,k:+k.toFixed(0),d:+d.toFixed(0),txt:txt+(z?` (${z})`:'')}}
function wpat(A,i){/* 형성 중·막 확정된 바닥/천장 패턴(대→중 순으로 하나) */
 for(const w of ['big','mid'])for(const L of [true,false]){let s;try{s=waveState(A,w,i,L)}catch(e){continue}if(!s||s.n<2)continue;
  const nm=patName(L,s,A,w,i);const W=w==='big'?'대파동':'중파동';
  if(s.open&&s.turning)return{long:L,w,txt:`${W} ${nm} 형성 중`,forming:true};
  if(!s.open&&s.age<=3)return{long:L,w,txt:`${W} ${nm} 확정`,forming:false}}
 return null}
function linkRow(A,tf){if(!A||A.n<80)return null;const i=A.n-1;const big=wdir(A,'big',i),mid=wdir(A,'mid',i),sm=wdir(A,'small',i);const x40=A.st.w40?wdir(A,'w40',i):{v:0,k:null,txt:'–'},x80=A.st.w80?wdir(A,'w80',i):{v:0,k:null,txt:'–'};
 const m20=A.ma[20][i],m20b=A.ma[20][i-3],c=A.c[i];const ma=isFinite(m20)&&isFinite(m20b)?(m20>m20b?1:m20<m20b?-1:0):0;
 const sc=2*Math.sign(big.v)+Math.sign(mid.v)+ma+(isFinite(m20)?(c>m20?0.5:-0.5):0)+0.5*Math.sign(x40.v)+0.5*Math.sign(x80.v);
 const flow=sc>=2?'상승':sc<=-2?'하락':'혼조';const ph=(()=>{try{return phaseAt(A,i)}catch(e){return null}})();
 return{tf,name:NAME[tf]||tf,role:LINK_ROLE[tf]||'',big,mid,small:sm,x40,x80,ma20:ma,above20:isFinite(m20)?c>m20:null,sc,flow,dir:sc>=2?1:sc<=-2?-1:0,pat:wpat(A,i),phase:ph&&ph.ph}}
/* 타임프레임 연계(책 원문 기준): ① 힘의 근원(어느 TF·어느 파동·어떤 패턴)을 찾아 기준 차트로 삼고 ② 큰 TF 소파동 = 작은 TF 대파동으로 짝을 맞추고
   ③ 한 단계 작은 스토의 반대 패턴 = 힘의 소멸 ④ 패턴 크기별 도달 이평(소 10~20·중 20~60·대 60~120)을 반 차트 위 중파동으로 좁히고
   ⑤ 상위 힘이 초입이면 하위 역행은 눌림(반등), 이미 진행됐으면 상위를 끌어낼 수 있음 ⑥ 큰 힘 방향으로만, 한 차트 아래(단타 10분)에서 타점 */
const LINK_HALF={'10':'30','30':'60','60':'120','120':'240','240':'720','360':'720','720':'D','D':'2D','2D':'3D','3D':null,W:null},WNM={big:'대파동',mid:'중파동',small:'소파동'},WNEXT={big:'mid',mid:'small'};
const REACH={small:[10,20],mid:[20,60],big:[60,120]},AGE_MAX={big:60,mid:30},EARLY={big:12,mid:6};
/* 독수리(책 249~253쪽): 세 번째 바닥이 봉우리·바닥 모두 낮아진 날개 모양이면서 한 단계 위 파동(소→중, 중→대)이 같은 방향 쌍바닥을 만들 때만. 아니면 '쓰리바닥(3번째 낮음)'. 역독수리는 거울 */
function eagleOk(A,w,i,L){const up=w==='small'?'mid':w==='mid'?'big':null;if(!up||!A)return false;try{return waveState(A,up,i,L).n>=2}catch(e){return false}}
function patName(L,s,A,w,i){const eg=s.triple&&s.eagle&&eagleOk(A,w,i,L);return L?(s.triple?(eg?'독수리':s.eagle?'쓰리바닥(3번째 낮음)':'쓰리바닥'):'쌍바닥'):(s.triple?(eg?'역독수리':s.eagle?'쓰리봉(3번째 높음)':'쓰리봉'):'쌍봉')}
function originsAt(A,tf){/* 근원 후보: 대·중파동의 깔끔한(또는 다이버전스·쓰리) 쌍바닥/쌍봉, 확정됐거나 형성 중 */const i=A.n-1,out=[];
 for(const w of ['big','mid'])for(const L of [true,false]){let s;try{s=waveState(A,w,i,L)}catch(e){continue}if(!s||s.n<2)continue;if(!(s.clean||s.triple||s.div||s.grade&&s.grade<=4))continue;
  /* 잔물결을 합친 실제 바닥(봉우리)이 2개 이상일 때만 근원으로 인정(2026-12-18: 잔물결·안 돌아선 구간을 바닥으로 센 오판 수정) */let RX=[];try{RX=realExt(A,w,i,L).filter(x=>!x.open)}catch(e){}if(RX.length<2)continue;
  const last=s.base[s.n-1];const age=s.open?0:i-last.e;const amx=Math.min(AGE_MAX[w],MS[tf]?Math.floor((w==='big'?60:30)*864e5/MS[tf]):AGE_MAX[w]);if(age>amx)continue;if(s.open&&!s.turning)continue;
  const moved=L?A.c[i]>last.px:A.c[i]<last.px;if(!moved)continue;
  out.push({tf,w,L,s,name:patName(L,s,A,w,i),div:!!s.div,open:!!s.open,age,end:s.open?i:last.e,px:last.px})}
 return out}
function tfLink(M){const LAD=LINK_TF.filter(t=>M[t]);const R={};for(const tf of LINK_TF)R[tf]=linkRow(M[tf],tf);const rows=LINK_TF.map(t=>R[t]).filter(Boolean);
 if(LAD.length<3)return{rows,dir:0,state:'none',head:'데이터가 부족합니다.',steps:[],rel:''};
 const steps=[],skip=[];const rk={};LINK_TF.forEach((t,j)=>rk[t]=LINK_TF.length-j);const wk={big:2,mid:1};
 /* 1. 배열 진단 + 힘의 근원: 작은 TF → 큰 TF로 올라가며 찾고, 큰 TF의 힘을 우선 */
 let C=[];for(const tf of LAD){const A=M[tf],ar=arrangement(A,A.n-1);if(ar.up<3&&ar.dn<3){skip.push(NAME[tf]);continue}C=C.concat(originsAt(A,tf).map(o=>({...o,ar})))}
 C.sort((a,b)=>rk[b.tf]-rk[a.tf]||wk[b.w]-wk[a.w]||(b.div-a.div)||(a.age-b.age));const O=C[0];
 if(skip.length)steps.push(`배열 혼조라 근원 분석에서 뺀 TF: ${skip.join('·')}`);
 if(!O){steps.unshift(`힘의 근원: ${LAD.map(t=>NAME[t]||t).join('·')} 어디에도 깔끔한 쌍바닥·쌍봉·다이버전스가 없습니다`);return{rows,dir:0,state:'none',head:'힘의 근원이 뚜렷하지 않음 — 진입 금지(관망)',steps,rel:''}}
 rows.forEach(r=>{r.role=r.tf===O.tf?'기준 차트(힘의 근원)':rk[r.tf]>rk[O.tf]?'위 차트':'아래 차트'});
 const L=O.L,A=M[O.tf],i=A.n-1,nm=NAME[O.tf],up=L?'상승':'하락';
 steps.unshift(`힘의 근원: ${nm} ${WNM[O.w]} ${O.name}${O.div?'·다이버전스':''} (${O.open?'형성 중':O.age+'봉 전 확정'}) → ${up} 힘 · 기준 차트 ${nm} (${O.ar.txt})`);
 /* 2. 한 TF 안 연계: 대파동 두 번째 바닥 자리에서 중·소파동 바닥도 완성됐는지 */
 if(O.w==='big'){const ok=['mid','small'].map(w=>{try{const s=waveState(A,w,i,L);return s.n>=2?`${WNM[w]} ${patName(L,s,A,w,i)}`:null}catch(e){return null}});steps.push(`${nm} 안 연계: ${ok.filter(Boolean).length?ok.filter(Boolean).join('·')+' 함께 완성 ✓':`중·소파동 ${L?'바닥':'천장'} 패턴 미완성 — 힘이 약할 수 있음`}`)}
 /* 3. 파동 짝: 큰 TF 소파동 = 한 단계 작은 TF 대파동 */
 const PR=LAD.map(u=>[u,M[LINK_DOWN[u]]?LINK_DOWN[u]:M[LINK_DOWN_ALT[u]]?LINK_DOWN_ALT[u]:null]).filter(x=>x[1]);const pairs=[];for(const [pu,pd] of PR){const U=M[pu],D2=M[pd];if(!U||!D2)continue;const us=wdir(U,'small',U.n-1),db=wdir(D2,'big',D2.n-1);let p=null;try{for(const LL of [true,false]){const s=waveState(D2,'big',D2.n-1,LL);if(s.n>=2&&(s.open?s.turning:s.age<=3)){p=`${patName(LL,s,D2,'big',D2.n-1)}${s.open?' 형성 중':' 확정'}`;break}}}catch(e){}
  const same=Math.sign(us.v)===Math.sign(db.v)&&us.v!==0;pairs.push({u:pu,d:pd,same,txt:`${NAME[pu]} 소파동 ${us.txt.replace(/ \(.*\)/,'')} ↔ ${NAME[pd]} 대파동 ${db.txt.replace(/ \(.*\)/,'')}${p?` · ${p}`:''} → ${same?'맞물림':'엇갈림'}`})}
 const rel=pairs.map(p=>p.txt).join(' / ');const near=pairs.filter(p=>p.u===O.tf||p.d===O.tf);near.forEach(p=>steps.push('파동 짝: '+p.txt));
 /* 4. 판정: 한 차트 아래가 상위 힘을 따르는지, 눌림·반등인지, 상위를 돌릴 만한지 */
 const li=LAD.indexOf(O.tf),loK=M[LINK_DOWN[O.tf]]?LINK_DOWN[O.tf]:M[LINK_DOWN_ALT[O.tf]]?LINK_DOWN_ALT[O.tf]:LAD[li+1],lo=loK?M[loK]:null,loN=lo?NAME[loK]:'';let block=false,judge='';
 if(lo){const j=lo.n-1,lb=wdir(lo,'big',j);let counter=null;try{const s=waveState(lo,'mid',j,!L);if(s.n>=2&&(s.open?s.turning:s.age<=6))counter=`${loN} 중파동 ${patName(!L,s,lo,'mid',j)}`}catch(e){}
  const early=O.open||O.age<=EARLY[O.w];
  if(counter&&!early){block=true;judge=`${counter} — 상위 ${up} 힘을 돌릴 수 있는 반대 패턴, 위아래가 맞물리지 않아 진입 금지`}
  else if(Math.sign(lb.v)===(L?1:-1))judge=`${loN} 대파동도 ${up} 쪽 — 순방향 진행`;
  else if(early)judge=`${nm} 힘이 초입 — ${loN}의 ${L?'하락은 눌림(20이평 1차·60이평 2차 매수)':'상승은 반등(20이평 1차·60이평 2차 매도)'}`;
  else judge=`${nm} 힘이 이미 한 번 진행 — ${loN} ${L?'하락':'상승'}이 상위를 끌고 갈 수 있음. ${loN} 중파동 ${L?'쌍봉':'쌍바닥'}이 나오면 전환 경계`;
  steps.push('판정: '+judge)}
 /* 5. 도달 범위: 패턴 크기별 이평, 반 차트 위 중파동 방향으로 좁힘 */
 /* 배열과 반대 방향 패턴(역배열 속 바닥·정배열 속 천장)은 반등·눌림이라 도달 범위를 한 단계 줄인다 */const ctr=L?O.ar.dn>=3:O.ar.up>=3;const [r1,r2]=ctr?(O.w==='big'?REACH.mid:REACH.small):REACH[O.w];const m1=A.ma[r1]&&A.ma[r1][i],m2=A.ma[r2]&&A.ma[r2][i];const hk=LINK_HALF[O.tf],H=hk&&M[hk];let pick='';
 if(H){const hm=wdir(H,'mid',H.n-1);pick=Math.sign(hm.v)===(L?1:-1)?` · ${NAME[hk]} 중파동이 같은 방향이라 ${r2}이평까지 열어 둠`:` · ${NAME[hk]} 중파동이 반대라 ${r1}이평까지만`}
 const reach={lo:r1,hi:r2,p1:m1,p2:m2};steps.push(`도달 범위: ${nm} ${r1}~${r2}이평 (${fmt(m1,0)} ~ ${fmt(m2,0)})${ctr?` · ${O.ar.txt} 속 ${L?'바닥이라 반등':'천장이라 눌림'} — 범위 한 단계 축소`:''}${pick}${O.tf==='D'?' · 1D 10이평 = 4H 60이평 = 1H 240이평':O.tf==='240'?' · 4H 20이평 = 1H 80이평':''}`);
 /* 6. 힘의 소멸: 한 단계 작은 스토의 반대 패턴 */
 const wn=WNEXT[O.w];let done=false,ex='';if(wn){try{const s=waveState(A,wn,i,!L);const last=s.base[s.n-1];if(s.n>=2&&last&&last.s>O.end){done=true;ex=`${nm} ${WNM[wn]} ${patName(!L,s,A,wn,i)}${s.open?' 형성 중':' 확정'} — ${up} 힘 소멸, 익절·시나리오 종료`}}catch(e){}
  if(!ex)ex=`${nm} ${WNM[wn]} ${L?'쌍봉':'쌍바닥'}이 나오는 자리 = 힘의 소멸(익절·시나리오 끝)`}steps.push('힘의 소멸: '+ex);
 /* 7. 타점: 큰 힘 방향으로만, 한 차트 아래 → 10분 */
 const m10=M['10'];let state='wait',t10='';if(m10){const p=wpat(m10,m10.n-1);const big=wdir(m10,'big',m10.n-1),mid=wdir(m10,'mid',m10.n-1);const k10=big.k;
  const turnWith=L?big.v>0||mid.v>0&&big.v>=0:big.v<0||mid.v<0&&big.v<=0;const stretched=L?k10>=80:k10<=20;
  if(p&&p.long===L&&!(p.w==='mid'&&(L?big.v<=-1:big.v>=1))){state='go';t10=`10분 ${p.txt} — ${L?'롱':'숏'} 타점, 손절은 그 ${L?'바닥':'천장'} 너머`}
  else if(turnWith&&stretched){state='late';t10=`10분 대파동 이미 ${L?'과매수':'과매도'}(K ${k10}) — 추격 금지`}
  else if(turnWith){state='go';t10=`10분 대파동 ${big.txt} — ${up} 방향 동조`}
  else{state='wait';t10=`10분 ${big.txt} — 아직 반대, 10분 ${L?'바닥':'천장'} 패턴 대기`}}
 steps.push(`타점(10분): ${t10} · 목표는 ${nm} 힘 범위까지만(시간 개념을 섞지 않음)`);
 if(block)state='block';if(done)state='done';
 const sd=L?'롱':'숏';const head=state==='done'?`${nm} ${up} 힘 소멸 — 시나리오 종료, 새 근원 대기`:state==='block'?`${nm} ${up} 근원이지만 아래 TF 반대 패턴 — 진입 금지`:
  `${nm} ${WNM[O.w]} ${O.name} → ${sd}${ctr?(L?' (역배열 속 반등)':' (정배열 속 눌림)'):''} · 목표 ${r1}~${r2}이평 · ${state==='go'?'10분 타점':state==='late'?'추격 금지':'10분 대기'}`;
 return{rows,dir:state==='done'?0:(L?1:-1),bigDir:L?1:-1,state,head,steps,rel,origin:{tf:O.tf,name:nm,wave:WNM[O.w],pattern:O.name,div:O.div,open:O.open,age:O.age},base:O.tf,pairs,judge,reach,exhaust:ex,exhausted:done,t10}}

/* 단기 매수 기회(10분 기준, 2026-12-18 공부 반영): 메인 방향은 1H 대파동이 정하고, 10분 바닥 패턴은 반등 크기·타이밍에만 쓴다.
   - 1H 대파동 상승(순방향): 10분 중·소파동 저점 상승 바닥 패턴 확정(골든크로스 3봉 이내) → 최소 도달범위 이평까지
   - 1H 대파동 하락(반등): 하락 3파 끝 신호(대량 장대음봉 + 아래꼬리, 8봉 이내) + 10분 소·중파동 바닥 패턴 확정일 때만,
     목표는 10이평~40이평(반등 크기 제한), 60이평이 막 꺾인 직후(12봉 이내)의 첫 다이버전스 바닥은 거른다
   손절 = 패턴 저점(꼬리) 아래 0.1ATR, 손절폭 0.2% 미만(수수료에 먹힘)·1.0% 초과(단타로 멂)는 제외, 손익비 1.2 미만 제외 */
function scalpLong(M){const A=M['10'],H=M['60'];if(!A||!H||A.n<260)return null;const i=A.n-1,c=A.c[i],at=A.atr[i];const hb=wdir(H,'big',H.n-1),hs=wdir(H,'small',H.n-1);
 const mode=hb.v>0?'trend':'rebound';const why=[];why.push(`1H 대파동 ${hb.txt} (K ${hb.k} / D ${hb.d}) → ${mode==='trend'?'순방향 롱(눌림 매수)':'롱은 반등만, 목표 10~40이평'}`);
 /* 10분 바닥 패턴: 최근 3봉 안에 골든크로스로 확정된 소·중파동 바닥(완성 바닥 2개 이상) */
 let pat=null;for(const w of ['mid','small']){const st=A.st[w];let x=-1;for(let j=i;j>=i-2;j--){if(st.k[j]>st.d[j]&&st.k[j-1]<=st.d[j-1]){x=j;break}}if(x<0)continue;
  const R=realExt(A,w,i,true).filter(q=>!q.open);if(R.length<2)continue;const b2=R[R.length-1],b1=R[R.length-2];if(b2.e<x-3)continue;
  pat={w,b1,b2,up:b2.ext>b1.ext+2,flat:Math.abs(b2.ext-b1.ext)<=2,n:R.length>=3?3:2};break}
 /* 하락 3파 끝: 대량(거래량 3배 이상) 음봉 + 이후 아래꼬리(몸통보다 긴 꼬리) 봉, 8봉 이내 */
 let w3=null;for(let j=i;j>=i-8;j--){const b=A.b[j];if(A.rv[j]>=3&&b.c<b.o&&(b.o-b.c)>=1.2*at){for(let q=j;q<=Math.min(i,j+3);q++){const z=A.b[q];const tail=Math.min(z.o,z.c)-z.l,body=Math.abs(z.c-z.o);if(tail>=Math.max(body,0.4*at)){w3={j,q,low:Math.min(...A.b.slice(j,q+1).map(x=>x.l))};break}}if(w3)break}}
 /* 60이평 꺾인 직후 */let turned60=-1;for(let j=i;j>=i-12;j--){const m=A.ma[60];if(m[j]<m[j-1]&&m[j-1]>=m[j-2]){turned60=j;break}}
 const name=pat?`10분 ${WNM[pat.w]} ${pat.n>=3?'쓰리바닥':'쌍바닥'}(${pat.up?'저점 상승':pat.flat?'비슷':'저점 하락'})`:'';
 const wait=(t)=>({state:'wait',mode,head:t,why,hb,hs});
 if(!pat){why.push('10분 소·중파동 바닥 패턴 확정 없음');const Z=(nearZones(A,i,1).dn||[])[0];return wait(mode==='trend'?`대기 — 10분 소·중파동 바닥 패턴(골든크로스)을 기다립니다${Z?` · 지지 구간 ${fmt(Z.lo)}~${fmt(Z.hi)}`:''}`:`대기 — 1H 대파동 하락 중, 하락 3파 끝(대량 장대음봉+아래꼬리)과 10분 바닥 패턴이 함께 나올 때만${Z?` · 지켜볼 지지 구간 ${fmt(Z.lo)}~${fmt(Z.hi)}`:''}`)}
 why.push(`${name} 골든크로스 확정`);
 if(mode==='trend'&&!pat.up&&!pat.flat){why.push('순방향인데 저점 하락 바닥 — 약함');return wait('대기 — 저점 하락 바닥이라 다음 저점 상승 바닥을 기다립니다')}
 if(mode==='rebound'){if(!w3){why.push('하락 3파 끝 신호(대량 장대음봉+아래꼬리) 없음');return wait('대기 — 1H 대파동 하락 중이라 하락 3파 끝 신호 없이는 롱 금지')}
  why.push(`하락 3파 끝: 거래량 ${A.rv[w3.j].toFixed(1)}배 장대음봉 + 아래꼬리(저점 ${fmt(w3.low)})`);
  if(turned60>=0&&pat.b2.e>=turned60-2&&pat.up&&!w3){why.push('60이평이 막 꺾인 직후의 다이버전스 바닥 — 거름');return wait('대기 — 역배열 진입 직후 다이버전스 바닥은 거릅니다')}}
 const low=Math.min(pat.b2.px,w3?w3.low:Infinity);const sl=low-0.1*at;const risk=c-sl,rp=risk/c*100;
 const lst=mode==='trend'?(pat.w==='mid'?[20,40,60]:[10,20,40]):[10,20,40];/* 목표는 패턴 크기 범위 안의 이평까지만(멀리 있는 큰 이평으로 건너뛰지 않음) */let tp=null,tpMa=null;for(const p of lst){const v=A.ma[p][i];if(isFinite(v)&&v>c+0.3*at){tp=v;tpMa=p;break}}
 if(!tp){why.push('위쪽에 목표 이평이 가까이 없음');return wait('대기 — 목표 이평이 현재가 바로 위에 없습니다')}
 const rr=(tp-c)/risk;if(rp<0.2||rp>1.0||rr<1.2){why.push(`손절폭 ${rp.toFixed(2)}% · 손익비 ${rr.toFixed(2)} — 기준(0.2~1.0%, 1.2 이상) 밖`);return wait('대기 — 손절폭·손익비가 기준 밖입니다')}
 return{state:'go',mode,head:`매수 관찰 신호 — ${name}${mode==='rebound'?' (반등)':''}`,entry:c,sl,tp,tpMa,rr,riskPct:rp,why,hb,hs,w:pat.w}}

/* 교차 확인: USDT.D(테더 도미넌스)는 BTC와 반대로 움직이고(디커플링), ETH·SOL은 BTC보다 먼저 패턴을 보여 주는 경우가 많다.
   USDT.D 근사 = 주요 코인(BTC·ETH·SOL) 시총 가중 지수의 역수. 스테이블코인 발행량 변화는 담지 못하므로 실제 USDT.D 차트로 함께 확인한다. */
function domProxy(list,scale){/* list: [{b:bars,w:weight}] 같은 시간봉. 시각이 모두 있는 봉만 사용 */
 const maps=list.map(x=>{const m=new Map();for(const b of x.b)m.set(b.t,b);return m});const base=list[0].b.map(b=>b.t).filter(t=>maps.every(m=>m.has(t)));if(base.length<80)return[];
 const t0=base[0],r0=maps.map(m=>m.get(t0).c);const out=[];
 for(const t of base){let C=0,H=0,L=0,O=0,V=0;maps.forEach((m,i)=>{const b=m.get(t),w=list[i].w/r0[i];C+=w*b.c;H+=w*b.h;L+=w*b.l;O+=w*b.o;V+=b.v*b.c/r0[i]});out.push({t,o:1/O,h:1/L,l:1/H,c:1/C,v:V})}
 const k=scale&&isFinite(scale)?scale/out[out.length-1].c:100;for(const b of out){b.o*=k;b.h*=k;b.l*=k;b.c*=k}return out}
function swings(A,i,look,k=3){/* 최근 look봉의 프랙탈 고점·저점 */const b=A.b,H=[],L=[];for(let j=Math.max(k,i-look);j<=i-k;j++){let h=true,l=true;for(let q=1;q<=k;q++){if(b[j].h<b[j-q].h||b[j].h<b[j+q].h)h=false;if(b[j].l>b[j-q].l||b[j].l>b[j+q].l)l=false}if(h)H.push({j,t:b[j].t,p:b[j].h});if(l)L.push({j,t:b[j].t,p:b[j].l})}return{H,L}}
function smt(AB,AX,look=60){/* 같은 구간의 마지막 두 저점(고점) 비교: BTC는 저점을 낮췄는데 X는 높였으면 상승 힌트 */
 const iB=AB.n-1,iX=AX.n-1;const sB=swings(AB,iB,look),sX=swings(AX,iX,look);const out=[];
 const pair=(a,b)=>a.length>=2&&b.length>=2?[a[a.length-2],a[a.length-1],b[b.length-2],b[b.length-1]]:null;
 const lo=pair(sB.L,sX.L);if(lo){const[b1,b2,x1,x2]=lo;if(b2.p<b1.p&&x2.p>x1.p)out.push({v:1,txt:'BTC는 저점을 낮췄는데 이쪽은 저점을 높임(상승 다이버전스)'});if(b2.p>b1.p&&x2.p<x1.p)out.push({v:-1,txt:'BTC는 저점을 높였는데 이쪽은 저점을 낮춤(약세 신호)'})}
 const hi=pair(sB.H,sX.H);if(hi){const[b1,b2,x1,x2]=hi;if(b2.p>b1.p&&x2.p<x1.p)out.push({v:-1,txt:'BTC는 고점을 높였는데 이쪽은 고점을 낮춤(하락 다이버전스)'});if(b2.p<b1.p&&x2.p>x1.p)out.push({v:1,txt:'BTC는 고점을 낮췄는데 이쪽은 고점을 높임(강세 신호)'})}
 return out}
function crossHint(MB,MX,name,inv){/* inv=true: USDT.D처럼 BTC와 반대로 읽는 차트 */const H=[];const sg=inv?-1:1;
 for(const tf of ['240','60','10']){const AB=MB[tf],AX=MX[tf];if(!AB||!AX||AX.n<80)continue;const iX=AX.n-1,iB=AB.n-1;const nm=NAME[tf]||tf;
  const pX=wpat(AX,iX),pB=wpat(AB,iB);
  if(pX){const vX=(pX.long?1:-1)*sg;const btcSame=pB&&(pB.long?1:-1)===vX;
   const what=inv?(pX.long?'바닥은':'천장은'):'';H.push({tf,v:vX*(pX.w==='big'?1:0.5),txt:`${nm} ${pX.txt}${inv?` → BTC ${vX>0?'상승':'하락'} 쪽 (USDT.D ${what} BTC 반대)`:''}${btcSame?'':` · BTC ${nm}에는 아직 없음 → 선행 힌트`}`})}
  if(!inv){for(const s of smt(AB,AX,tf==='10'?72:60))H.push({tf,v:s.v,txt:`${nm} ${s.txt}`})}
  else{/* USDT.D 디커플링 확인: BTC와 USDT.D가 같은 방향으로 가면(둘 다 상승·둘 다 하락) 그 움직임은 의심 */
   const dB=Math.sign(AB.c[iB]-AB.c[iB-6]),dX=Math.sign(AX.c[iX]-AX.c[iX-6]);if(dB&&dB===dX)H.push({tf,v:0,txt:`${nm} BTC와 USDT.D가 같은 방향(${dB>0?'동반 상승':'동반 하락'}) — 디커플링이 깨진 구간, 그 방향 추격 주의`})}
  if(!inv&&tf!=='10'){const ab=AX.c[iX]>AX.ma[20][iX],bb=AB.c[iB]>AB.ma[20][iB];if(ab&&!bb)H.push({tf,v:0.5,txt:`${nm} 20이평 위 유지(BTC는 아래) — 상대 강세`});if(!ab&&bb)H.push({tf,v:-0.5,txt:`${nm} 20이평 아래(BTC는 위) — 상대 약세`})}}
 const net=H.reduce((a,h)=>a+h.v,0);return{name,hints:H,net:+net.toFixed(1),bias:net>=1?1:net<=-1?-1:0}}
function crossCheck(MB,X){/* X: {usdtd:M, ETH:M, SOL:M} → 종합 */const R=[];if(X.usdtd)R.push(crossHint(MB,X.usdtd,'USDT.D',true));for(const k of ['ETH','SOL'])if(X[k])R.push(crossHint(MB,X[k],k,false));
 /* 엇갈리면 USDT.D를 우선(가중 2) */const net=R.reduce((a,r)=>a+r.bias*(r.name==='USDT.D'?2:1),0);return{items:R,net,bias:net>=2?1:net<=-2?-1:0}}
/* 파동 형성 가능성(BTC 차트분석 탭): TF마다 대·중·소파동에서 쌍바닥·쓰리바닥·쌍봉·쓰리봉이 생길 가능성과,
   생기면 가는 최소 도달범위(패턴 크기별 이평: 소 10·중 20·대 60, 이미 지나쳤으면 그다음 이평)를 익절가로 낸다. */
const OUT_MA=[5,10,20,40,60,80,120,240];
function minReach(A,i,w,L){const p0=REACH[w][0];const px=A.c[i];const list=OUT_MA.filter(p=>p>=p0);for(const p of list){const v=A.ma[p]&&A.ma[p][i];if(isFinite(v)&&(L?v>px:v<px))return{ma:p,price:v}}return null}
/* 실제 바닥(봉우리) 목록: K·D 구간 중 사이 봉우리(바닥)가 양옆보다 10 이상 움직이지 않은 잔물결은 한 바닥으로 합친다.
   반대쪽 극단(바닥이면 과매수 80, 봉우리면 과매도 20)에 들어간 구간이 나오면 거기서 끊는다. 진행 중인 마지막 구간은 open 표시. */
function realExt(A,w,i,L){const minW=w==='big'?3:w==='mid'?2:1;const S=segsAt(A.seg[w],i,minW).map(x=>Object.assign({},x));
 for(let j=S.length-2;j>=1;j--){const a=S[j-1],x=S[j],c=S[j+1];if(!a||!c||a.dn!==c.dn)continue;const sh=a.dn?(x.ext<Math.min(a.ext,c.ext)+10):(x.ext>Math.max(a.ext,c.ext)-10);
  if(sh){const m=Object.assign({},a);m.e=c.e;m.open=c.open;if(a.dn?c.ext<a.ext:c.ext>a.ext){m.ext=c.ext;m.iExt=c.iExt}if(a.dn?c.px<a.px:c.px>a.px){m.px=c.px;m.iPx=c.iPx}S.splice(j-1,3,m);j--}}
 const out=[];for(let j=S.length-1;j>=0;j--){const x=S[j];if(x.dn===L)out.unshift(x);else if(L?x.ext>=80:x.ext<=20)break}const op=out.length&&out[out.length-1].open?1:0;return out.slice(-(3+op))}
const SMALLER={big:'mid',mid:'small'};
function outlookTF(A,tf){if(!A||A.n<260)return null;const i=A.n-1,out=[];const fs=FORM||{};
 for(const w of ['big','mid','small'])for(const L of [true,false]){let R;try{R=realExt(A,w,i,L)}catch(e){continue}const st=A.st[w],k=st.k[i],d=st.d[i],k1=st.k[i-1];
  const inSeg=L?k<d:k>d;const cur=inSeg&&R.length&&R[R.length-1].open?R[R.length-1]:null;const done=cur?R.slice(0,-1):R;/* 완성된 바닥만 센다 */
  if(!done.length)continue;const prev=done[done.length-1];const age=i-prev.e;if(!cur&&age>(w==='big'?40:w==='mid'?25:15))continue;
  const n=done.length+1;const B=L?'바닥':'봉우리';let stage,lv,cond;
  /* 같은 TF 한 단계 작은 파동의 바닥(천장) 패턴: 큰 파동의 새 바닥은 작은 파동이 쌍바닥을 만들며 생긴다(한 TF 안의 연계) */
  const sw=SMALLER[w];let sOK=true;if(sw){const sr=realExt(A,sw,i,L);const sk=A.st[sw].k[i],sd=A.st[sw].d[i];const dn2=sr.filter(x=>!x.open),a2=dn2[dn2.length-2],b2=dn2[dn2.length-1];/* 첫 바닥이 두 번째보다 좁으면 쌍바닥으로 세지 않는다(책 4장 너비) */sOK=dn2.length>=2&&(a2.e-a2.s)>=(b2.e-b2.s)&&(L?sk>sd:sk<sd)}
  const turned=cur&&(L?k>k1:k<k1)&&(L?cur.ext>prev.ext+2:cur.ext<prev.ext-2);
  if(cur&&turned&&sOK){stage='형성 중';lv='높음';cond=`%K가 직전 ${B}(${prev.ext.toFixed(0)})보다 ${L?'높게':'낮게'} 돌아섰고${sw?' 한 단계 작은 '+WNM[sw]+' '+(L?'쌍바닥':'쌍봉')+'도 완성':''} — %K가 %D를 ${L?'상향':'하향'} 돌파하면 확정`}
  else if(cur){stage='다음 파동에서 가능';lv='낮음';cond=`지금 %K가 ${B}${L?'을':'를'} 만들러 ${L?'내려가는':'올라가는'} 중(아직 안 돌아섬)${sw&&!sOK?', 한 단계 작은 '+WNM[sw]+'에 '+(L?'쌍바닥':'쌍봉')+' 없음':''} — 직전 ${B}(${prev.ext.toFixed(0)})보다 ${L?'높은':'낮은'} 자리에서 돌아서고${sw?' '+WNM[sw]+'이 '+(L?'쌍바닥':'쌍봉')+'을 만든 뒤':''} %D를 ${L?'상향':'하향'} 돌파해야 성립`}
  else{stage='다음 파동에서 가능';lv=(L?k<70:k>30)?'보통':'낮음';cond=`지금 ${L?'상승':'하락'} 파동이 %K·%D ${L?'데드':'골든'}크로스로 끝나고, 다시 ${L?'내려온':'올라온'} %K가 직전 ${B}(${prev.ext.toFixed(0)})보다 ${L?'높게':'낮게'} 돌아서${sw?' 한 단계 작은 '+WNM[sw]+'이 '+(L?'쌍바닥':'쌍봉')+'을 만든 뒤':''} %D를 ${L?'상향':'하향'} 돌파하면`}
  const name=L?(n>=3?'쓰리바닥':'쌍바닥'):(n>=3?'쓰리봉':'쌍봉');
  const kd=n>=3?'t':'d';const st2=fs[`X-${tf}-${w}-${L?'L':'S'}-${kd}`];const cp=st2&&st2[0]>=12?st2[1]:null;
  const r=minReach(A,i,w,L);out.push({w,wn:WNM[w],L,name,stage,lv,cond,cp,reach:r,px:prev.px,bottoms:done.map(x=>+x.ext.toFixed(1))})}
 return out}
G.WET={scalpLong,realExt,outlookTF,minReach,domProxy,crossHint,crossCheck,smt,tfLink,linkRow,LINK_TF,LINK_DOWN,LINK_HALF,confluenceAt,macdOf,phaseAt,zonesAt,nearZones,inZone,PHASE_ST,formAt,formConfirm,formGrade,formNow,watchOf,setWatch:x=>{WATCH=x},FORM_W,setForm:x=>{FORM=x||{}},getForm:()=>FORM,passes,FC,forecast,ENRG,energyAt,eOutcome,MSH,maShapeAt,VT,vturnAt,hitOfId,forceAt,QUOTA,Q20,predict20At,quotaPlans,W3,w3State,predictAt,pOutcome,pEvidence,PTF,PK,viewsSince,SHORT,FEE,upCtx,tagOf,exhaustion,label,view,MS,NAME,UP,HALF,DOWN,SET_TFS,KIND,analyzeTF,arrangement,waveState,detectAt,outcome,pendingAt,grade,statOf,setStats:x=>{STATS=x},setTune:x=>{TUNE=x||{};for(const id in TUNE)STATS[id]=TUNE[id].st},getTune:()=>TUNE,getStats:()=>STATS,POLICY,battlefield,evidence,decide,newPlan,stepPlan,cooldownAfter,resample,volNodes,lcIdx,fmt};
})(typeof window!=='undefined'?window:globalThis);
if(typeof module!=='undefined')module.exports=globalThis.WET;
