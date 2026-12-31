/* Binance BTCUSDT(SYM=ETHUSDT 처럼 바꿀 수 있음) 5분봉 전체를 받아 .cache/btc5m.bin(t,o,h,l,c,v Float64)에 저장한다. 약 1~2분 */
const fs=require('fs'),path=require('path');const OUT=process.env.GYM_DATA||path.join(__dirname,'.cache','btc5m.bin');fs.mkdirSync(path.dirname(OUT),{recursive:true});const MS=3e5,FROM=Date.parse('2017-08-17T04:00:00Z');const END=Date.now();
const jobs=[];for(let s=FROM;s<END;s+=1000*MS)jobs.push(s);const res=new Array(jobs.length);let k=0,done=0;
async function one(s){const u=`https://data-api.binance.vision/api/v3/klines?symbol=${process.env.SYM||'BTCUSDT'}&interval=5m&limit=1000&startTime=${s}&endTime=${s+1000*MS-1}`;
 for(let t=0;t<8;t++){try{const r=await fetch(u);if(r.ok)return await r.json();if(r.status==429||r.status==418)await new Promise(z=>setTimeout(z,20000))}catch(e){}await new Promise(z=>setTimeout(z,800*(t+1)))}throw new Error('fail '+s)}
(async()=>{await Promise.all(Array.from({length:8},async()=>{while(k<jobs.length){const q=k++;res[q]=await one(jobs[q]);if(++done%100==0)console.log(done,'/',jobs.length)}}));
 const rows=res.flat().filter(a=>+a[0]+MS<=END);const F=new Float64Array(rows.length*6);rows.forEach((a,i)=>{for(let j=0;j<6;j++)F[i*6+j]=+a[j]});fs.writeFileSync(OUT,Buffer.from(F.buffer));
 let gaps=0,big=[];for(let i=1;i<rows.length;i++){const g=rows[i][0]-rows[i-1][0];if(g!==MS){gaps++;if(g>36e5*2)big.push(new Date(rows[i-1][0]).toISOString().slice(0,16)+' '+(g/36e5).toFixed(1)+'h')}}
 console.log(rows.length,new Date(+rows[0][0]).toISOString(),new Date(+rows.at(-1)[0]).toISOString(),'gaps',gaps,big.join(' | '))})();
