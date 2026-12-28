/* '구간 설명' 탭 — 차트에서 시작 봉과 끝 봉을 누르면 explain.js 가 파동에너지 이론 순서로 설명한다.
   시세: Binance 현물(막히면 Bybit 선물). 차트 색·이평·스토캐스틱은 사용자 TradingView 지표 고정 규칙을 따른다.
   주소로 바로 열기: #ex=BTCUSDT,240,2026-12-20T09:00,2026-12-28T09:00 (한국 시각) */
(function(G){
const X=G.WETX,W=G.WET,MS=W.MS,KST=9*36e5,T=t=>Math.floor((t+KST)/1e3);
const gv=n=>{try{return Function('return typeof '+n+"!=='undefined'?"+n+':null')()}catch(x){return null}};
const e=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const $=q=>document.getElementById(q);
const SYMS=[['BTCUSDT','BTC'],['ETHUSDT','ETH'],['SOLUSDT','SOL']],MA=[5,10,20,60,120,240],WV=['small','mid','big','w40','w80'];
const EX=[['2020년 3월 폭락','BTCUSDT','D','2020-02-10T09:00','2020-03-20T09:00'],['2022년 바닥 뒤 상승','BTCUSDT','D','2022-10-20T09:00','2023-02-20T09:00'],['2024년 8월 급락','BTCUSDT','240','2024-07-28T09:00','2024-08-08T09:00'],['2021년 5월 급락','BTCUSDT','D','2021-04-20T09:00','2021-06-01T09:00']];
let sym='BTCUSDT',tf='240',A=null,ch=null,st=null,cs=null,ks={},sel=[],res=null,run=0,STATS=null,built=false,SRCN='Binance 현물';
const toIn=t=>new Date(t+KST).toISOString().slice(0,16),fromIn=v=>v?Date.parse(v+(v.length<=16?':00':'')+'+09:00'):NaN;

/* 시세: 1000봉씩 창을 나눠 동시에 받는다 */
const BMS={'1w':6048e5,'1d':864e5,'12h':432e5,'6h':216e5,'4h':144e5,'2h':72e5,'1h':36e5,'30m':18e5,'5m':3e5},BY={'1w':'W','1d':'D','12h':'720','6h':'360','4h':'240','2h':'120','1h':'60','30m':'30','5m':'5'};
async function one(s,iv,a,b,by){const u=by?`https://api.bybit.com/v5/market/kline?category=linear&symbol=${s}&interval=${BY[iv]}&limit=1000&start=${a}&end=${b}`:`https://data-api.binance.vision/api/v3/klines?symbol=${s}&interval=${iv}&limit=1000&startTime=${a}&endTime=${b}`;
 const r=await fetch(u);if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();if(by&&j.retCode!==0)throw new Error(j.retMsg);return(by?j.result.list:j).map(x=>({t:+x[0],o:+x[1],h:+x[2],l:+x[3],c:+x[4],v:+x[5]}))}
async function many(s,iv,a,b,by){const w=1000*BMS[iv],q=[];a=Math.floor(a);b=Math.floor(b);for(let x=a;x<=b;x+=w)q.push(one(s,iv,x,Math.min(b,x+w-1),by));const m=new Map();(await Promise.all(q)).flat().forEach(x=>m.set(x.t,x));return[...m.values()].sort((x,y)=>x.t-y.t)}
const getter=s=>async(iv,a,b)=>{try{const r=await many(s,iv,a,b,false);SRCN='Binance 현물';return r}catch(x){const r=await many(s,iv,a,b,true);SRCN='Bybit 선물';return r}};

function build(){built=true;$('exBody').innerHTML=`<style>
 #exCh,#exSt{position:relative}#exSel{position:absolute;top:0;bottom:0;background:rgba(214,173,98,.16);border-left:2px solid var(--ac);border-right:2px solid var(--ac);pointer-events:none;z-index:3;display:none}
 .exr{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.exr button{padding:6px 12px;min-height:36px}.exr button.on{border-color:var(--ac);color:var(--ac)}.exr button.pri.on{color:#1b1407}
 .exr input{width:auto;flex:1 1 190px;max-width:240px}.exs h3{margin:18px 0 6px;color:var(--ac)}.exs p{margin:0 0 6px;font-size:15px;line-height:1.7}
 .exs .ms{border-left:3px solid var(--dn);padding-left:10px}#exHead{font-size:18px;font-weight:700;line-height:1.55;margin:0}</style>
 <div class="card"><div class="exr" style="justify-content:space-between;margin-bottom:8px"><div class="exr" id="exSym">${SYMS.map(x=>`<button data-s="${x[0]}">${x[1]}</button>`).join('')}</div><button id="exNow">최근으로</button></div>
 <div class="exr" id="exTf" style="margin-bottom:8px">${X.LADDER.map(k=>`<button data-k="${k}">${X.NAME[k]}</button>`).join('')}</div>
 <p id="exMsg" style="margin:0 0 8px;font-size:15px" aria-live="polite"></p>
 <div id="exWrap" style="position:relative"><div id="exSel"></div><div id="exCh" style="height:360px"></div><div id="exSt" style="height:260px;margin-top:4px"></div></div>
 <div class="exr" style="margin-top:12px"><input type="datetime-local" id="exA" aria-label="구간 시작(한국 시각)"><span>부터</span><input type="datetime-local" id="exB" aria-label="구간 끝(한국 시각)"><span>까지</span><button class="pri" id="exGo">설명 보기</button></div>
 <div class="exr" style="margin-top:10px"><span class="mut" style="font-size:13px">연습 구간</span>${EX.map((x,i)=>`<button data-x="${i}">${x[0]}</button>`).join('')}</div></div>
 <div id="exOut" class="exs" style="margin-top:14px"></div>`;
 $('exSym').onclick=v=>{const b=v.target.closest('button');if(b){sym=b.dataset.s;clear();draw()}};
 $('exTf').onclick=v=>{const b=v.target.closest('button');if(b){tf=b.dataset.k;const keep=res&&res.ok;if(!keep)sel=[];draw(keep?mid():null)}};
 $('exNow').onclick=()=>{clear();draw()};
 $('exGo').onclick=()=>{const a=fromIn($('exA').value),b=fromIn($('exB').value);if(!isFinite(a)||!isFinite(b)){msg('시작과 끝 시각을 모두 넣어 주십시오.',1);return}go(Math.min(a,b),Math.max(a,b))};
 $('exBody').addEventListener('click',v=>{const b=v.target.closest('[data-x]');if(b){const x=EX[+b.dataset.x];sym=x[1];tf=x[2];go(fromIn(x[3]),fromIn(x[4]))}const q=v.target.closest('[data-base]');if(q){tf=q.dataset.base;draw(mid()).then(()=>$('exWrap').scrollIntoView({block:'center'}))}});
 new ResizeObserver(()=>{if(ch&&$('exCh').clientWidth){ch.applyOptions({width:$('exCh').clientWidth});st.applyOptions({width:$('exSt').clientWidth});place()}}).observe($('exWrap'))}
const HINT='차트에서 설명받을 구간의 시작 봉과 끝 봉을 차례로 눌러 주십시오.';
function msg(t,bad){const m=$('exMsg');m.textContent=t;m.className=bad?'dn':'mut'}
function clear(){sel=[];res=null;run++;$('exOut').innerHTML=''}
/* 기준 차트로 볼 때는 근원 패턴의 첫 바닥(봉우리)부터 보이게 한다 */
function mid(){const o=res&&res.ok&&res.origin;return res&&res.ok?[Math.min(res.t0,res.leg.t0,o&&o.tf===tf?res.M[o.tf].b[o.list[0].iPx].t:Infinity),res.t1]:sel.length>1?sel:null}
function btns(){$('exSym').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.s===sym));$('exTf').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.k===tf))}

function mk(){const LC=G.LightweightCharts;if(!LC)return false;const opt=h=>({height:h,layout:{background:{color:'#121826'},textColor:'#8b96ad',fontFamily:'Pretendard'},grid:{vertLines:{color:'#1b2336'},horzLines:{color:'#1b2336'}},timeScale:{timeVisible:true,borderColor:'#263049',rightOffset:4},rightPriceScale:{borderColor:'#263049',minimumWidth:70},crosshair:{mode:0},handleScroll:{vertTouchDrag:false}});
 if(ch){ch.remove();st.remove()}ch=LC.createChart($('exCh'),opt(360));st=LC.createChart($('exSt'),opt(260));st.priceScale('right').applyOptions({scaleMargins:{top:0.04,bottom:0.03}});
 const up=gv('CUP')||'#FFD400',dn=gv('CDN')||'#F23645';cs=ch.addCandlestickSeries({upColor:up,downColor:dn,borderVisible:false,wickUpColor:up,wickDownColor:dn});
 let lock=false;[[ch,st],[st,ch]].forEach(([a,b])=>a.timeScale().subscribeVisibleLogicalRangeChange(r=>{place();if(lock||!r)return;lock=true;b.timeScale().setVisibleLogicalRange(r);lock=false}));
 [ch,st].forEach(c=>c.subscribeClick(p=>{if(p.logical==null||!A)return;const i=Math.max(0,Math.min(A.n-1,Math.round(p.logical)));pick(A.b[i].t)}));return true}
function pick(t){if(sel.length!==1){clear();sel=[t];msg('이제 끝 봉을 눌러 주십시오.');mark();place();return}
 const a=Math.min(sel[0],t),b=Math.max(sel[0],t);go(a,b,true)}

let dr=0;
async function draw(rg){const id=++dr;btns();if(!mk()){msg('차트 라이브러리를 불러오지 못했습니다. 아래에 시각을 넣으면 설명은 볼 수 있습니다.',1);return}
 if(!rg&&!res)msg('시세를 불러오는 중입니다.');const now=Date.now(),ms=MS[tf];const span=rg?rg[1]-rg[0]:0;const a=(rg?rg[0]-Math.max(span*0.5,60*ms):now-600*ms)-250*ms,b=rg?Math.min(now,rg[1]+Math.max(span*0.5,60*ms)):now;
 let x;try{x=await X.bars(getter(sym),tf,a,b)}catch(q){if(id===dr)msg('시세를 불러오지 못했습니다. 잠시 뒤 다시 눌러 주십시오.',1);return}
 if(id!==dr)return;A=W.analyzeTF(x,tf);if(!A){msg('이 시기에는 이 타임프레임 시세가 부족합니다.',1);return}
 const big=['W','3D','2D','D'].includes(tf);[ch,st].forEach(c=>c.applyOptions({timeScale:{timeVisible:!big}}));
 const px=A.c[A.n-1],pr=px>=1000?1:px>=10?2:4;cs.applyOptions({priceFormat:{type:'price',precision:pr,minMove:Math.pow(10,-pr)}});
 const tt=A.b.map(q=>T(q.t));cs.setData(A.b.map((q,i)=>({time:tt[i],open:q.o,high:q.h,low:q.l,close:q.c})));const LS={priceLineVisible:false,lastValueVisible:false,crosshairMarkerVisible:false};
 const MC=gv('MAC')||{5:'#FFFFFF',10:'#00BCD4',20:'#E57373',60:'#DBA901',120:'#9C27B0',240:'#4CAF50'};const ln=(c,o,v,k)=>{const s=c.addLineSeries({...LS,...o});s.setData(v.map((q,i)=>isFinite(q)?{time:tt[i],value:q+(k||0)}:{time:tt[i]}));return s};
 MA.forEach(p=>ln(ch,{color:MC[p],lineWidth:p===60?2:1,...(p>=120?{autoscaleInfoProvider:()=>null}:{})},A.ma[p]));
 const SC=(gv('STS')||[]).map(q=>q[4]),D=['#FF5252','#FFFFFF','#00BCD4','#DBA901','#DBA901'],AS={autoscaleInfoProvider:()=>({priceRange:{minValue:0,maxValue:500}})};ks={};
 WV.forEach((w,i)=>{const col=SC[i]||D[i];ks[w]=ln(st,{color:col,lineWidth:2,...AS},A.st[w].k,i*100);ln(st,{color:col,lineWidth:1,...AS},A.st[w].d,i*100);[20,80].forEach(v=>ks[w].createPriceLine({price:i*100+v,color:'#2196F3',lineWidth:1,lineStyle:2,axisLabelVisible:false}));if(i)ks[w].createPriceLine({price:i*100,color:'#5d6680',lineWidth:1,lineStyle:0,axisLabelVisible:false})});
 if(rg){const i0=A.b.findIndex(q=>q.t>=rg[0]),i1=A.b.findIndex(q=>q.t+ms>rg[1]);const z=i1<0?A.n-1:i1,pad=Math.max(12,Math.round((z-i0)*0.35));ch.timeScale().setVisibleLogicalRange({from:i0-pad,to:z+pad})}
 else ch.timeScale().setVisibleLogicalRange({from:A.n-(innerWidth<600?70:130),to:A.n+3});
 if(!res&&sel.length===0)msg(HINT);mark();place()}

/* 고른 구간 음영과 표시 */
function place(){const d=$('exSel');if(!d||!ch||!A||!sel.length){if(d)d.style.display='none';return}const ts=ch.timeScale();const near=t=>{let r=0;for(let i=0;i<A.n;i++)if(A.b[i].t<=t)r=i;else break;return r};
 const a=ts.logicalToCoordinate(near(sel[0])),b=ts.logicalToCoordinate(near(sel[1]??sel[0]));if(a==null||b==null){d.style.display='none';return}
 const w=$('exCh').clientWidth-ch.priceScale('right').width();const l=Math.max(0,Math.min(w,a)),r=Math.max(0,Math.min(w,b));if(a>w||b<0){d.style.display='none';return}d.style.display='block';d.style.left=(l-2)+'px';d.style.width=Math.max(4,r-l+4)+'px'}
function mark(){if(!cs||!A)return;const m=[],km=[];if(res&&res.ok){const at=t=>{let r=null;for(const q of A.b)if(q.t<=t)r=q.t;else break;return r};const o=res.origin;
  res.marks.forEach(q=>{const low=q.start?q.L:!q.L;const span=res.tf===tf?0:MS[res.tf]-1;let t=at(q.t);if(span)for(const z of A.b)if(z.t>=q.t&&z.t<=q.t+span&&(low?z.l<=q.p:z.h>=q.p)){t=z.t;break}if(t!=null&&t+MS[tf]>q.t)m.push({time:T(t),position:low?'belowBar':'aboveBar',color:'#f1d595',shape:low?'arrowUp':'arrowDown',text:q.txt})});
  if(o&&o.tf===tf)o.list.forEach((s,i)=>{const X0=res.M[o.tf],t=X0.b[s.iPx].t,k=X0.b[s.iExt].t;if(t>=A.b[0].t){m.push({time:T(t),position:o.L?'belowBar':'aboveBar',color:'#FFFFFF',shape:'circle',text:String(i+1)});km.push({time:T(k),position:o.L?'belowBar':'aboveBar',color:'#FFFFFF',shape:'circle',text:`${i+1} (${s.ext.toFixed(0)})`})}})}
 const so=(a,b)=>a.time-b.time;cs.setMarkers(m.sort(so));Object.keys(ks).forEach(w=>ks[w].setMarkers(res&&res.ok&&res.origin&&res.origin.w===w?km.sort(so):[]))}

async function go(a,b,keep){clear();const id=run;b=Math.min(b,Date.now());const n=Math.round((b-a)/MS[tf]);sel=[a,b];$('exA').value=toIn(a);$('exB').value=toIn(b);btns();
 if(n<5){msg('구간이 너무 짧습니다. 봉 5개 이상을 골라 주십시오.',1);place();return}if(n>600){msg(`구간이 ${n}봉으로 너무 깁니다. 더 큰 타임프레임을 고르거나 구간을 줄여 주십시오.`,1);place();return}
 msg('큰 차트부터 차례로 읽는 중입니다.');place();const s=sym,k=tf,dp=keep?Promise.resolve():draw([a,b]);
 try{if(!STATS){const J=u=>fetch(u).then(r=>r.ok?r.json():{}).catch(()=>({}));const[p,q]=await Promise.all([J('data/bt/explain-stats.json'),J('data/knowledge/wet-claims.json')]);STATS={stats:p.stats,claims:q.claims}}
  const M=await X.loadM(getter(s),k,a,b,Date.now());await dp;if(id!==run)return;const r=X.explain(M,k,a,b,s==='BTCUSDT'?STATS:{});
  if(!r.ok){msg(r.msg,1);return}r.M=M;res=r;msg('다른 구간을 보려면 차트에서 새 시작 봉을 눌러 주십시오.');mark();place();out(r,s);
  try{history.replaceState(null,'',`#ex=${s},${k},${toIn(a)},${toIn(b)}`)}catch(x){}}
 catch(x){if(id===run)msg('시세를 불러오지 못해 설명을 만들지 못했습니다. 잠시 뒤 다시 눌러 주십시오.',1)}}
function out(r,s){const main=['origin','reach','end','miss','learn'];const sec=q=>`<h3>${e(q.title)}</h3><div${q.k==='miss'?' class="ms"':''}>${q.lines.map(l=>`<p>${e(l)}</p>`).join('')}</div>`;const by=k=>r.secs.find(q=>q.k===k);
 const c=x=>x?`<span class="${x.up?'up':'dn'}">${x.k} / ${x.d}</span>`:'–';const nm=(SYMS.find(x=>x[0]===s)||[])[1];
 $('exOut').innerHTML=`<div class="card"><p class="mut" style="margin:0 0 6px;font-size:13px">${e(nm)} ${e(X.NAME[r.tf])} · ${e(r.facts.from)} ~ ${e(r.facts.to)}</p><p id="exHead">${e(r.head)}</p>
 ${r.baseTf&&r.baseTf!==r.tf?`<button data-base="${r.baseTf}" style="margin-top:12px">기준 차트 ${e(X.NAME[r.baseTf])}에서 보기</button>`:''}
 ${main.map(by).filter(Boolean).map(sec).join('')}
 <details style="margin-top:18px"><summary style="cursor:pointer;font-weight:700">흐름·배열·연계·거래량 자세히 보기</summary>${r.secs.filter(q=>!main.includes(q.k)).map(sec).join('')}
 <h3>움직임이 시작될 때의 값</h3><div class="scroll"><table><thead><tr><th>차트</th><th>이평 배열</th><th>대파동 K / D</th><th>중파동 K / D</th><th>소파동 K / D</th></tr></thead><tbody>${r.table.map(t=>`<tr><td>${t.base?`<b class="ac">${e(t.name)}</b>`:e(t.name)}</td><td>${e(t.arr)}</td><td class="num">${c(t.big)}</td><td class="num">${c(t.mid)}</td><td class="num">${c(t.small)}</td></tr>`).join('')}</tbody></table></div>
 <p class="mut" style="font-size:13px;margin-top:8px">초록은 %K가 %D 위, 빨강은 아래입니다.</p></details>
 <p class="mut" style="font-size:13px;margin:16px 0 0">쪽수는 「파동에너지 이론의 모든것」 PDF 기준, 시세는 ${SRCN}입니다. 지나간 구간을 정해진 규칙으로 읽은 해설이며 매수·매도 권유가 아닙니다.</p></div>`}

function fromHash(){const m=/^#ex=([A-Z]+),(\w+),([\dT:\-]+),([\dT:\-]+)$/.exec(decodeURIComponent(location.hash||''));if(!m||!SYMS.some(x=>x[0]===m[1])||!X.LADDER.includes(m[2]))return null;const a=fromIn(m[3]),b=fromIn(m[4]);return isFinite(a)&&isFinite(b)&&a<b?{s:m[1],k:m[2],a,b}:null}
function open(){if(!$('exBody'))return;if(!built){build();const h=fromHash();if(h){sym=h.s;tf=h.k;go(h.a,h.b)}else draw()}}
G.SECEX={open,fromHash};
G.addEventListener('hashchange',()=>{const h=fromHash();if(!h)return;if(typeof tab==='function')tab('ex');if(built){sym=h.s;tf=h.k;go(h.a,h.b)}});
})(window);
