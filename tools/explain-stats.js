/* 구간 설명기가 판정한 깔끔한 패턴(등급 A)이 첫 목표 이평에 닿은 비율. 설명 화면의 '과거 성적' 문장에만 쓴다(셋업 채점은 tools/gym).
   사용: NODE_USE_ENV_PROXY=1 node tools/explain-stats.js  → data/bt/explain-stats.json
   - 확정 봉 종가 진입, 손절 = 패턴의 가격 끝, 목표 = 도달 범위 안쪽 이평(움직이는 값), 120봉 안에 결판난 것만 센다. 같은 봉에서 둘 다 닿으면 손절.
   - 비교(p0): 같은 TF·방향에서 목표 이평까지 거리(ATR 배수)가 ±30% 안인 아무 봉에 같은 손절 폭으로 들어간 결과 */
const W=require('../wet-engine.js'),X=require('../explain.js'),{klines}=require('./explain.js'),fs=require('fs');
const FROM=Date.UTC(2018,0,1);const rng=sd=>()=>(sd=(sd*1103515245+12345)%2147483648)/2147483648;
(async()=>{const stats={},tot={n:0,h:0,b:0,bn:0},end=Math.floor(Date.now()/864e5)*864e5;
 await Promise.all(['D','720','360','240','120','60','30'].map(async(tf,ti)=>{const rnd=rng(7+ti),b=[];for(let y=FROM;y<end;y+=365*864e5){for(const x of await klines('BTCUSDT',X.IV[tf],y,Math.min(end,y+365*864e5)-1))b.push(x)}
  const A=W.analyzeTF(b,tf);const acc={};
  for(const w of ['big','mid','small'])for(const L of [true,false])for(let i=260;i<A.n-1;i++){if(!X.crossed(A.st[w],i,L))continue;const p=X.patternAt(A,w,i,L);if(!p||p.tier!=='A')continue;const t=X.tradeOf(A,p,120);if(!t||t.out==='open')continue;
   const k=X.statKey(p),a=acc[k]=acc[k]||{n:0,h:0,bn:0,b:0};a.n++;if(t.out==='tp')a.h++;
   const da=t.d0/A.atr[i],ra=t.risk/A.atr[i];let got=0;for(let q=0;q<400&&got<4;q++){const j=260+Math.floor(rnd()*(A.n-400));const m=A.ma[t.p][j],at=A.atr[j],d=(L?1:-1)*(m-A.c[j])/at;if(!(d>=da*0.7&&d<=da*1.3))continue;
    const f=X.tradeOf(A,{w,L,ci:j,c:A.c[j],last:{px:A.c[j]-(L?1:-1)*ra*at}},120);if(!f||f.out==='open'||f.p!==t.p)continue;got++;a.bn++;if(f.out==='tp')a.b++}}
  for(const k in acc){const a=acc[k];if(!a.bn)continue;stats[k]={n:a.n,hit:+(a.h/a.n).toFixed(3),p0:+(a.b/a.bn).toFixed(3)};tot.n+=a.n;tot.h+=a.h;tot.b+=a.b/a.bn*a.n}
  console.log(tf,A.n,Object.entries(stats).filter(([k])=>k.startsWith(tf+'-')).map(([k,v])=>`${k} n${v.n} ${v.hit}/${v.p0}`).join('\n   '))}));
 console.log('전체',tot.n,(tot.h/tot.n).toFixed(3),'비교',(tot.b/tot.n).toFixed(3));
 fs.writeFileSync('data/bt/explain-stats.json',JSON.stringify({createdAt:new Date().toISOString(),source:'Binance 현물 BTCUSDT 2018-01-01~',total:{n:tot.n,hit:+(tot.h/tot.n).toFixed(3),p0:+(tot.b/tot.n).toFixed(3)},stats}))})().catch(e=>{console.error(e);process.exit(1)});
