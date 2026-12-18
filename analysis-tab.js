/* 'BTC 분석' 탭: data/analysis/<날짜>.json 을 큰 TF부터 작은 TF 순으로 그린다.
   차트 = 캔들(상승 노랑·하락 빨강) + 사용자 이평 + 5단 스토캐스틱(%K 실선·%D 점선) + 흰 화살표 예상 경로. 아래에 관점, 마지막에 최종 결론. */
(function(G){
const gv=n=>{try{return Function('return typeof '+n+"!=='undefined'?"+n+':null')()}catch(x){return null}};/* 본문 스크립트의 const(MAC·CUP·CDN·STS)를 읽는다 */
const KST=9*36e5,T=t=>Math.floor((t+KST)/1e3);
let IDX=null,CUR=null,CH=[];
const e=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const f0=v=>v==null||!isFinite(v)?'–':Math.round(v).toLocaleString('en-US');
async function j(u){const r=await fetch(u+(u.includes('?')?'&':'?')+'t='+Date.now());if(!r.ok)throw new Error(r.status);return r.json()}
function kill(){CH.forEach(c=>{try{c.remove()}catch(x){}});CH=[]}
function chart(el,tfd,path,dir){const LC=G.LightweightCharts;if(!LC||!tfd||!tfd.bars)return;
 const opt=h=>({height:h,layout:{background:{color:'#121826'},textColor:'#8b96ad',fontFamily:'Pretendard'},grid:{vertLines:{color:'#1b2336'},horzLines:{color:'#1b2336'}},timeScale:{timeVisible:tfd.tf!=='D',borderColor:'#263049',rightOffset:14},rightPriceScale:{borderColor:'#263049',minimumWidth:64},crosshair:{mode:0},handleScroll:false,handleScale:false});
 const a=document.createElement('div'),b=document.createElement('div');el.appendChild(a);el.appendChild(b);
 const c=LC.createChart(a,opt(300)),s=LC.createChart(b,opt(190));CH.push(c,s);
 const bars=tfd.bars.map(x=>({time:T(x[0]),open:x[1],high:x[2],low:x[3],close:x[4]}));
 c.addCandlestickSeries({upColor:(gv('CUP')||'#FFD400'),downColor:(gv('CDN')||'#F23645'),borderVisible:false,wickUpColor:(gv('CUP')||'#FFD400'),wickDownColor:(gv('CDN')||'#F23645')}).setData(bars);
 const MC=gv('MAC')||{5:'#363A45',10:'#00BCD4',20:'#E57373',40:'#FFEB3B',60:'#DBA901',80:'#FFEB3B',120:'#9C27B0',240:'#4CAF50',480:'#787B86',960:'#787B86'};/* 사용자 TradingView 이평 색(고정 규칙) */for(const p in tfd.ma){const v=tfd.ma[p];c.addLineSeries({color:MC[p]||'#888',lineWidth:+p===60?2:1,priceLineVisible:false,lastValueVisible:false,crosshairMarkerVisible:false,...(+p>=120?{autoscaleInfoProvider:()=>null}:{})}).setData(bars.map((x,i)=>v[i]==null?null:{time:x.time,value:v[i]}).filter(Boolean))}
 if(path&&path.length>1){const ps=c.addLineSeries({color:'#FFFFFF',lineWidth:3,priceLineVisible:false,lastValueVisible:false,crosshairMarkerVisible:false});const pts=path.map(q=>({time:T(q.t),value:q.p})).sort((x,y)=>x.time-y.time).filter((q,i,arr)=>!i||q.time>arr[i-1].time);ps.setData(pts);
  const up=pts[pts.length-1].value>=pts[pts.length-2].value;ps.setMarkers([{time:pts[pts.length-1].time,position:up?'aboveBar':'belowBar',color:'#FFFFFF',shape:up?'arrowUp':'arrowDown',text:f0(pts[pts.length-1].value)}])}
 const ST=gv('STS')||[['533',0,0,0,'#FF5252'],['1055',0,0,0,'#FFFFFF'],['201010',0,0,0,'#00BCD4'],['402020',0,0,0,'#DBA901'],['804040',0,0,0,'#DBA901']];const WV=['small','mid','big','w40','w80'];
 const AS={autoscaleInfoProvider:()=>({priceRange:{minValue:0,maxValue:500}})};
 WV.forEach((w,ti)=>{const q=tfd.st&&tfd.st[w];if(!q)return;const col=ST[ti][4];
  s.addLineSeries({color:col,lineWidth:2,priceLineVisible:false,lastValueVisible:false,crosshairMarkerVisible:false,...AS}).setData(bars.map((x,i)=>q.k[i]==null?null:{time:x.time,value:q.k[i]+ti*100}).filter(Boolean));
  s.addLineSeries({color:col,lineWidth:1,priceLineVisible:false,lastValueVisible:false,crosshairMarkerVisible:false,...AS}).setData(bars.map((x,i)=>q.d[i]==null?null:{time:x.time,value:q.d[i]+ti*100}).filter(Boolean))});
 const g=s.addLineSeries({color:'rgba(0,0,0,0)',priceLineVisible:false,lastValueVisible:false,crosshairMarkerVisible:false,...AS});WV.forEach((w,ti)=>{[20,80].forEach(v=>g.createPriceLine({price:ti*100+v,color:'#2196F3',lineWidth:1,lineStyle:2,axisLabelVisible:false}));if(ti)g.createPriceLine({price:ti*100,color:'#5d6680',lineWidth:1,lineStyle:0,axisLabelVisible:false})});g.setData(bars.map(x=>({time:x.time,value:250})));
 const n=bars.length,r={from:Math.max(0,n-110),to:n+14};c.timeScale().setVisibleLogicalRange(r);s.timeScale().setVisibleLogicalRange(r)}
function render(d){const box=document.getElementById('anBody');if(!box)return;kill();CUR=d;
 const fin=d.final||{};const dc=fin.dir==='롱'?'up':fin.dir==='숏'?'dn':'ac';
 let h=`<p class="mut" style="font-size:13px;margin:0 0 10px">${e(d.date)} ${d.createdAt?new Date(Date.parse(d.createdAt)+9*36e5).toISOString().slice(11,16)+' 작성':'오후 8시'} · 기준 가격 ${f0(d.price)} · 큰 차트 → 작은 차트 순 · 흰 화살표 = 예상 경로</p>`;
 if(d.review)h+=`<div class="card" style="margin-bottom:14px;border-color:rgba(214,173,98,.5)"><h2 style="margin-top:0">지난 분석 복기</h2><p style="margin:0;font-size:14px;line-height:1.7">${e(d.review)}</p>${d.lesson?`<p class="ac" style="margin:8px 0 0;font-size:14px">다음부터: ${e(d.lesson)}</p>`:''}</div>`;
 (d.tfs||[]).forEach((t,i)=>{h+=`<div class="card" style="margin-bottom:14px"><h2 style="margin-top:0">${e(t.name)} <span class="mut" style="font-size:13px;font-weight:400">${e(t.arrangement||'')}</span></h2><div id="anC${i}"></div><p style="font-size:15px;line-height:1.75;margin:10px 0 0">${e(t.view||'')}</p></div>`});
 h+=`<div class="card" style="border-color:var(--ac)"><h2 style="margin-top:0">최종 결론 <b class="${dc}">${e(fin.dir||'')}</b>${fin.tp?` <span style="font-size:14px">익절가 <b class="num">${f0(fin.tp)}</b></span>`:''}${fin.invalid?` <span class="mut" style="font-size:13px">무효 ${f0(fin.invalid)}</span>`:''}</h2><div id="anF"></div><p style="font-size:15px;line-height:1.75;margin:10px 0 0">${e(fin.text||'')}</p></div>`;
 const SU=d.setups||[];if(SU.length){h+=`<div class="card" style="margin-top:14px"><h2 style="margin-top:0">트레이딩 셋업 <span class="mut" style="font-size:13px;font-weight:400">검증 통과(확률 65%↑·평균 손익 플러스)만 셋업, 나머지는 관찰</span></h2>${SU.map(x=>{const L=x.dir==='롱';const px=x.entry?`<p class="num" style="font-size:14px;margin:4px 0">${x.zone?`구간 <b>${e(x.zone)}</b> · `:''}진입 <b>${f0(x.entry)}</b> · 손절 <b class="dn">${f0(x.sl)}</b> · 익절 <b class="up">${f0(x.tp1)}</b>${x.tp2?` / <b class="up">${f0(x.tp2)}</b>`:''}${x.rr?` <span class="mut">(손익비 ${e(x.rr)})</span>`:''}</p>`:'';return `<div style="border-top:1px solid var(--ln);padding:10px 0"><div style="font-size:15px"><b class="${L?'up':'dn'}">${e(x.dir)}</b> <b>${e(x.name)}</b> <span class="mut" style="font-size:12px">${e(x.tf||'')} · ${e(x.grade||'')}</span></div>${x.prob?`<div class="ac" style="font-size:13px;margin-top:2px">${e(x.prob)}</div>`:''}${px}${x.trigger?`<p style="font-size:14px;line-height:1.7;margin:4px 0">${e(x.trigger)}</p>`:''}${x.stats?`<p class="mut" style="font-size:13px;line-height:1.6;margin:4px 0">${e(x.stats)}</p>`:''}${x.cancel?`<p style="font-size:13px;line-height:1.6;margin:4px 0">무효·대응: ${e(x.cancel)}</p>`:''}</div>`}).join('')}<p class="mut" style="font-size:12px;margin:6px 0 0">참고용 분석이며 매수·매도 권유가 아닙니다.</p></div>`}
 const sc=d.scalp;if(sc){const go=sc.state==='go';h+=`<div class="card" style="margin-top:14px;border-color:${go?'var(--up)':'var(--ln)'}"><h2 style="margin-top:0">단기 매수 관찰 <span class="mut" style="font-size:13px;font-weight:400">10분 기준 · 방향은 1H 대파동${sc.mode?` · ${sc.mode==='trend'?'순방향(눌림 매수)':'반등만(목표 10~40이평)'}`:''}</span></h2><p style="font-size:15px;margin:0 0 6px"><b class="${go?'up':'ac'}">${e(sc.head||'')}</b></p>${go&&sc.entry?`<p class="num" style="font-size:14px;margin:0 0 6px">진입 <b>${f0(sc.entry)}</b> · 손절 <b class="dn">${f0(sc.sl)}</b>${sc.riskPct?` (${(+sc.riskPct).toFixed(2)}%)`:''} · 익절 <b class="up">${f0(sc.tp)}</b>${sc.tpMa?` (10분 ${sc.tpMa}이평)`:''}</p>`:''}${sc.text?`<p style="font-size:15px;line-height:1.75;margin:6px 0 0">${e(sc.text)}</p>`:''}${(sc.why||[]).length?`<ul style="margin:6px 0 0;padding-left:18px;font-size:13px;line-height:1.6">${sc.why.map(x=>`<li>${e(x)}</li>`).join('')}</ul>`:''}</div>`}
 box.innerHTML=h;
 (d.tfs||[]).forEach((t,i)=>chart(document.getElementById('anC'+i),t,t.path||(t.autoPath&&t.autoPath.pts)));
 const ft=(d.tfs||[]).find(t=>t.tf===fin.tf)||(d.tfs||[])[1];if(ft)chart(document.getElementById('anF'),ft,fin.path||ft.path)}
async function open(){const sel=document.getElementById('anDate'),box=document.getElementById('anBody');if(!box)return;
 try{if(!IDX)IDX=await j('data/analysis/index.json')}catch(x){box.innerHTML='<p class="mut">첫 분석은 오늘 오후 8시에 올라옵니다.</p>';return}
 if(!IDX.length){box.innerHTML='<p class="mut">아직 올라온 분석이 없습니다.</p>';return}
 if(sel&&!sel.options.length){sel.innerHTML=IDX.map(x=>`<option value="${e(x.file)}">${e(x.date)}${x.dir?' · '+e(x.dir):''}</option>`).join('');sel.onchange=()=>load(sel.value)}
 if(!CUR)load(IDX[0].file)}
async function load(file){const box=document.getElementById('anBody');box.innerHTML='<p class="mut">불러오는 중…</p>';try{render(await j('data/analysis/'+file))}catch(x){box.innerHTML='<p class="dn">분석 파일을 불러오지 못했습니다.</p>'}}
G.AN={open,load};
})(window);
