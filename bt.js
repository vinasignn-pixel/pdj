/* 백테스트 러너: 엔진의 detectAt/outcome을 과거 전체에 돌려 셋업별 성적표(STATS)를 만들고, 계획 규칙으로 실제 매매를 재생한다 */
(function(G){
const W=G.WET;
async function fetchK(iv,days){const ms=W.MS[iv];let out=[],e=Date.now();const need=Math.ceil(days*864e5/ms);let tries=0;
 while(out.length<need&&tries<80){tries++;try{const j=await(await fetch(`https://api.bybit.com/v5/market/kline?category=linear&symbol=BTCUSDT&interval=${iv}&limit=1000&end=${e}`)).json();if(!j.result){await new Promise(r=>setTimeout(r,1500));continue}const L=j.result.list;if(!L.length)break;out.push(...L);e=+L[L.length-1][0]-1;await new Promise(r=>setTimeout(r,120))}catch(err){await new Promise(r=>setTimeout(r,1500))}}
 const m=new Map();out.forEach(r=>m.set(+r[0],{t:+r[0],o:+r[1],h:+r[2],l:+r[3],c:+r[4],v:+r[5]}));return[...m.values()].sort((a,b)=>a.t-b.t)}
function build(b1h,bD){const M={};M['60']=W.analyzeTF(b1h,'60');for(const tf of['120','240','720'])M[tf]=W.analyzeTF(W.resample(b1h,W.MS[tf]),tf);M.D=W.analyzeTF(bD,'D');return M}
function collect(M){const all=[];for(const tf of W.SET_TFS){const A=M[tf];for(let i=260;i<A.n-1;i++){for(const s of W.detectAt(M,tf,i)){const o=W.outcome(A,s);if(o.out==='open')continue;all.push({id:s.id,kind:s.kind,tf,long:s.long,tag:s.tag,T:s.T,out:o.out,R:o.R,rr:s.rr,closeT:A.b[Math.min(o.j,A.n-1)].t+W.MS[tf],entry:s.entry,sl:s.sl,tp:s.tp})}}}return all.sort((a,b)=>a.T-b.T)}
function table(ev,split){const g={};for(const e of ev){const k=e.id;g[k]=g[k]||{a:[],t:[]};(e.T<split?g[k].a:g[k].t).push(e)}
 const S={};for(const[k,v]of Object.entries(g)){const f=x=>{const n=x.length;if(!n)return[0,0,0];const h=x.filter(e=>e.out==='tp').length/n;const R=x.reduce((s,e)=>s+e.R,0)/n;return[n,+h.toFixed(3),+R.toFixed(3)]};const all=v.a.concat(v.t);const[n,h,R]=f(all),[nt,ht,Rt]=f(v.t),[na,ha,Ra]=f(v.a);S[k]={all:[n,h,R,nt,ht,Rt],train:[na,ha,Ra,nt,ht,Rt]}}return S}
/* 계획 재생: 동시에 1개, 손절 뒤 3봉·익절 뒤 1봉 쉬기, 하루 최대 2회 */
function portfolio(ev,stats,from,to,maxDay=2){W.setStats(stats);const tr=[];let busyUntil=0,day='',dn=0;
 for(const e of ev){if(e.T<from||e.T>to)continue;if(e.T<busyUntil)continue;const g=W.grade({id:e.id});if(!g.ok)continue;const dk=new Date(e.T+9*36e5).toISOString().slice(0,10);if(dk!==day){day=dk;dn=0}if(dn>=maxDay)continue;dn++;
  tr.push(e);busyUntil=e.closeT+(e.out==='sl'?3:1)*W.MS[e.tf]}
 const n=tr.length,w=tr.filter(e=>e.out==='tp').length,R=tr.reduce((s,e)=>s+e.R,0);const days=(to-from)/864e5;
 let peak=0,cur=0,dd=0;for(const e of tr){cur+=e.R;peak=Math.max(peak,cur);dd=Math.min(dd,cur-peak)}
 return{n,hit:n?+(w/n).toFixed(3):0,R:+R.toFixed(1),avgR:n?+(R/n).toFixed(2):0,perWeek:+(n/days*7).toFixed(2),maxDD:+dd.toFixed(1),trades:tr}}
G.BT={fetchK,build,collect,table,portfolio};
})(window);
