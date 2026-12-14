/* 파동에너지 판단 엔진 v2 — 사이트와 백테스트가 같은 코드를 쓴다.
   입력: 시간봉별 '마감된' 캔들 배열 {t,o,h,l,c,v}. 출력: 기준차트·에너지·작전(진입/손절/익절)·근거·점수. */
(function(G){
'use strict';
const MS={'15':9e5,'30':18e5,'60':36e5,'120':72e5,'240':144e5,'360':216e5,'720':432e5,'D':864e5,'W':6048e5};
const NAME={'15':'15분','30':'30분','60':'1H','120':'2H','240':'4H','360':'6H','720':'12H','D':'1D','W':'1W'};
const UP={'15':'60','30':'120','60':'240','120':'720','240':'D','720':'D','D':'W'};   // 한 차트 위(약 4배)
const HALF={'15':'30','30':'60','60':'120','120':'240','240':'720','720':'D'};       // 반 차트 위(2~3배)
const DOWN={'30':'15','60':'15','120':'30','240':'60','720':'120','D':'240'};        // 한 차트 아래
const KEYS=['30','60','120','240'];
const WAVES={small:[5,3,3],mid:[10,5,5],big:[20,10,10]};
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
 const ma={};[5,10,20,60,120,240].forEach(p=>ma[p]=sma(c,p));const vma=sma(v,20),rv=v.map((x,i)=>isFinite(vma[i])&&vma[i]>0?x/vma[i]:1);
 const atr=atrS(b,14);const st={},seg={};
 for(const w in WAVES){const[N,m,d]=WAVES[w];st[w]=stoch(b,N,m,d);const ref=REF[w]==='low'?null:ma[REF[w]];seg[w]=segments(st[w],b,ref,rv)}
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
  if(n>=3){const t3=val(last)>val(prev),eag=!t3;res.triple=true;res.eagle=eag;res.t3up=t3}}
 res.lowPx=Math.min(...base.map(s=>want?s.px:-s.px))*(want?1:-1);if(!want)res.lowPx=Math.max(...base.map(s=>s.px));else res.lowPx=Math.min(...base.map(s=>s.px));
 res.lastPx=last.px;res.vol1=base[0].vol;res.firstVolSpike=base[0].vol>=1.5;
 res.txt=(n>=3?(res.eagle?'독수리형 ':'')+(want?'쓰리바닥':'쓰리봉'):n===2?(res.clean?'깔끔한 ':'애매한 ')+(want?'쌍바닥':'쌍봉'):(want?'바닥 1개':'봉우리 1개'))+(res.div?'·다이버전스':'')+(res.open?'(형성 중)':'');
 return res}

/* 매물대: 최근 N봉 거래량 분포 상위 구간 */
function volNodes(A,i,N=200){const s=Math.max(0,i-N+1),b=A.b;let lo=Infinity,hi=-Infinity;for(let j=s;j<=i;j++){if(b[j].l<lo)lo=b[j].l;if(b[j].h>hi)hi=b[j].h}
 const at=A.atr[i]||((hi-lo)/50);const bw=Math.max(at*0.5,(hi-lo)/80);const nb=Math.max(1,Math.ceil((hi-lo)/bw));const h=new Array(nb).fill(0);
 for(let j=s;j<=i;j++){const x=b[j];const a=Math.floor((x.l-lo)/bw),z=Math.min(nb-1,Math.floor((x.h-lo)/bw));const per=x.v/(z-a+1);for(let q=a;q<=z;q++)h[q]+=per}
 const avg=h.reduce((p,q)=>p+q,0)/nb;const nodes=[];for(let q=0;q<nb;q++)if(h[q]>=avg*1.6&&(q===0||h[q]>=h[q-1])&&(q===nb-1||h[q]>=h[q+1]))nodes.push({px:lo+(q+0.5)*bw,w:h[q]/avg});
 return nodes}

function lastSwing(A,i,long,look=60){let best=null;for(let j=Math.max(2,i-look);j<i-1;j++){const b=A.b;const isH=b[j].h>=b[j-1].h&&b[j].h>=b[j-2].h&&b[j].h>=b[j+1].h&&b[j].h>=(b[j+2]?b[j+2].h:0);const isL=b[j].l<=b[j-1].l&&b[j].l<=b[j-2].l&&b[j].l<=b[j+1].l&&b[j].l<=(b[j+2]?b[j+2].l:Infinity);
  if(long&&isH&&b[j].h>A.c[i]&&(!best||b[j].h<best))best=b[j].h;if(!long&&isL&&b[j].l<A.c[i]&&(!best||b[j].l>best))best=b[j].l}return best}

/* 한 시간봉을 기준차트로 놓고 한 방향 셋업을 평가 */
function evalKey(M,tf,long,opt){const A=M[tf];if(!A)return null;const i=A.n-1;const px=A.c[i],at=A.atr[i];if(!isFinite(at))return null;
 const ar=arrangement(A,i);const big=waveState(A,'big',i,long),mid=waveState(A,'mid',i,long),sml=waveState(A,'small',i,long);
 const opp={big:waveState(A,'big',i,!long),mid:waveState(A,'mid',i,!long)};
 const why=[],warn=[];const sc={wave:0,ma:0,mtf:0,vol:0,sr:0,energy:0};let src=null,reachLo,reachHi,lvl='',pat=null;
 const S=long?1:-1;const m=p=>A.ma[p][i];const trend=long?ar.up:ar.dn,counter=long?ar.dn:ar.up;
 // ① 힘의 근원: 어떤 파동에서 어떤 바닥/천장이 나왔는가
 const pick=(ws,name)=>{if(ws.n>=3||(ws.n===2&&ws.clean))return true;return false};
 if(pick(big,'big')){src='big';pat=big}else if(pick(mid,'mid')){src='mid';pat=mid}else if(pick(sml,'small')){src='small';pat=sml}
 const dirTxt=long?'바닥':'천장';
 if(!src){return{tf,long,ok:false,reason:`${NAME[tf]} 깔끔한 ${dirTxt} 패턴 없음 (대파동 ${big.txt||'-'}, 중파동 ${mid.txt||'-'})`,ar,big,mid,sml,px,at}}
 const wn={big:'대파동',mid:'중파동',small:'소파동'}[src];
 // 형성 중(예측) 패턴: 아직 교차 전이지만 바닥(천장)이 높아지며(낮아지며) 꺾이는 중
 const forming=pat.open;if(forming&&!pat.turning)return{tf,long,ok:false,reason:`${NAME[tf]} ${wn} ${pat.txt} — 아직 꺾이지 않음`,ar,big,mid,sml,px,at};
 // ② 배열 상태별 추세 전환 조건(책 5장): 역배열 깊이에 따라 필요한 힘이 다르다
 let need,have=0;const pw={small:1,mid:2,big:3}[src]+(pat.triple?1:0)+(pat.div&&src==='big'?1:0);
 if(counter>=5)need=4;else if(counter>=4)need=3;else if(counter>=3)need=2;else need=1;
 const maDB=(()=>{const T5=maTurns(A.ma[5],i,40).filter(t=>t.dn===long);if(T5.length<2)return false;const a=T5[T5.length-2],b=T5[T5.length-1];return long?b.v>a.v:b.v<a.v})();
 if(maDB){have=Math.max(pw,4);why.push(`5이평 ${long?'쌍바닥':'쌍봉'}`)}else have=pw;
 const isTurn=have>=need;
 // ③ 도달 범위
 if(src==='small'){const gap=Math.abs(px-ar.m10)/at;const steep=Math.abs(A.ma[20][i]-A.ma[20][i-5])/at>1.2;reachLo=10;reachHi=(gap>1.5||steep||!pat.firstVolSpike)?10:20;if(pat.triple)reachHi=20}
 else if(src==='mid'){reachLo=20;const bigOS=long?big.k<20:big.k>80;reachHi=(pat.triple||(!bigOS&&(long?big.k>big.d:big.k<big.d)))?60:20}
 else{reachLo=60;const wide=(pat.base[0].e-pat.base[0].s+1)>=8;reachHi=(pat.triple||(pat.clean&&wide))?120:60}
 // 이미 추세 방향으로 정배열(롱)/역배열(숏)이면 '눌림/되돌림 후 추세 지속'
 const cont=trend>=3&&(long?px>ar.m60:px<ar.m60);
 const tgtMA=p=>A.ma[p][i];let tp1=tgtMA(reachLo),tp2=tgtMA(reachHi);
 if(cont||(long?tp1<=px:tp1>=px)){const sw=lastSwing(A,i,long,80);if(sw){tp1=sw}const sw2=lastSwing(A,i,long,200);tp2=sw2&&(long?sw2>tp1:sw2<tp1)?sw2:tp1+S*1.5*at}
 if(long?tp2<tp1:tp2>tp1)tp2=tp1;
 // ④ 에너지 잔량(문제1): 이미 목표 도달 / 하나 작은 파동의 반대 패턴 완성 / 패턴이 너무 오래됨
 const smaller={big:'mid',mid:'small',small:null}[src];let spent=null;
 if(smaller){const os=waveState(A,smaller,i,!long);if(pat.age>0&&os.n>=2&&os.clean&&os.base[0].s>pat.base[pat.base.length-1].e)spent=`하나 작은 ${smaller==='mid'?'중파동':'소파동'}에서 반대 ${long?'쌍봉':'쌍바닥'} 완성 → ${wn} 힘 소진`}
 if(!spent&&(long?px>=tp2-0.2*at:px<=tp2+0.2*at))spent=`이미 도달 목표(${fmt(tp2)}) 근처`;
 if(!spent&&pat.age>TREND_BARS[src]*1.5)spent=`${wn} 패턴 후 ${pat.age}봉 경과(${TREND_BARS[src]}봉 기준) → 늦음`;
 // 반대 방향 에너지가 아직 살아있으면(대파동이 반대로 강하게 진행 중) 감점
 const oppBig=opp.big;const oppAlive=oppBig.n>=2&&oppBig.clean&&oppBig.age>0&&oppBig.age<TREND_BARS.big&&!big.cross;
 // ⑤ 진입: 하나 작은 파동의 2파 눌림 = 기준차트 5~10이평(이격 작으면 20이평) 구간, 현재가 근처만
 const gapS=Math.abs(ar.m5-ar.m20)/at;let zHi,zLo;
 if(long){zHi=Math.min(px,Math.max(ar.m5,ar.m10));zLo=gapS<1?Math.min(ar.m10,ar.m20):Math.min(ar.m5,ar.m10)}else{zLo=Math.max(px,Math.min(ar.m5,ar.m10));zHi=gapS<1?Math.max(ar.m10,ar.m20):Math.max(ar.m5,ar.m10)}
 if(long&&zLo>zHi){zLo=zHi-0.3*at}if(!long&&zHi<zLo){zHi=zLo+0.3*at}
 let entry=long?Math.max(zLo,Math.min(zHi,px-0.25*at)):Math.min(zHi,Math.max(zLo,px+0.25*at));
 const dist=Math.abs(entry-px)/at;
 // 독수리형/거래량 지지가 있으면 그 지지대를 진입가로
 const nodes=volNodes(A,i);const nearN=nodes.filter(nd=>long?nd.px<px&&nd.px>px-1.2*at:nd.px>px&&nd.px<px+1.2*at).sort((a,b)=>Math.abs(a.px-px)-Math.abs(b.px-px))[0];
 if(nearN&&(long?nearN.px<entry:nearN.px>entry)&&Math.abs(nearN.px-px)/at<=1.0){entry=nearN.px+S*0.05*at;sc.sr+=6;why.push(`진입가 ${fmt(entry)} = 매물대(${fmt(nearN.px)})`)}
 // ⑥ 손절: 패턴 저점(고점) 너머 + 피날레 파동 여유(0.35 ATR), 최소 0.7 ATR
 let sl=pat.lowPx-S*0.35*at;if(Math.abs(entry-sl)<0.7*at)sl=entry-S*0.7*at;const risk=Math.abs(entry-sl);
 // 익절1은 하나 아래 시간봉 저항(매물대)이 더 가까우면 그것부터
 const dn=DOWN[tf];if(dn&&M[dn]){const B=M[dn],j=B.n-1;const nd2=volNodes(B,j).filter(nd=>long?nd.px>entry+0.6*risk&&nd.px<tp1:nd.px<entry-0.6*risk&&nd.px>tp1).sort((a,b)=>Math.abs(a.px-entry)-Math.abs(b.px-entry))[0];if(nd2){tp1=nd2.px-S*0.05*at;why.push(`1차 익절은 ${NAME[dn]} 매물대(${fmt(nd2.px)}) 먼저`)}}
 const rr1=Math.abs(tp1-entry)/risk,rr2=Math.abs(tp2-entry)/risk;
 // ── 점수(근거별) ──
 sc.wave=Math.min(30,(src==='big'?18:src==='mid'?13:8)+(pat.triple?6:0)+(pat.clean?4:0)+(pat.div?5:0)+(pat.grade&&pat.grade<=4?3:0)-(forming?4:0));
 why.unshift(`${NAME[tf]} ${wn} ${pat.txt}`+(pat.grade?` (강도 ${pat.grade}/6)`:''));
 // 이평: 추세 방향 배열·기울기·이평 바닥
 if(cont){sc.ma+=12;why.push(`${ar.txt} — ${long?'눌림 매수':'반등 매도'} 구간`)}else if(isTurn){sc.ma+=10;why.push(`${ar.txt}에서 필요한 힘 충족(추세 전환)`)}else{sc.ma+=2;warn.push(`${ar.txt} — 이 힘으론 추세 전환이 아니라 ${long?'반등':'눌림'}(목표 ${reachHi}이평까지만)`)}
 const rs=long?ar.rising:5-ar.rising;if(rs>=3){sc.ma+=5;why.push(`주요 이평 5개 중 ${rs}개가 ${long?'상승':'하락'}`)}
 if(maDB)sc.ma+=4;
 // 다중 시간봉: 한 차트 위 대·중파동, 반 차트 위 중파동(책: 도달 범위 확인)
 const U=M[UP[tf]],Hh=M[HALF[tf]];
 if(U){const j=U.n-1,ub=U.st.big,um=U.st.mid;const ubUp=ub.k[j]>ub.d[j],umUp=um.k[j]>um.d[j];const uar=arrangement(U,j);
  const agree=(long?ubUp:!ubUp);if(agree){sc.mtf+=9;why.push(`위 차트(${NAME[UP[tf]]}) 대파동도 ${long?'상승':'하락'} 중`)}else{warn.push(`위 차트(${NAME[UP[tf]]}) 대파동은 ${long?'하락':'상승'} 중 — 역방향`)}
  if(long?umUp:!umUp)sc.mtf+=4;
  const uopp=waveState(U,'big',j,!long);if(uopp.n>=2&&uopp.clean&&uopp.age>=0&&uopp.age<10&&!agree){sc.mtf-=8;warn.push(`위 차트 대파동 깔끔한 ${long?'쌍봉':'쌍바닥'} 진행 중 — 큰 힘과 반대`)}
  if((long?uar.dn:uar.up)>=4&&!isTurn){sc.mtf-=4}}
 if(Hh){const j=Hh.n-1,hm=Hh.st.mid;if(long?hm.k[j]>hm.d[j]:hm.k[j]<hm.d[j]){sc.mtf+=4;why.push(`반 차트 위(${NAME[HALF[tf]]}) 중파동이 같은 방향 → 목표까지 밀어줄 힘`)}}
 const Dn=M[dn];if(Dn){const j=Dn.n-1;const lb=waveState(Dn,'big',j,long);if(lb.n>=2&&(lb.clean||lb.triple)){sc.mtf+=4;why.push(`아래 차트(${NAME[dn]}) 대파동도 ${lb.txt}`)}}
 // 거래량
 if(pat.firstVolSpike){sc.vol+=6;why.push(`첫 ${dirTxt}에서 거래량 ${pat.vol1.toFixed(1)}배`)}
 const rv=A.rv[i];if(rv>=2&&(long?A.b[i].c>A.b[i].o:A.b[i].c<A.b[i].o)){sc.vol+=3}
 const lastVol=pat.base[pat.base.length-1].vol;if(pat.n>=2&&lastVol<pat.vol1)sc.vol+=2;
 // 지지·저항: 손절 뒤에 매물대가 있으면 가산
 const behind=nodes.filter(nd=>long?nd.px<entry&&nd.px>sl:nd.px>entry&&nd.px<sl);if(behind.length)sc.sr+=4;
 const block=nodes.filter(nd=>long?nd.px>entry+0.3*risk&&nd.px<tp1-0.3*risk:nd.px<entry-0.3*risk&&nd.px>tp1+0.3*risk).sort((a,b)=>b.w-a.w)[0];if(block&&block.w>2.5){sc.sr-=4;warn.push(`익절 전에 두꺼운 매물대(${fmt(block.px)})`)}
 // 에너지/위치
 if(!spent)sc.energy+=8;if(rr1>=1.2)sc.energy+=4;if(rr2>=2)sc.energy+=3;
 const gapE=(long?ar.m5-ar.m20:ar.m20-ar.m5)/at;if(!cont&&gapE<-3){sc.energy+=2}
 if(oppAlive){sc.energy-=6;warn.push(`반대 방향 대파동 힘이 아직 살아 있음`)}
 let total=Object.values(sc).reduce((a,b)=>a+b,0);total=Math.max(0,Math.min(100,Math.round(total)));
 const blocked=spent?spent:dist>1.2?`진입가가 현재가에서 ${dist.toFixed(1)} ATR 떨어짐 — 그 자리까지 기다림`:rr1<0.8?`손익비 부족(1차 ${rr1.toFixed(2)})`:risk>3*at?'손절폭이 너무 넓음':null;
 return{tf,long,ok:true,src,wn,pat,ar,big,mid,sml,cont,isTurn,need,have,reachLo,reachHi,entry,sl,tp1,tp2,risk,rr1,rr2,dist,sc,score:total,why,warn,blocked,forming,px,at,spent,ztop:zHi,zbot:zLo}}
function fmt(x){return isFinite(x)?Math.round(x).toLocaleString('en-US'):'-'}

/* 확률 보정표: 백테스트 점수 구간별 '1차 익절이 손절보다 먼저' 비율. calibrate()로 갱신 */
let CAL=[[0,0.30],[40,0.40],[50,0.50],[60,0.58],[70,0.66],[80,0.72],[90,0.78]];
function prob(score){let p=CAL[0][1];for(const[s,q]of CAL)if(score>=s)p=q;return p}

/* 전장 파악: 큰 시간봉 흐름 */
function battlefield(M){const out=[];for(const tf of['D','720','240','60']){const A=M[tf];if(!A)continue;const i=A.n-1;const ar=arrangement(A,i);const bk=A.st.big.k[i],bd=A.st.big.d[i];out.push({tf,ar,bigUp:bk>bd,bigK:bk})}return out}

/* 전체 판단 */
function decide(M,opt={}){const cands=[];for(const tf of(opt.keys||KEYS)){if(!M[tf])continue;for(const long of[true,false]){const r=evalKey(M,tf,long,opt);if(r)cands.push(r)}}
 const ok=cands.filter(x=>x.ok);ok.forEach(x=>x.p=prob(x.score));
 // 기준차트: 점수 높은 것, 동점이면 큰 시간봉(책: 깔끔하게 보이는 차트 = 힘의 근원)
 const ord=tf=>KEYS.indexOf(tf);ok.sort((a,b)=>(b.score-a.score)||(ord(b.tf)-ord(a.tf)));
 const live=ok.filter(x=>!x.blocked);const best=live[0]||null;const top=ok[0]||null;
 const minP=opt.minP??0.7;const bf=battlefield(M);
 let verdict,mode;if(best&&best.p>=minP){mode=best.long?'long':'short';verdict=`${best.long?'롱':'숏'} — ${NAME[best.tf]} 기준`}else{mode='wait';verdict='관망'}
 // 반대 방향 동시 후보가 비슷한 점수면 관망(애매하면 놓아준다)
 if(best&&mode!=='wait'){const rival=live.find(x=>x.long!==best.long);if(rival&&rival.score>=best.score-6){mode='wait';verdict='관망 — 양방향 근거가 비슷함';}}
 return{mode,verdict,best,top,cands,bf,minP}}

/* 계획 상태 머신(사이트·백테스트 공용): 판단이 10분마다 뒤집히지 않도록 한 번 낸 계획은 무효화 전까지 유지 */
function newPlan(r,T,execMs){return{id:T+':'+r.tf+':'+(r.long?'L':'S'),T,tf:r.tf,long:r.long,entry:r.entry,sl:r.sl,tp1:r.tp1,tp2:r.tp2,score:r.score,p:r.p,state:'armed',expire:T+Math.max(8*execMs,4*MS[r.tf]),why:r.why.slice(0,6),warn:r.warn.slice(0,4),src:r.wn+' '+r.pat.txt,reach:r.reachHi}}
/* 15분봉 하나로 계획 진행. 반환: 이벤트 문자열 또는 null */
function stepPlan(P,bar){if(!P||P.state==='closed')return null;const L=P.long;
 if(P.state==='armed'){if(bar.t>=P.expire){P.state='closed';P.out='expired';return'expired'}
  if(L?bar.l<=P.entry:bar.h>=P.entry){P.state='open';P.fillT=bar.t;P.stop=P.sl;P.half=false}else return null}
 if(P.state==='open'){const hitSL=L?bar.l<=P.stop:bar.h>=P.stop;const hitT1=L?bar.h>=P.tp1:bar.l<=P.tp1;const hitT2=L?bar.h>=P.tp2:bar.l<=P.tp2;
  if(hitSL){P.state='closed';P.closeT=bar.t;const rr=P.half?0.5*Math.abs(P.tp1-P.entry)/Math.abs(P.entry-P.sl):0;P.R=P.half?rr:-1;P.out=P.half?'tp1+be':'sl';return P.out}
  if(!P.half&&hitT1){P.half=true;P.stop=P.entry;P.tp1T=bar.t}
  if(P.half&&hitT2){P.state='closed';P.closeT=bar.t;const r1=Math.abs(P.tp1-P.entry)/Math.abs(P.entry-P.sl),r2=Math.abs(P.tp2-P.entry)/Math.abs(P.entry-P.sl);P.R=0.5*r1+0.5*r2;P.out='tp2';return'tp2'}
  if(P.half)return'tp1'}
 return null}

/* 바 배열 → 상위 시간봉 묶기 */
function resample(b,ms){const out=[];let cur=null;for(const x of b){const t=Math.floor(x.t/ms)*ms;if(!cur||cur.t!==t){cur={t,o:x.o,h:x.h,l:x.l,c:x.c,v:x.v};out.push(cur)}else{if(x.h>cur.h)cur.h=x.h;if(x.l<cur.l)cur.l=x.l;cur.c=x.c;cur.v+=x.v}}return out}

function view(A,i){const o=Object.create(A);o.n=i+1;return o}
G.WET={view,MS,NAME,UP,HALF,DOWN,KEYS,analyzeTF,arrangement,waveState,evalKey,decide,battlefield,newPlan,stepPlan,resample,volNodes,prob,setCal:c=>{CAL=c},getCal:()=>CAL,fmt};
})(typeof window!=='undefined'?window:globalThis);
if(typeof module!=='undefined')module.exports=globalThis.WET;
