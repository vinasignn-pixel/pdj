/* USDT.D(테더 도미넌스) 차트 — 사용자 TradingView 지표 설정(이평 10개·스토캐스틱 5단)과 색으로 직접 그린다.
   TradingView 공개 위젯은 개인 지표와 입력값을 불러오지 못해서, 아래 방식으로 계산한다.
   USDT.D(t) = USDT 시총(t) / 전체 시총(t)
   - USDT 시총: CoinGecko 시간별 실제 값(발행·소각 반영)
   - 전체 시총: 지금 전체 시총(CoinGecko)을 주요 코인(BTC·ETH·XRP·BNB·SOL·TRX) 시총 가중 가격 변화로 되돌려 계산
   절대값은 TradingView(CRYPTOCAP)와 집계 범위가 달라 조금 다를 수 있고, 모양(파동)을 보는 용도다. */
(function(G){
const LSK='pdj_usdtd_src';const COINS=[['btc','BTCUSDT'],['eth','ETHUSDT'],['xrp','XRPUSDT'],['bnb','BNBUSDT'],['sol','SOLUSDT'],['trx','TRXUSDT']];
const TFMS={'10':6e5,'60':36e5,'240':144e5};
let SRC=null,BARS={},BUSY=false,ERR='';
async function j(u){const r=await fetch(u);if(!r.ok)throw new Error('HTTP '+r.status);return r.json()}
async function source(){try{const c=JSON.parse(localStorage.getItem(LSK)||'null');if(c&&Date.now()-c.at<30*6e4)return c}catch(e){}
 const [g,m]=await Promise.all([j('https://api.coingecko.com/api/v3/global'),j('https://api.coingecko.com/api/v3/coins/tether/market_chart?vs_currency=usd&days=90')]);
 const p=g.data.market_cap_percentage,tot=g.data.total_market_cap.usd;const s={at:Date.now(),tot,pct:p,mc:m.market_caps.map(x=>[x[0],Math.round(x[1])])};try{localStorage.setItem(LSK,JSON.stringify(s))}catch(e){}return s}
function mcAt(mc,t){/* t 시각 이전의 마지막 USDT 시총(시간별) */let lo=0,hi=mc.length-1;if(t<=mc[0][0])return mc[0][1];while(lo<hi){const md=(lo+hi+1)>>1;if(mc[md][0]<=t)lo=md;else hi=md-1}return mc[lo][1]}
function build(src,kl,tf){const ms=TFMS[tf];const maps=kl.map(b=>{const m=new Map();for(const x of b)m.set(x.t,x);return m});const last=kl.map(b=>b[b.length-1].c);
 const sh=COINS.map(([k])=>+src.pct[k]||0);const ssum=sh.reduce((a,b)=>a+b,0);if(!ssum)return[];
 const sU=(+src.pct.usdt||0)/100,sC=(+src.pct.usdc||0)/100,T0=src.tot;const t0=src.mc[0][0];
 const ts=kl[0].map(x=>x.t).filter(t=>t>=t0&&maps.every(m=>m.has(t)));const out=[];
 const tot=(t,f)=>{let B=0;maps.forEach((m,i)=>{B+=sh[i]*m.get(t)[f]/last[i]});B/=ssum;return T0*sC+T0*(1-sU-sC)*B};
 for(const t of ts){const U=mcAt(src.mc,t+ms-1);const o=U/(tot(t,'o')+U)*100,c=U/(tot(t,'c')+U)*100,h=U/(tot(t,'l')+U)*100,l=U/(tot(t,'h')+U)*100;out.push({t,o,h:Math.max(h,o,c),l:Math.min(l,o,c),c,v:0})}
 return out}
async function load(kl){/* kl(sym,iv,lim): 사이트의 Bybit 시세 함수 */if(BUSY)return;BUSY=true;try{SRC=await source();
  for(const tf of ['240','60','10']){const raw=await Promise.all(COINS.map(([,s])=>tf==='10'?kl(s,'5',1000).then(b=>G.WET.resample(b,6e5)):kl(s,tf,1000)));const now=Date.now();
   const closedOnly=raw.map(b=>b.filter(x=>x.t+TFMS[tf]<=now+TFMS[tf]));BARS[tf]=build(SRC,closedOnly,tf)}ERR=''}catch(e){ERR=e.message}finally{BUSY=false}}
G.USDTD={load,bars:tf=>BARS[tf]||[],src:()=>SRC,err:()=>ERR,TFMS};
})(window);
