/* 차트 구간 설명(채팅·점검용). 사이트 '구간 설명' 탭과 같은 코드(explain.js)를 쓴다.
   사용: NODE_USE_ENV_PROXY=1 node tools/explain.js BTCUSDT 240 "2026-12-20 09:00" "2026-12-28 09:00"   (시각은 한국 시간)
   TF: W 3D 2D D 720 360 240 120 60 30 10 */
require('../wet-engine.js');const X=require('../explain.js');const fs=require('fs'),path=require('path');
const HOST='https://data-api.binance.vision';
async function klines(sym,iv,start,end){const out=[];let s=Math.floor(start);for(let p=0;p<400&&s<=end;p++){const r=await fetch(`${HOST}/api/v3/klines?symbol=${sym}&interval=${iv}&limit=1000&startTime=${s}&endTime=${Math.floor(end)}`);if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();if(!j.length)break;for(const a of j)out.push({t:+a[0],o:+a[1],h:+a[2],l:+a[3],c:+a[4],v:+a[5]});if(j.length<1000)break;s=out[out.length-1].t+1}return out}
function stats(){try{return JSON.parse(fs.readFileSync(path.join(__dirname,'../data/bt/explain-stats.json'))).stats}catch(e){return null}}
function claims(){try{return JSON.parse(fs.readFileSync(path.join(__dirname,'../data/knowledge/wet-claims.json'))).claims}catch(e){return null}}
const kst=s=>Date.parse(s.trim().replace(' ','T')+(s.trim().length<=10?'T00:00':'')+'+09:00');
async function run(sym,tf,t0,t1){const M=await X.loadM((iv,a,b)=>klines(sym,iv,a,b),tf,t0,t1,Date.now());return X.explain(M,tf,t0,t1,sym==='BTCUSDT'?{stats:stats(),claims:claims()}:{})}
module.exports={klines,run,kst};
if(require.main===module)(async()=>{const[sym,tf,a,b]=process.argv.slice(2);const r=await run(sym,tf,kst(a),kst(b));if(!r.ok){console.log(r.msg);return}
 console.log('■ '+r.head+'\n');for(const s of r.secs){console.log('['+s.title+']');s.lines.forEach(x=>console.log(' - '+x))}
 console.log('\n[시작 시점 값] TF | 배열 | 대 K/D | 중 K/D | 소 K/D');for(const t of r.table)console.log(' '+[t.name+(t.base?'*':''),t.arr,...['big','mid','small'].map(w=>t[w]?`${t[w].k}/${t[w].d}${t[w].up?'↑':'↓'}`:'–')].join(' | '))})().catch(e=>{console.error(e);process.exit(1)});
