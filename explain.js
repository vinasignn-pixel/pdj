/* 구간 설명기 — 차트의 한 구간을 파동에너지 이론(책 원문) 순서로 풀어 설명한다. 사이트(explain-tab.js)와 도구(tools/explain.js·explain-stats.js)가 같은 코드를 쓴다.
   순서: 구간 나누기 → 배열 → 힘의 근원(어느 TF·어느 파동·어떤 패턴) → 도달 이평 → 힘의 소멸 → 위 차트와의 관계 → 거래량 → 맞지 않은 점 → 배울 점
   패턴 판정은 %K·%D 교차가 마감된 봉까지의 값만 쓴다(미래 봉을 보지 않음). 쪽수는 책 PDF 쪽수.
   근거: 쌍바닥 너비 227, 강도 6단계 123~126, 깔끔한 모양 200~201·203~206, 다이버전스 짝 106~108, 도달 범위 151~164, 범위 좁히기 236~241,
         힘의 근원 191·194·197~199, 힘의 소멸 195~196, 3개 파동 226, 3파 끝 53·229~233, TF 짝 114~118, 상위 TF 우선 215, 독수리 215~219, 배열별 전환 조건 168~190 */
(function(G){
'use strict';
const W=G.WET;const MS=W.MS,NAME=W.NAME;
const LADDER=['W','3D','2D','D','720','360','240','120','60','30','10'];
const WN={big:'대파동',mid:'중파동',small:'소파동'},NEXT={big:'mid',mid:'small'},BIGGER={small:'mid',mid:'big'};
const REFN={big:'10이평',mid:'5이평',small:'캔들'};
const REACH={small:[10,20],mid:[20,60],big:[60,120]};
const MINW={big:4,mid:3,small:2},SETV={big:'20-10-10',mid:'10-5-5',small:'5-3-3'};
const TREND={big:20,mid:10,small:5};/* 추세 방향으로 나오는 봉 수(책 p.226~227) */
const KST=9*36e5;
/* 받침에 맞는 조사 */
const jo=(w,a,b)=>{const c=w.charCodeAt(w.length-1);return w+(c>=0xAC00&&c<=0xD7A3&&(c-0xAC00)%28?a:b)};
const f1=x=>x==null||!isFinite(x)?'–':(Math.round(x*10)/10).toFixed(1);
const fp=v=>{if(v==null||!isFinite(v))return'–';const a=Math.abs(v);const d=a>=1000?0:a>=10?2:4;return v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d})};
const pc=(a,b)=>(b/a-1)*100,sp=x=>(x>0?'+':'')+x.toFixed(1)+'%';
/* 봉이 시작된 한국 시각. 1D 이상은 날짜만 */
function when(t,tf){const s=new Date(t+KST).toISOString();return MS[tf]>=864e5?s.slice(0,10):s.slice(0,10)+' '+s.slice(11,16)}
function idxAt(A,t){let lo=0,hi=A.n-1,r=-1;while(lo<=hi){const m=(lo+hi)>>1;if(A.b[m].t<=t){r=m;lo=m+1}else hi=m-1}return r}
/* t 시각까지 '마감된' 마지막 봉 */
const closedAt=(A,t)=>W.lcIdx(A,t,MS[A.tf]);
const crossed=(st,i,L)=>i>0&&(L?st.k[i]>st.d[i]&&st.k[i-1]<=st.d[i-1]:st.k[i]<st.d[i]&&st.k[i-1]>=st.d[i-1]);

/* ci 봉에서 교차로 확정된 바닥(L)·천장 패턴. 바닥이 하나뿐이면 kind 'single' */
function patternAt(A,w,ci,L){let R;try{R=W.realExt(A,w,ci-1,L)}catch(e){return null}
 if(!R||!R.length)return null;const val=s=>L?s.ext:100-s.ext,wd=s=>s.e-s.s+1;
 const b=R[R.length-1],a=R[R.length-2],n=Math.min(3,R.length);
 const o={tf:A.tf,w,L,ci,n,list:R.slice(-3),last:b,t:A.b[ci].t+MS[A.tf],c:A.c[ci]};
 if(!a)return Object.assign(o,{kind:'single',tier:'S',name:`${WN[w]} ${L?'외바닥':'외봉'}`,notes:[]});
 const diff=val(b)-val(a),wa=wd(a),wb=wd(b);const rf=s=>w==='small'?s.px:s.rf;const ra=rf(a),rb=rf(b);
 const wide=wa>=wb,enough=wb>=MINW[w];
 const div=diff>=5&&isFinite(ra)&&isFinite(rb)&&(L?rb<ra:rb>ra);
 const dir=diff>3?(L?'저점 상승':'고점 하락'):diff<-3?(L?'저점 하락':'고점 상승'):(L?'저점 비슷':'고점 비슷');
 const ext1=val(a)<=20,ext2=val(b)<=20;let eagle=false;
 if(n>=3&&diff<-3&&BIGGER[w]){try{eagle=W.realExt(A,BIGGER[w],ci-1,L).length>=2}catch(e){}}
 const base=n>=3?(eagle?(L?'독수리':'역독수리'):(L?'쓰리바닥':'쓰리봉')):(L?'쌍바닥':'쌍봉');
 const v2=val(b),v1=val(a);const grade=v2>=70?1:(v1>=40&&v1<=60&&v2>=50)?2:(v1<=20&&v2>=50)?3:(ext1&&ext2)?(wa>=MINW[w]&&!enough||wa>=MINW[w]&&enough?5:6):4;
 const counted=n>=3||wide;
 const tier=!counted?'C':n>=3?(!enough?'B':eagle||diff>=-3?'A':'B'):(diff>3&&!ext2&&enough)||(div&&enough)?'A':diff>=-3?'B':'C';
 const notes=[];const B=L?'바닥':'봉우리',Z=L?'과매도권(20 아래)':'과매수권(80 위)';
 if(n<3&&!wide)notes.push(`첫 ${B} 너비 ${wa}봉이 두 번째 ${wb}봉보다 좁습니다. 책은 이런 모양을 ${L?'쌍바닥':'쌍봉'}으로 세지 않습니다(p.227)`);
 if(!enough)notes.push(`마지막 ${B} 너비가 ${wb}봉으로 좁아 힘이 약한 모양입니다(p.205)`);
 if(n<3&&counted&&ext1)notes.push(`첫 ${jo(B,'이','가')} ${Z}에 들어가 깔끔한 모양이 아닙니다. 세 번째 ${jo(B,'이','가')} 한 번 더 나올 수 있습니다(p.200~203)`);
 if(eagle)notes.push(`세 번째 ${jo(B,'이','가')} 더 ${L?'낮아졌지만':'높아졌지만'} 한 단계 큰 ${WN[BIGGER[w]]}이 ${L?'쌍바닥':'쌍봉'}을 만드는 중이라 ${base} 패턴입니다(p.215~217)`);
 return Object.assign(o,{kind:n>=3?'triple':'double',tier,diff,div,dir,eagle,grade,counted,wa,wb,ref:[ra,rb],notes,
  name:`${WN[w]} ${dir} ${base}`,short:`${NAME[A.tf]} ${WN[w]} ${base}`})}

/* 구간을 큰 흐름으로 나눈다(꼬리 포함 지그재그). 되돌림이 th 이상일 때만 방향이 바뀐 것으로 본다 */
function legsOf(A,i0,i1){const b=A.b;let hi=-Infinity,lo=Infinity;for(let j=i0;j<=i1;j++){hi=Math.max(hi,b[j].h);lo=Math.min(lo,b[j].l)}
 const at=A.atr[Math.min(A.n-1,Math.max(14,(i0+i1)>>1))]||(hi-lo)/10;const th=Math.max(2.5*at,0.28*(hi-lo));
 const P=[];let mx=i0,mn=i0,dir=0;
 for(let j=i0+1;j<=i1;j++){
  if(dir>=0&&b[j].h>b[mx].h)mx=j;if(dir<=0&&b[j].l<b[mn].l)mn=j;
  if(dir===0){if(b[mx].h-b[j].l>=th&&mx<j&&mx>=mn){P.push({i:mx,p:b[mx].h,h:true});dir=-1;mn=j}
   else if(b[j].h-b[mn].l>=th&&mn<j){P.push({i:mn,p:b[mn].l,h:false});dir=1;mx=j}
   else if(b[mx].h-b[j].l>=th&&mx<j){P.push({i:mx,p:b[mx].h,h:true});dir=-1;mn=j}}
  else if(dir>0&&b[mx].h-b[j].l>=th&&j>mx){P.push({i:mx,p:b[mx].h,h:true});dir=-1;mn=j}
  else if(dir<0&&b[j].h-b[mn].l>=th&&j>mn){P.push({i:mn,p:b[mn].l,h:false});dir=1;mx=j}}
 if(dir>0)P.push({i:mx,p:b[mx].h,h:true});if(dir<0)P.push({i:mn,p:b[mn].l,h:false});
 /* 첫 전환점보다 앞에 있던 움직임 */
 if(P.length){const f=P[0];let e=i0;for(let j=i0;j<f.i;j++)if(f.h?b[j].l<b[e].l:b[j].h>b[e].h)e=j;const v=f.h?b[e].l:b[e].h;if(e<f.i&&Math.abs(v-f.p)>=th)P.unshift({i:e,p:v,h:!f.h})}
 const out=[];for(let q=1;q<P.length;q++){const x=P[q-1],y=P[q];out.push({i0:x.i,i1:y.i,p0:x.p,p1:y.p,L:y.p>x.p,size:Math.abs(y.p-x.p),t0:b[x.i].t,t1:b[y.i].t})}
 return{legs:out,th,at,hi,lo}}

/* 구간 맨 앞에서 시작한 움직임이면, 실제로 시작된 자리까지 거슬러 올라간다 */
function extendBack(A,g,i0,th){if(g.i0-i0>2)return g;const b=A.b,L=g.L;let e=g.i0,far=Math.max(0,i0-Math.max(40,g.i1-g.i0));
 for(let j=g.i0-1;j>=far;j--){if(L?b[j].l<b[e].l:b[j].h>b[e].h)e=j;else if(L?b[j].h-b[e].l>=th&&b[j].h>b[e].l+th:b[e].h-b[j].l>=th)break}
 if(e===g.i0)return g;const p=L?b[e].l:b[e].h;return Object.assign({},g,{i0:e,p0:p,t0:b[e].t,size:Math.abs(g.p1-p),back:true})}

/* 어떤 TF에서 그 움직임의 시작점(또는 끝점)을 만든 패턴을 찾는다 */
function turnPattern(A,w,tExt,px,L,tMax){const e=idxAt(A,tExt);if(e<60)return null;const st=A.st[w];const lim=Math.min(A.lc??A.n-1,e+(w==='big'?30:w==='mid'?16:9));
 for(let ci=e;ci<=lim;ci++){if(A.b[ci].t+MS[A.tf]>tMax)break;if(!crossed(st,ci,L))continue;const p=patternAt(A,w,ci,L);if(!p)continue;
  if(p.last.e<e-2||p.last.s>e+2)continue;return p}
 return null}

const RK={A:3,B:2,C:1,S:0};
/* 근원 고르기: 시작점을 만든 패턴 가운데 ① 모양이 깔끔하고 ② 움직인 기간이 그 파동의 크기(소 5·중 10·대 20봉, p.226~227)와 맞는 것.
   맞는 것이 없으면 이미 진행 중이던 더 큰 차트의 힘을 찾는다(책 p.197~199의 6H·12H → 1D·2D 예) */
function originOf(M,tfs,g,tEnd,li){const C=[],dur=tEnd-g.t0;
 for(const tf of tfs){const A=M[tf];if(!A)continue;
  for(const w of ['big','mid','small']){const p=turnPattern(A,w,g.t0,g.p0,g.L,tEnd);if(!p)continue;
   p.prog=(p.c-g.p0)/(g.p1-g.p0);if(p.prog>1.0001||p.prog<-0.05)continue;
   p.fit=Math.log2(dur/(TREND[w]*MS[tf]));p.score=RK[p.tier]-0.5*Math.abs(p.fit)-(w==='small'?0.7:0)+(w==='big'?0.2:0)+(p.div?0.3:0);C.push(p)}}
 const real=C.filter(p=>p.kind!=='single'&&p.counted);
 const ok=real.filter(p=>p.prog<=0.7&&p.fit>=-2.2&&p.fit<=2.2&&RK[p.tier]>=2).sort((a,b)=>b.score-a.score);
 const back=backOf(M,tfs.filter(t=>LADDER.indexOf(t)<=li),g,dur);
 const best=ok[0]||back[0]||null;return{best,all:C,back:back.filter(p=>p!==best)}}
/* 움직임이 시작될 때 이미 같은 방향으로 진행 중이던 큰 힘(확정된 대·중파동 패턴, 파동이 아직 그 방향) */
function backOf(M,tfs,g,dur){const out=[];for(const tf of tfs){const A=M[tf];const i=closedAt(A,g.t0+MS[tfs[tfs.length-1]]);if(i<70)continue;
  for(const w of ['big','mid']){const st=A.st[w];if(!(g.L?st.k[i]>st.d[i]:st.k[i]<st.d[i]))continue;let ci=-1;for(let j=i;j>=Math.max(61,i-TREND[w]*2);j--)if(crossed(st,j,g.L)){ci=j;break}
   if(ci<0)continue;const p=patternAt(A,w,ci,g.L);if(!p||p.kind==='single'||!p.counted||RK[p.tier]<2)continue;
   if(A.b[p.last.iExt].t>=g.t0-MS[tf])continue;p.ongoing=true;p.fit=Math.log2(dur/(TREND[w]*MS[tf]));if(p.fit<-3.5)continue;
   p.score=RK[p.tier]-0.3*Math.abs(p.fit)+(w==='big'?0.4:0);out.push(p)}}
 return out.sort((a,b)=>b.score-a.score)}

/* 추세 지속 공식(책 p.133~150): 배열과 같은 방향일 때는 작은 패턴만으로도 추세가 이어진다 */
function contOf(M,tfs,g,tEnd){const L=g.L;for(const tf of tfs){const A=M[tf];const ps=['small','mid'].map(w=>turnPattern(A,w,g.t0,g.p0,L,tEnd));
  for(const p of ps){if(!p||p.kind==='single'||!p.counted)continue;const e=p.last.iExt,ar=arrTxt(A,e);if(!ar||(L?ar.up:ar.dn)<3)continue;const c=A.c[e],s=L?1:-1;
   if((p.c-g.p0)/(g.p1-g.p0)>0.7)continue;
   if((c-ar.m20)*s>0&&p.w==='small')return{p,ar,pg:L?'p.133~134':'p.143~144',pos:`20이평 ${L?'위':'아래'}`};
   if((c-ar.m20)*s<=0&&(c-ar.m60)*s>0&&(p.w==='mid'||p.diff>3))return{p,ar,pg:L?'p.137~141':'p.146~150',pos:'20이평과 60이평 사이'}}}
 return null}

function arrTxt(A,i){const a=W.arrangement(A,i);return a.txt==='데이터 부족'?null:a}
function waveTxt(A,w,i){const k=A.st[w].k[i],d=A.st[w].d[i];if(!isFinite(k)||!isFinite(d))return null;const up=k>d;
 return{k,d,up,zone:k>=80?'과매수':k<=20?'과매도':'',txt:k>=50?(up?'상승추세 속 상승':'상승추세 속 조정'):(up?'하락추세 속 반등':'하락추세 속 하락')}}

/* 확정 뒤 어느 이평까지 닿았나. 확정 때 이미 지나 있던 이평은 뺀다 */
function reachOf(A,o,tEnd){const L=o.L,ie=Math.max(o.ci,idxAt(A,tEnd));const hit=[],miss=[],past=[];
 for(const p of [10,20,60,120,240]){const m=A.ma[p];if(!m||!isFinite(m[o.ci]))continue;if(L?o.c>=m[o.ci]:o.c<=m[o.ci]){past.push(p);continue}
  let at=-1;for(let j=o.ci+1;j<=ie;j++)if(isFinite(m[j])&&(L?A.b[j].h>=m[j]:A.b[j].l<=m[j])){at=j;break}
  if(at>=0)hit.push({p,i:at,v:m[at],t:A.b[at].t});else miss.push({p,v:m[ie]})}
 return{hit,miss,past,ie}}

/* 확정 종가 진입, 손절은 패턴의 가격 끝, 목표는 도달 범위 안쪽 이평. 결과를 R로 */
function tradeOf(A,o,maxBars){const L=o.L,risk=Math.abs(o.c-o.last.px);const p=REACH[o.w].find(q=>A.ma[q]&&isFinite(A.ma[q][o.ci])&&(L?A.ma[q][o.ci]>o.c:A.ma[q][o.ci]<o.c));
 if(!p||!(risk>0)||(L?o.last.px>=o.c:o.last.px<=o.c))return null;const m=A.ma[p];const d0=Math.abs(m[o.ci]-o.c);
 for(let j=o.ci+1;j<Math.min(A.n,o.ci+1+(maxBars||120));j++){const b=A.b[j];if(L?b.l<=o.last.px:b.h>=o.last.px)return{p,out:'sl',R:-1,j,d0,risk};if(L?b.h>=m[j]:b.l<=m[j]){const x=L?Math.max(m[j],b.o):Math.min(m[j],b.o);return{p,out:'tp',R:(L?x-o.c:o.c-x)/risk,j,px:x,d0,risk}}}
 return{p,out:'open',d0,risk}}
const statKey=p=>`${p.tf}-${p.w}-${p.L?'L':'S'}-${p.kind==='triple'?'t':'d'}`;

/* 공식 성적(data/knowledge/wet-claims.json)에서 적중률과 비교값(%) */
function claim(opt,id){const c=opt.claims&&opt.claims.find(x=>x.id===id);return c&&c.all.n>=100?{hit:Math.round(c.all.hit*100),base:Math.round(c.all.base*100)}:null}
/* 메인. opt.claims: wet-claims.json 의 claims. M: {tf: analyzeTF 결과}, 구간 [t0,t1]은 봉 시작 시각. opt.stats: data/bt/explain-stats.json */
function explain(M,tf,t0,t1,opt){opt=opt||{};const A=M[tf];if(!A)return{ok:false,msg:'차트 데이터가 부족합니다.'};
 let i0=idxAt(A,Math.min(t0,t1)),i1=idxAt(A,Math.max(t0,t1));if(i0<0)i0=0;if(i1-i0<4)return{ok:false,msg:'구간이 너무 짧습니다. 봉 5개 이상을 골라 주십시오.'};
 if(i0<60)return{ok:false,msg:'이 구간 앞쪽 시세가 모자라 이평과 스토캐스틱을 계산할 수 없습니다. 더 뒤쪽 구간이나 작은 타임프레임을 골라 주십시오.'};
 const b=A.b,nm=NAME[tf],S=legsOf(A,i0,i1),secs=[],marks=[];
 const add=(k,title,lines,extra)=>{lines=lines.filter(Boolean);if(lines.length)secs.push(Object.assign({k,title,lines},extra||{}))};
 const rng=S.hi-S.lo,net=b[i1].c-b[i0].o;const live=i1>=A.n-1;
 const facts={from:when(b[i0].t,tf),to:when(b[i1].t,tf),bars:i1-i0+1,open:b[i0].o,close:b[i1].c,hi:S.hi,lo:S.lo,net:pc(b[i0].o,b[i1].c)};
 const legs=S.legs;const side=!legs.length||(legs.length>=3&&Math.abs(net)<0.35*rng);
 let g=legs.length?legs.reduce((x,y)=>y.size>x.size?y:x):null;
 if(!g){const L=b[i1].c>=b[i0].o;let a=i0,z=i0;for(let j=i0;j<=i1;j++){if(b[j].l<b[a].l)a=j;if(b[j].h>b[z].h)z=j}
  if(a<z)g={i0:a,i1:z,p0:b[a].l,p1:b[z].h,L:true};else if(z<a)g={i0:z,i1:a,p0:b[z].h,p1:b[a].l,L:false};else g={i0,i1,p0:L?b[i0].l:b[i0].h,p1:L?b[i1].h:b[i1].l,L};
  g.size=Math.abs(g.p1-g.p0);g.t0=b[g.i0].t;g.t1=b[g.i1].t}
 g=extendBack(A,g,i0,S.th);
 const L=g.L,up=L?'상승':'하락',B=L?'바닥':'천장',tEnd=b[g.i1].t+MS[tf];
 const li=LADDER.indexOf(tf);const below=(W.LINK_DOWN[tf]&&M[W.LINK_DOWN[tf]])?W.LINK_DOWN[tf]:null;
 const tfs=LADDER.filter((t,q)=>M[t]&&(q<=li||(below&&q<=LADDER.indexOf(below))));
 const O=originOf(M,tfs,g,tEnd,li),o=O.best;

 const cont=contOf(M,[tf].concat(tfs.filter(t=>t!==tf).reverse()),g,tEnd);
 /* 1. 구간 흐름 */
 {const ls=[];ls.push(`${facts.from}부터 ${facts.to}까지 ${nm} 봉 ${facts.bars}개입니다. 시가 ${fp(facts.open)}, 종가 ${fp(facts.close)}(${sp(facts.net)}), 고가 ${fp(S.hi)}, 저가 ${fp(S.lo)}입니다.`);
  if(legs.length>1)ls.push('흐름: '+legs.slice(-6).map(x=>`${when(x.t0,tf).slice(5)} ${fp(x.p0)} → ${fp(x.p1)} ${x.L?'상승':'하락'} ${sp(pc(x.p0,x.p1))}`).join(', ')+'.');
  if(g.back)ls.push(`가장 큰 움직임은 고르신 구간보다 앞인 ${when(g.t0,tf)}(${fp(g.p0)})에서 시작됐습니다. 근원은 그 자리에서 찾았습니다.`);
  if(side)ls.push(`오르내림에 비해 시작과 끝의 차이가 작은 횡보 구간입니다. 책은 상승 뒤의 횡보라면 박스 하단 매수와 상단 매도, 하락 끝의 횡보라면 단기 매매보다 모아 가는 전략을 권합니다(p.85~86).`);
  if(legs.length>=3)for(let q=legs.length-3;q>=0;q--){const[x,y,z]=[legs[q],legs[q+1],legs[q+2]];if(x.L!==z.L)continue;const y0=x.L?y.p1>x.p0:y.p1<x.p0,brk=x.L?z.p1>x.p1:z.p1<x.p1;if(y0&&brk){ls.push(`파동으로 보면 1파 ${fp(x.p0)}→${fp(x.p1)}, 2파 조정 ${fp(y.p1)}까지, 그 뒤 1파 ${x.L?'고점':'저점'}을 넘으며 3파가 ${fp(z.p1)}까지 갔습니다. 3파의 시작은 1파 ${x.L?'고점 돌파':'저점 이탈'}로 확인합니다(p.53~54).`);break}}
  add('flow','구간 흐름',ls)}

 /* 2. 배열 */
 const ig=Math.max(0,g.i0),ar=arrTxt(A,ig);let arr=null;
 {const ls=[];if(ar){arr=ar;const v=A.c[ig],m20=ar.m20,m60=ar.m60;const pos=v>Math.max(m20,m60)?'20·60이평 위':v<Math.min(m20,m60)?'20·60이평 아래':'20이평과 60이평 사이';
   ls.push(`${up}이 시작된 ${when(g.t0,tf)}에 ${nm} 이평은 ${ar.txt==='혼조'?'혼조였고':ar.txt+'이었고'} 캔들은 ${pos}였습니다(20이평 ${fp(m20)}, 60이평 ${fp(m60)}, 120이평 ${fp(ar.m120)}).`);
   const with_=L?ar.up>=3:ar.dn>=3,ctr=L?ar.dn>=3:ar.up>=3;
   if(with_)ls.push(`${up} 방향과 같은 배열이라 추세가 이어진 움직임으로 봅니다.`);
   if(ctr)ls.push(`배열과 반대 방향이라 처음에는 ${L?'반등':'눌림'}으로 보아야 하는 자리였습니다. 추세를 돌리려면 ${ar[L?'dn':'up']>=5?`5이평 ${L?'쌍바닥':'쌍봉'}이나 대파동 ${L?'쓰리바닥':'쓰리봉'}`:ar[L?'dn':'up']===4?`대파동 깔끔한 ${L?'쌍바닥':'쌍봉'}이나 중파동 ${L?'쓰리바닥':'쓰리봉'}`:`중파동 깔끔한 ${L?'쌍바닥':'쌍봉'}이나 소파동 ${L?'쓰리바닥':'쓰리봉'}`}이 필요합니다(${L?'p.180~186':'p.168~173'}).`);
   if(!with_&&!ctr)ls.push('배열이 엉켜 있어 이 차트만으로는 방향을 읽기 어렵고, 더 큰 차트에서 근원을 찾아야 합니다(p.84~86·197~199).');
   const turns=[20,60].map(p=>{const m=A.ma[p];if(!m)return null;const s=j=>Math.sign(m[j]-m[j-3]);if(s(g.i0)===(L?1:-1))return null;for(let j=g.i0+1;j<=i1;j++)if(s(j)===(L?1:-1))return`${p}이평은 ${when(b[j].t,tf)}`;return null}).filter(Boolean);
   if(turns.length)ls.push(`구간 안에서 기울기가 ${L?'위':'아래'}로 돌아선 시각: ${turns.join(', ')}.`)}
  else ls.push('긴 이평을 계산할 만큼 앞쪽 시세가 쌓이지 않아 배열은 판정하지 않았습니다.');
  add('arr','이평 배열',ls)}

 /* 3. 힘의 근원 */
 const X=o&&M[o.tf];const miss=[];
 {const ls=[];if(o){const xs=o.list.map(s=>`${when(X.b[s.iExt].t,o.tf)} %K ${f1(s.ext)}(%D ${f1(X.st[o.w].d[s.iExt])}, ${L?'저가':'고가'} ${fp(s.px)}, 너비 ${s.e-s.s+1}봉)`);
   ls.push(o.ongoing?`새로 생긴 힘이 아니라, 이미 진행 중이던 ${NAME[o.tf]} ${o.name}의 ${up} 힘이 이어진 구간입니다. 고르신 차트에서 근거가 안 보이면 더 큰 차트에서 근원을 찾습니다(p.197~199). 기준 차트는 ${NAME[o.tf]}입니다.`:`${NAME[o.tf]} ${o.name}에서 나온 힘입니다. 그래서 이 구간의 기준 차트는 ${NAME[o.tf]}입니다(p.191·194).`);
   ls.push(`${L?'바닥':'봉우리'} 값: ${xs.join(' → ')}.`);
   ls.push(`%K가 %D를 ${L?'위':'아래'}로 넘어 확정된 때는 ${when(X.b[o.ci].t,o.tf)} 봉 마감, 종가 ${fp(o.c)}입니다.${o.ongoing?'':` 그때 이미 전체 ${up}의 ${Math.max(0,Math.round(o.prog*100))}%가 지나 있었습니다.`}`);
   if(o.div)ls.push(`${REFN[o.w]}은 ${fp(o.ref[0])} → ${fp(o.ref[1])}로 ${L?'낮아졌는데':'높아졌는데'} ${WN[o.w]}은 ${L?'높아진':'낮아진'} ${up} 다이버전스입니다${o.w==='big'?'. 책이 가장 강하다고 하는 신호입니다(p.188)':'(p.106~108)'}.`);
  {const c=o.div&&o.w==='big'&&claim(opt,'C4');if(c)ls.push(`다만 과거 BTC에서 대파동 다이버전스 뒤 추세가 바뀐 비율은 ${c.hit}%로 신호가 없던 때 ${c.base}%보다 높지 않았습니다. 단독 신호로 믿으면 안 됩니다.`)}
   if(o.kind==='double'&&o.counted)ls.push(`책의 강도 6단계로는 ${o.grade}단계입니다(1이 가장 강함, p.123~126).`);
   o.notes.forEach(x=>ls.push(x+'.'));
   const same=O.all.filter(p=>p!==o&&p.kind!=='single'&&p.counted&&RK[p.tier]>=2&&p.prog<=0.7).sort((x,y)=>y.score-x.score).slice(0,4);
   if(!o.ongoing)ls.push(`움직인 기간은 ${NAME[o.tf]} 봉 ${Math.max(1,Math.round((tEnd-g.t0)/MS[o.tf]))}개로, 책이 말하는 ${WN[o.w]}의 추세 봉 수 약 ${TREND[o.w]}개와 견주어 고른 근원입니다(p.226~227).`);
   if(same.length)ls.push(`시작점에서 함께 나온 패턴: ${same.map(p=>`${p.short}(${p.dir})`).join(', ')}.`);
   if(o.tier!=='A')ls.push('모양이 깔끔하지 않아 근원으로 확신하기 어렵습니다. 책은 애매한 패턴이면 그 자리를 놓아주라고 합니다(p.226).')}
  else{const one=O.all.filter(p=>p.kind==='single'&&p.w!=='small').slice(0,3),late=O.all.filter(p=>p.kind!=='single'&&p.prog>0.7);
   ls.push(`${tfs.map(t=>NAME[t]).join('·')}에서 이 ${up}이 시작된 자리를 봤지만, 책 기준에 맞는 ${L?'쌍바닥·쓰리바닥':'쌍봉·쓰리봉'}을 찾지 못했습니다. ${cont?'다만 추세가 이어지는 공식에는 맞습니다.':'이론으로 미리 알기 어려웠던 움직임입니다.'}`);
   if(one.length)ls.push(`있었던 것은 ${one.map(p=>`${NAME[p.tf]} ${p.name}`).join(', ')}입니다. ${B} 하나로 나온 움직임은 추세 전환으로 보기 어렵습니다(p.233).`);
   if(late.length)ls.push(`${jo(late.slice(0,2).map(p=>p.short).join(', '),'은','는')} 움직임이 70% 넘게 지난 뒤에야 확정되어 근원으로 세지 않았습니다.`);
   if(!cont)miss.push('근원 패턴이 없는 움직임이라, 이 구간은 매매하지 않는 것이 이론에 맞습니다.')}
  if(cont)ls.push(`추세 지속 공식: ${NAME[cont.p.tf]} ${cont.ar.txt}에서 캔들이 ${cont.pos}에 있을 때 ${cont.p.name}이 나왔습니다. 배열과 같은 방향이면 이 정도 패턴으로도 추세가 이어질 수 있습니다(${cont.pg}).`);
  add('origin','힘의 근원',ls)}

 /* 4. 도달 범위 */
 let R=null,trade=null;if(o){R=reachOf(X,o,b[g.i1].t+MS[tf]-1);trade=tradeOf(X,o,120);const[r1,r2]=REACH[o.w],ls=[];const far=R.hit[R.hit.length-1];const nmo=NAME[o.tf];
  const inPast=R.past.includes(r1)&&R.past.includes(r2);
  if(inPast)ls.push(`확정 때 캔들이 이미 ${r1}·${r2}이평 ${L?'위':'아래'}에 있었습니다. 이평까지의 ${L?'반등':'눌림'}이 아니라 추세가 이어지는 자리였으므로, 목표는 이평보다 직전 ${L?'고점':'저점'}과 큰 차트의 이평에서 찾습니다.`);
  else{ls.push(`${WN[o.w]} 패턴의 힘은 ${r1}~${r2}이평까지 갑니다(p.${o.w==='big'?'160~164':o.w==='mid'?'155~159':'151~154'}).${R.past.includes(r1)?` 확정 때 ${r1}이평은 이미 지나 있었습니다.`:''}`);
   const get=p=>R.hit.find(x=>x.p===p);const h1=get(r1),h2=get(r2);
   const says=[r1,r2].filter(p=>!R.past.includes(p)).map(p=>{const h=get(p);if(h)return`${nmo} ${p}이평에는 ${when(h.t,o.tf)}에 ${fp(h.v)}에서 닿았습니다`;const m=R.miss.find(x=>x.p===p);return m?`${nmo} ${p}이평(${fp(m.v)})에는 닿지 못했습니다`:null}).filter(Boolean);
   if(says.length)ls.push(says.join('. ')+'.');
   const okR=(R.past.includes(r1)||h1)&&(R.past.includes(r2)||h2);if(okR&&far&&far.p>r2)ls.push(`범위를 넘어 ${far.p}이평까지 갔습니다. ${WN[o.w]} 하나의 힘보다 컸다는 뜻이라 더 큰 차트의 힘이 함께 실렸는지 봐야 합니다.`);
   const first=!h1&&!R.past.includes(r1);if(first&&!live&&!o.ongoing)miss.push(`최소 도달 자리인 ${nmo} ${r1}이평에도 닿지 못했습니다.`);
   /* 범위 안에서 어디까지였는지의 이유 */
   const bg=BIGGER[o.w];const why=[];if(bg){const w=waveTxt(X,bg,o.ci);if(w){const stuck=L?w.k<=20:w.k>=80;if(stuck)why.push(`한 단계 큰 ${WN[bg]} %K가 ${f1(w.k)}로 ${L?'과매도권':'과매수권'}에 머물러 있어 가까운 ${r1}이평까지만 보는 조건이었습니다(p.154~155·158)`);else why.push(`한 단계 큰 ${WN[bg]} %K는 ${f1(w.k)}로 ${L?'과매도권':'과매수권'} 밖이라 ${r2}이평까지 열려 있었습니다(p.156~158)`)}}
   const m2=X.ma[20][o.ci],m6=X.ma[60][o.ci],at=X.atr[o.ci];if(o.w==='mid'&&isFinite(m6)&&Math.abs(m6-m2)>4*at)why.push('20이평과 60이평 사이가 많이 벌어져 중파동 힘으로는 60이평이 먼 자리였습니다(p.240)');
   if(o.w==='big'&&!o.enough&&o.wb<MINW.big)why.push('두 번째 너비가 좁아 60이평까지만 보는 모양이었습니다(p.161·163)');
   why.forEach(x=>ls.push(x+'.'))}
  const st=opt.stats&&opt.stats[statKey(o)];if(st&&st.n>=30&&o.tier==='A'&&!o.ongoing&&trade)ls.push(`과거 성적: 같은 종류(${NAME[o.tf]} ${WN[o.w]} ${o.kind==='triple'?(L?'쓰리바닥':'쓰리봉'):(L?'쌍바닥':'쌍봉')})에서 확정 뒤 ${L?'저점':'고점'}을 깨지 않고 첫 목표 이평에 닿은 경우는 BTC ${st.n}번 중 ${Math.round(st.hit*100)}%입니다. 신호 없이 비슷한 거리에서 들어간 경우는 ${Math.round(st.p0*100)}%라 ${st.hit-st.p0>=0.05?'신호 쪽이 높았습니다':st.hit-st.p0<=-0.05?'신호 쪽이 오히려 낮았습니다':'차이가 거의 없었습니다'}.`);
  add('reach','어디까지 갈 힘이었나',ls)}

 /* 5. 힘의 소멸 */
 let ex=null;if(o){const ls=[];const wn=NEXT[o.w]||'small';const eA=o.w==='small'&&W.LINK_DOWN[o.tf]&&M[W.LINK_DOWN[o.tf]]?M[W.LINK_DOWN[o.tf]]:X,ew=o.w==='small'?'mid':wn;const tMax=A.b[A.n-1].t+MS[tf];
  const te=(()=>{const q=eA.b;let e=Math.max(0,idxAt(eA,g.t1)),z=idxAt(eA,g.t1+MS[tf]-1),r=e;for(let j=e;j<=z;j++)if(L?q[j].h>q[r].h:q[j].l<q[r].l)r=j;return q[r].t})();
  ex=turnPattern(eA,ew,te,g.p1,!L,tMax);const opp=L?'쌍봉':'쌍바닥',Bo=L?'봉우리':'바닥';const en=`${NAME[eA.tf]} ${WN[ew]}`;
  /* 확정부터 끝까지 작은 파동이 몇 번 움직였나 */
  if(o.w!=='small'){let cnt=0,on=false;const sq=X.st[wn],z=idxAt(X,g.t1);for(let j=Math.max(1,o.last.iExt);j<=z;j++){const u=L?sq.k[j]>sq.d[j]:sq.k[j]<sq.d[j];if(u&&!on)cnt++;on=u}
   if(cnt)ls.push(`${NAME[o.tf]} ${WN[wn]}은 끝점까지 ${cnt}번 ${L?'올랐습니다':'내렸습니다'}. 책은 깔끔한 패턴 뒤 한 단계 작은 파동이 같은 방향으로 최소 3개 파동을 만든다고 봅니다(p.226).`)}
  if(ex&&ex.kind!=='single'&&ex.counted&&RK[ex.tier]>=2)ls.push(`${when(ex.last?eA.b[ex.last.iPx].t:te,eA.tf)} ${fp(g.p1)} 부근에서 ${en} ${ex.dir} ${ex.kind==='triple'?(L?'쓰리봉':'쓰리바닥'):opp}이 만들어졌고 ${when(eA.b[ex.ci].t,eA.tf)} 봉에서 확정됐습니다. ${o.w==='small'?'소파동보다 작은 파동은 없어 한 차트 아래에서 본 반대 패턴이며,':'근원보다 한 단계 작은 파동의 반대 패턴이라'} 책 기준으로 힘이 끝난 자리입니다(p.195~196).`);
  else if(ex){ls.push(`끝점 ${fp(g.p1)}에서 ${en}은 ${ex.kind==='single'?`${Bo} 하나만 만들었습니다`:`애매한 ${opp}만 만들었습니다`}. 책이 말하는 힘의 소멸(${opp})은 뚜렷하지 않았습니다(p.195~196).`);miss.push(`끝나는 자리에서 ${en} 깔끔한 ${opp}이 나오지 않아 익절 시점을 이론만으로 잡기 어려웠습니다.`)}
  else ls.push(live||idxAt(eA,te)>=eA.n-6?`아직 ${en} ${opp}이 확정되지 않았습니다. 그것이 나오면 이 ${up} 힘은 끝난 것으로 봅니다(p.195~196).`:`끝점 ${fp(g.p1)} 바로 뒤에는 ${en} 반대 패턴이 확정되지 않았습니다.`);
  {const c=o.w==='big'&&!live&&claim(opt,'D1');if(c)ls.push(`다만 과거 BTC에서 이 신호 뒤 ${L?'내려간':'올라간'} 비율은 ${c.hit}%로 신호가 없던 때 ${c.base}%와 거의 같았습니다. 익절 자리로는 쓰되 이것만 보고 반대로 들어갈 근거는 아닙니다.`)}
  add('end','힘이 끝난 자리',ls)}

 /* 6. 위 차트와의 관계 */
 {const ls=[];const bt=o?o.tf:tf,bi=LADDER.indexOf(bt);const u=LADDER.slice(0,bi).reverse().find(t=>M[t]&&MS[t]>=4*MS[bt])||LADDER.slice(0,bi).reverse().find(t=>M[t]);
  if(u){const U=M[u],j=closedAt(U,g.t0+MS[tf]);const wb=j>60&&waveTxt(U,'big',j),wm=j>60&&waveTxt(U,'mid',j);
   if(wb&&wm){ls.push(`한 차트 위 ${NAME[u]}에서 시작 시점 대파동은 %K ${f1(wb.k)} / %D ${f1(wb.d)}(${wb.txt}${wb.zone?', '+wb.zone:''}), 중파동은 %K ${f1(wm.k)} / %D ${f1(wm.d)}(${wm.txt}${wm.zone?', '+wm.zone:''})이었습니다.`);
    const w=wb.up===L;ls.push(w?`큰 힘과 같은 방향의 ${up}이었습니다.`:`큰 힘은 반대였습니다. 이럴 때 작은 차트의 ${up}은 ${L?'반등':'눌림'}으로 보고, 더 큰 차트가 돌아서기 전에는 추세 전환으로 예측하지 않습니다(p.215).`);
    const j2=closedAt(U,tEnd),w2=j2>j&&waveTxt(U,'big',j2);if(w2&&w2.up!==wb.up)ls.push(`다만 이 움직임이 끝날 때는 ${NAME[u]} 대파동도 ${w2.up?'상승':'하락'}으로 돌아서 있었습니다(%K ${f1(w2.k)}).`)}}
  const bk=O.back.filter(q=>!o||MS[q.tf]>MS[o.tf]);if(bk.length&&!(o&&o.ongoing)){const q=bk[0];ls.push(`배경 힘: ${when(M[q.tf].b[q.ci].t,q.tf)}에 확정된 ${NAME[q.tf]} ${q.name}의 ${up} 힘이 이미 진행 중이었습니다.`)}
  const dn=o&&W.LINK_DOWN[o.tf];if(dn&&M[dn]&&o){const D=M[dn],s=waveTxt(X,'small',o.ci),j=closedAt(D,o.t),d=j>60&&waveTxt(D,'big',j);if(s&&d)ls.push(`파동 짝: 확정 시점 ${NAME[o.tf]} 소파동 %K ${f1(s.k)}(${s.up?'상승':'하락'}), ${NAME[dn]} 대파동 %K ${f1(d.k)}(${d.up?'상승':'하락'})으로 ${s.up===d.up?'맞물렸습니다':'엇갈렸습니다'}(p.115~118).`)}
  add('link','타임프레임 연계',ls)}

 /* 7. 거래량과 끝 모양 */
 {const ls=[];const peak=(c)=>{let r=c;for(let j=Math.max(0,c-2);j<=Math.min(A.n-1,c+2);j++)if(A.rv[j]>A.rv[r])r=j;return r};const s=peak(g.i0),e=peak(g.i1);
  const tail=(j,low)=>{const x=b[j],body=Math.abs(x.c-x.o),t=low?Math.min(x.o,x.c)-x.l:x.h-Math.max(x.o,x.c);return t>=body&&t>=0.35*(x.h-x.l)};
  ls.push(`시작점 부근 거래량은 20봉 평균의 ${A.rv[s].toFixed(1)}배, 끝점 부근은 ${A.rv[e].toFixed(1)}배였습니다.`);
  if(A.rv[s]>=2)ls.push(`시작점에 거래량이 크게 붙고${tail(g.i0,L)?` ${L?'아래꼬리':'윗꼬리'}도 길어`:''} 앞선 ${L?'하락':'상승'}의 끝자락 모습이 나왔습니다(p.229~232).`);
  else if(o&&o.w!=='small')ls.push(`시작점에 거래량이 눈에 띄게 늘지는 않아, 거래량만으로는 바닥·천장을 확인하기 어려웠습니다(p.232).`);
  if(A.rv[e]>=2&&!live)ls.push('끝점에서도 거래량이 터졌습니다. 3파의 끝에서 자주 보이는 모습입니다(p.53~55).');
  const ph=W.phaseAt(A,i1);if(ph)ls.push(`구간이 끝날 때 ${nm} 국면은 '${ph.ph}'입니다. ${ph.amd?ph.amd.txt+'. ':''}국면 이름은 사용자 매매 원칙의 분류이며 책에는 없습니다.`);
  add('vol','거래량과 국면',ls)}

 /* 8. 중간에 나온 반대 신호 */
 {const ls=[];const seen=[];for(const w of ['big','mid'])for(let j=g.i0+1;j<g.i1;j++){if(!crossed(A.st[w],j,!L))continue;const p=patternAt(A,w,j,!L);if(!p||p.tier!=='A')continue;const left=Math.abs(pc(A.c[j],g.p1));if((L?g.p1>A.c[j]:g.p1<A.c[j])&&Math.abs(g.p1-A.c[j])>=1.5*A.atr[j])seen.push({p,left,j})}
  seen.sort((x,y)=>y.left-x.left);seen.slice(0,2).forEach(x=>{const rest=L?x.p.last.px<g.p1:x.p.last.px>g.p1;ls.push(`${when(b[x.j].t,tf)} ${nm} ${x.p.name}이 확정됐지만 가격은 ${up} 방향으로 ${x.left.toFixed(1)}% 더 갔습니다. ${rest&&o&&LADDER.indexOf(o.tf)<li?`${NAME[o.tf]} 힘이 더 컸기 때문으로 봅니다(p.215)`:'이 신호만 보고 반대로 들어갔다면 틀렸을 자리입니다'}.`)});
  if(ls.length)miss.push(...ls)}

 /* 9. 배울 점 */
 {const ls=[];if(o&&trade&&!o.ongoing){const nmo=NAME[o.tf];
   if(trade.out==='tp')ls.push(`확정 종가 ${fp(o.c)}에 들어가 ${L?'저점':'고점'} ${fp(o.last.px)}에 손절을 두었다면, 첫 목표 ${nmo} ${trade.p}이평(${fp(trade.px)})에 먼저 닿아 ${trade.R>=0?'+':''}${trade.R.toFixed(1)}R입니다(비용 제외).${trade.R<1?' 손익비가 1보다 작아 확정을 기다리면 늦은 자리였습니다.':''}`);
   else if(trade.out==='sl')ls.push(`확정 종가 ${fp(o.c)}에 들어가 ${L?'저점':'고점'} ${fp(o.last.px)}에 손절을 두었다면, 첫 목표 ${nmo} ${trade.p}이평에 닿기 전에 손절(-1R)이었습니다.`);
   else ls.push(`확정 종가 ${fp(o.c)} 기준으로 첫 목표 ${nmo} ${trade.p}이평과 손절 ${fp(o.last.px)} 중 어느 쪽도 아직 닿지 않았습니다.`)}
  if(o&&!o.ongoing&&o.prog>=0.4)ls.push(`확정을 기다리면 움직임의 ${Math.round(o.prog*100)}%를 놓칩니다. 두 번째 ${L?'바닥':'봉우리'}이 만들어질 때 한 차트 아래의 ${B} 패턴으로 미리 준비해야 하는 자리였습니다(p.113·126).`);
  if(o&&!o.ongoing&&o.tier==='A'&&ex&&ex.kind!=='single'&&RK[ex.tier]>=2)ls.push(`외울 순서: ${o.short} → ${REACH[o.w].join('~')}이평 → ${NAME[ex.tf]} ${WN[ex.w]} ${ex.kind==='triple'?(L?'쓰리봉':'쓰리바닥'):(L?'쌍봉':'쌍바닥')}에서 종료.`);
  add('learn','배울 점',ls)}
 if(miss.length)secs.splice(secs.findIndex(x=>x.k==='learn')<0?secs.length:secs.findIndex(x=>x.k==='learn'),0,{k:'miss',title:'이론과 맞지 않거나 애매한 점',lines:miss});

 /* 10. 그 뒤 */
 if(!live){const z=Math.min(A.n-1,i1+Math.max(20,Math.round((i1-i0)/2)));let h=i1+1,l=i1+1;for(let j=i1+1;j<=z;j++){if(b[j].h>b[h].h)h=j;if(b[j].l<b[l].l)l=j}
  add('after','고르신 구간 뒤',[`이후 ${z-i1}봉 동안 고가 ${fp(b[h].h)}(${sp(pc(b[i1].c,b[h].h))}), 저가 ${fp(b[l].l)}(${sp(pc(b[i1].c,b[l].l))}), 마지막 종가 ${fp(b[z].c)}(${sp(pc(b[i1].c,b[z].c))})입니다.`])}

 /* 한 줄 결론 */
 const mv=`${fp(g.p0)} → ${fp(g.p1)}(${sp(pc(g.p0,g.p1))}) ${up}`;let head;
 if(o){const[q1,q2]=REACH[o.w];const far=R&&(R.hit.filter(x=>x.p===q1||x.p===q2).pop());const over=R&&far&&far.p===q2&&R.hit.filter(x=>x.p>q2).pop();const past2=R&&R.past.includes(q1)&&R.past.includes(q2),past1=R&&R.past.includes(q1);const exOK=ex&&ex.kind!=='single'&&ex.counted&&RK[ex.tier]>=2;
  head=`${mv}은 ${o.ongoing?'이미 진행 중이던 ':''}${NAME[o.tf]} ${o.name}의 힘입니다${o.tier==='A'?'':'(모양은 애매함)'}. ${over?`${NAME[o.tf]} ${q2}이평을 넘어 ${over.p}이평까지 갔고`:far?`${NAME[o.tf]} ${far.p}이평까지 갔고`:past2?'이미 이평을 넘어선 자리라 추세가 이어진 움직임이고':past1?`${q1}이평은 넘어섰지만 ${q2}이평에는 닿지 못했고`:'목표 이평에는 닿지 못했고'}, ${exOK?`${NAME[ex.tf]} ${WN[ex.w]} ${ex.kind==='triple'?(L?'쓰리봉':'쓰리바닥'):(L?'쌍봉':'쌍바닥')}에서 끝났습니다`:live&&!exOK?'힘이 끝났다는 신호는 아직 없습니다':'끝나는 자리의 반대 패턴은 뚜렷하지 않았습니다'}.`}
 else head=cont?`${mv}은 새 근원이 아니라 ${NAME[cont.p.tf]} ${cont.ar.txt} 추세가 이어진 움직임입니다. ${cont.p.name}이 신호였습니다.`:`${mv}은 책 기준에 맞는 근원 패턴을 찾지 못한 움직임입니다.`;
 if(side)head=`횡보 구간입니다(${fp(S.lo)}~${fp(S.hi)}). 가장 큰 움직임인 `+head;

 /* 값 표: 시작 시점, 큰 TF부터 */
 const table=tfs.map(t=>{const Q=M[t],j=closedAt(Q,g.t0+MS[tf]);if(j<30)return null;const a=arrTxt(Q,j);const c=w=>{const x=waveTxt(Q,w,j);return x?{k:f1(x.k),d:f1(x.d),up:x.up}:null};return{tf:t,name:NAME[t],arr:a?a.txt:'–',big:c('big'),mid:c('mid'),small:c('small'),base:!!(o&&o.tf===t)}}).filter(Boolean);
 marks.push({t:g.t0,L,txt:L?'시작':'시작',p:g.p0,start:true},{t:g.t1,L,txt:'끝',p:g.p1,start:false});
 return{ok:true,tf,head,facts,secs,table,marks,leg:g,side,live,origin:o,cont,exhaust:ex,reach:R,trade,t0:b[i0].t,t1:b[i1].t,baseTf:o?o.tf:null}}

/* 이 구간을 설명하는 데 필요한 TF: 고른 TF와 그 위 전부, 한 차트 아래까지 */
function needTfs(tf){const li=LADDER.indexOf(tf),d=W.LINK_DOWN[tf];return LADDER.filter((t,q)=>q<=li||(d&&q<=LADDER.indexOf(d)))}
/* 거래소 봉으로 TF별 봉 만들기. get(iv, startMs, endMs) → 오름차순 [{t,o,h,l,c,v}] (iv는 Binance 표기) */
const IV={W:'1w',D:'1d','720':'12h','360':'6h','240':'4h','120':'2h','60':'1h','30':'30m'};
const SRC={'3D':['D',3],'2D':['D',2],'10':['5',2]};
async function bars(get,tf,a,b){a=Math.max(15e11,a);if(SRC[tf]){const[k,n]=SRC[tf];void n;return W.resample(await get(k==='5'?'5m':'1d',a,b),MS[tf])}return get(IV[tf],a,b)}
async function loadM(get,tf,t0,t1,now){const M={},span=t1-t0,pad=Math.max(span*0.5,40*MS[tf]);const end=Math.min(now,t1+Math.max(40*MS[tf],span*0.6));
 /* 1D는 2D·3D와 함께 쓰므로 한 번만 받는다 */let day=null;const D=()=>day||(day=get('1d',Math.max(15e11,t0-pad-1000*864e5),end));
 await Promise.all(needTfs(tf).map(async t=>{try{let x=t==='D'?await D():t==='2D'||t==='3D'?W.resample(await D(),MS[t]):await bars(get,t,t0-pad-(t===tf?560:330)*MS[t],end);
   x=x.filter(q=>q.t<=now);if(x.length<80)return;const A=W.analyzeTF(x,t);A.lc=x[x.length-1].t+MS[t]<=now?x.length-1:x.length-2;/* 마감된 마지막 봉 */M[t]=A}catch(e){if(t===tf)throw e}}));
 return M}
G.WETX={explain,patternAt,crossed,tradeOf,statKey,legsOf,needTfs,loadM,bars,LADDER,NAME,when,IV,REACH,WN,fp};
})(typeof window!=='undefined'?window:globalThis);
if(typeof module!=='undefined')module.exports=globalThis.WETX;
