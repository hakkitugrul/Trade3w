// Analiz motoru: PWA v1.0 ile birebir aynı hesaplar.
const ENGINE_VERSION='1.0';
function ema(a,n){if(a.length<n)return null;let e=average(a.slice(0,n)),k=2/(n+1);for(let i=n;i<a.length;i++)e=a[i]*k+e*(1-k);return e}
function rsi(a,n=14){if(a.length<n+1)return null;let g=0,l=0;for(let i=a.length-n;i<a.length;i++){let d=a[i]-a[i-1];if(d>0)g+=d;else l-=d}return l===0?100:100-100/(1+g/l)}
function macdHistogram(a){if(a.length<35)return null;let fast=[],slow=[];for(let i=0;i<a.length;i++){fast.push(ema(a.slice(0,i+1),12));slow.push(ema(a.slice(0,i+1),26))}let m=fast.map((v,i)=>v!==null&&slow[i]!==null?v-slow[i]:null).filter(v=>v!==null);if(m.length<9)return null;return m.at(-1)-ema(m,9)}
function atr(a,n=14){if(a.length<n+1)return null;let tr=[];for(let i=a.length-n;i<a.length;i++)tr.push(Math.max(a[i].high-a[i].low,Math.abs(a[i].high-a[i-1].close),Math.abs(a[i].low-a[i-1].close)));return average(tr)}
function analyze(a){if(a.length<205)return null;let c=a.map(x=>x.close),last=a.at(-1),e20=ema(c,20),e50=ema(c,50),e200=ema(c,200),rr=rsi(c),mh=macdHistogram(c),volAvg=average(a.slice(-21,-1).map(x=>x.volume)),volRatio=volAvg?last.volume/volAvg:null,buyDelta=last.volume?((last.buyVolume/last.volume)*2-1):null,at=atr(a);
 let score=0;score+=last.close>e20?1:-1;score+=e20>e50?1:-1;score+=last.close>e200?1:-1;score+=rr>55?1:rr<45?-1:0;score+=mh>0?1:mh<0?-1:0;score+=buyDelta>.08?1:buyDelta<-.08?-1:0;
 return {last,e20,e50,e200,rsi:rr,macd:mh,volumeRatio:volRatio,buyDelta,atr:at,score,direction:score>=3?'YUKARI':score<=-3?'AŞAĞI':'NÖTR'};
}
