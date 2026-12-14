/* 백테스트 러너: 과거 15분봉으로 시간 흐름을 재생하며 엔진 판단 → 계획 → 체결/손절/익절을 기록한다 */
(function(G){
const W=G.WET;
async function fetchK(iv,days,endMs){const ms=W.MS[iv];let out=[],e=endMs;const need=Math.ceil(days*864e5/ms);
 while(out.length<need){const j=await(await fetch(`https://api.bybit.com/v5/market/kline?category=linear&symbol=BTCUSDT&interval=${iv}&limit=1000&end=${e}`)).json();const L=j.result.list;if(!L.length)break;out.push(...L);e=+L[L.length-1][0]-1}
 const m=new Map();out.forEach(r=>m.set(+r[0],{t:+r[0],o:+r[1],h:+r[2],l:+r[3],c:+r[4],v:+r[5]}));return[...m.values()].sort((a,b)=>a.t-b.t)}
function lastClosed(A,T,ms){let lo=0,hi=A.b.length-1,r=-1;while(lo<=hi){const m=(lo+hi)>>1;if(A.b[m].t+ms<=T){r=m;lo=m+1}else hi=m-1}return r}
function run(b15,bD,o={}){const T0=performance.now();const tfs=['15','30','60','120','240','720'];const A={};
 for(const tf of tfs)A[tf]=W.analyzeTF(tf==='15'?b15:W.resample(b15,W.MS[tf]),tf);A.D=W.analyzeTF(bD,'D');
 const start=b15[0].t+(o.warmDays||45)*864e5;const trades=[],decisions=[];let P=null,cool=0,dayKey='',dayN=0,flips=0,prevShown=null,shownChanges=0;
 const step=o.stepBars||1;
 for(let i=0;i<b15.length;i++){const bar=b15[i];if(bar.t<start)continue;
  if(P){const ev=W.stepPlan(P,bar);if(P.state==='closed'){if(P.out!=='expired'){trades.push(P);}cool=bar.t+(P.out==='sl'?6:2)*W.MS[P.tf];P=null}}
  const T=bar.t+W.MS['15'];// 이 15분봉 마감 시점
  if(P||T<cool||((i%step)!==0))continue;
  const dk=new Date(T+9*36e5).toISOString().slice(0,10);if(dk!==dayKey){dayKey=dk;dayN=0}if(dayN>=(o.maxDay||3))continue;
  const M={};let okv=true;for(const tf of Object.keys(A)){const j=lastClosed(A[tf],T,W.MS[tf]);if(j<80){okv=false;break}M[tf]=W.view(A[tf],j)}if(!okv)continue;
  const r=W.decide(M,{minP:0});const shown=r.mode;if(prevShown&&shown!==prevShown&&shown!=='wait'&&prevShown!=='wait')flips++;if(shown!==prevShown)shownChanges++;prevShown=shown;
  if(r.mode!=='wait'&&r.best&&r.best.score>=(o.minScore||0)){P=W.newPlan(r.best,T,W.MS['15']);P.sc=r.best.sc;P.key=r.best.tf;P.cont=r.best.cont;P.isTurn=r.best.isTurn;P.srcW=r.best.src;P.forming=r.best.forming;dayN++;}
 }
 const filled=trades.filter(t=>t.out!=='expired');
 return{ms:Math.round(performance.now()-T0),trades:filled,flips,shownChanges}}
function summary(tr,f=()=>true){const t=tr.filter(f);const n=t.length;const w=t.filter(x=>x.out!=='sl').length;const R=t.reduce((s,x)=>s+(x.R||0),0);return{n,win:n?+(w/n*100).toFixed(1):0,R:+R.toFixed(1),avgR:n?+(R/n).toFixed(2):0}}
G.BT={fetchK,run,summary};
})(window);
