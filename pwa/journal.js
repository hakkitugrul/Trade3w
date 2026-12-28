// ---- Karar Günlüğü (mevcut analyze() motorunu değiştirmez) ----
const HZ={'1h':3600e3,'4h':144e5,'1d':864e5,'1w':6048e5},HN={'1h':'1 saat','4h':'4 saat','1d':'1 gün','1w':'1 hafta'},FEE=.2,C=['up','down','flat'],CN={up:'Yükseliş',down:'Düşüş',flat:'Yatay'};
const dbp=new Promise((ok,no)=>{const q=indexedDB.open('btc-journal',2);q.onupgradeneeded=()=>{for(const s of ['p','o','c'])if(!q.result.objectStoreNames.contains(s))q.result.createObjectStore(s,{keyPath:'id'})};q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});
const all=async s=>{const db=await dbp;return new Promise((ok,no)=>{const q=db.transaction(s).objectStore(s).getAll();q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)})};
// Yalnızca add(): var olan kayıt asla üzerine yazılmaz.
const addOnly=async(s,v)=>{const db=await dbp;return new Promise(ok=>{const t=db.transaction(s,'readwrite');t.objectStore(s).add(v);t.oncomplete=()=>ok(true);t.onabort=()=>ok(false)})};
const cls=(r,th)=>r>th?'up':r<-th?'down':'flat',pct=n=>Number.isFinite(n)?(n>0?'+':'')+n.toFixed(2)+'%':'—';
function estimate(rows,hz){const ms=HZ[hz],cur=analyze(rows.slice(-240));if(!cur)return null;const smp=[];
 for(let i=239;i<rows.length-1;i++){if(rows[i+1].closeTime-rows[i].closeTime>ms*1.5)continue;const z=analyze(rows.slice(i-239,i+1));smp.push({d:z.direction,r:(rows[i+1].close/rows[i].close-1)*100})}
 const m=smp.filter(x=>x.d===cur.direction);if(m.length<30)return {n:m.length};
 const abs=smp.map(x=>Math.abs(x.r)).sort((a,b)=>a-b),th=abs[abs.length>>1]*.5,p={},exp={};
 const raw=C.map(c=>{const g=m.filter(x=>cls(x.r,th)===c);exp[c]=g.length?average(g.map(x=>x.r)):null;return (g.length+1)/(m.length+3)*100});
 const fl=raw.map(Math.floor);raw.map((v,i)=>[v-fl[i],i]).sort((a,b)=>b[0]-a[0]).slice(0,100-fl[0]-fl[1]-fl[2]).forEach(x=>fl[x[1]]++);
 C.forEach((c,i)=>p[c]=fl[i]);return {n:m.length,th,p,exp}}

// ---- Kalibrasyon: yalnızca olasılıkları düzeltir, kararı değiştirmez ----
const MIN=100,STEP=20,LIVE=30;
const round100=v=>{const f=v.map(Math.floor);v.map((x,i)=>[x-f[i],i]).sort((a,b)=>b[0]-a[0]).slice(0,100-f[0]-f[1]-f[2]).forEach(x=>f[x[1]]++);return f};
const apply=(p,m)=>Object.fromEntries(round100(C.map((c,i)=>(1-m.l)*p[c]+m.l*m.f[i])).map((v,i)=>[C[i],v]));
const brier=(q,key='p')=>average(q.map(r=>C.reduce((s,c)=>s+(r[key][c]/100-(cls(r.chg,r.th)===c?1:0))**2,0)));
// Bağımsız örnek: tahmin pencereleri çakışmayanlar (art arda basılan analizler sayıyı şişirmesin).
const indep=q=>{let free=0;return [...q].sort((a,b)=>a.t-b.t).filter(r=>r.t>=free&&(free=r.t+HZ[r.hz]))};
const resolved=async()=>{const O=new Map((await all('o')).map(o=>[o.id,o]));return (await all('p')).filter(r=>O.has(r.id)&&O.get(r.id).at>=r.t+HZ[r.hz]).map(r=>({...r,at:O.get(r.id).at,real:O.get(r.id).price,chg:(O.get(r.id).price/r.price-1)*100}))};
const logOf=async hz=>(await all('c')).filter(x=>x.hz===hz).sort((a,b)=>a.t-b.t);
const activeOf=log=>log.length?log[log.length-1].active:null;
async function calibrate(){const R=await resolved();
 for(const hz of Object.keys(HZ)){const q=indep(R.filter(r=>r.hz===hz&&r.p)),log=await logOf(hz),cur=activeOf(log),last=log[log.length-1];
  const add=(type,active,extra)=>addOnly('c',{id:Date.now()+'-'+hz+'-'+type,t:Date.now(),hz,type,active,n:q.length,...extra});
  if(cur){const live=q.filter(r=>r.calId===cur.id&&r.pc);
   if(live.length>=LIVE){const before=brier(live),after=brier(live,'pc');
    if(after>before){await add('rollback',cur.prev,{before,after,nVal:live.length});continue}}}
  if(q.length<MIN||(last&&q.length<last.n+STEP))continue;
  // Zamana göre ayrım: eğitim sonuçları, doğrulama başlamadan önce bilinmiş olmalı.
  const val=q.slice(Math.floor(q.length*.7)),train=q.filter(r=>r.at<=val[0].t),f=C.map(c=>train.filter(r=>cls(r.chg,r.th)===c).length/train.length*100);
  if(train.length<50)continue;
  let best={l:0,s:Infinity};for(let i=0;i<=20;i++){const m={l:i/20,f},s=brier(train.map(r=>({...r,pc:apply(r.p,m)})),'pc');if(s<best.s)best={l:m.l,s}}
  const m={id:'k'+Date.now()+'-'+hz,l:best.l,f,prev:cur?{id:cur.id,l:cur.l,f:cur.f,prev:null}:null};
  const before=brier(val),current=cur?brier(val.map(r=>({...r,pc:apply(r.p,cur)})),'pc'):before,after=brier(val.map(r=>({...r,pc:apply(r.p,m)})),'pc');
  const ok=after<Math.min(before,current)-.005;
  await add(ok?'activate':'reject',ok?m:cur,{before,current,after,l:m.l,nVal:val.length,nTrain:train.length})}}
async function journalRecord(s){const box=$('jNow');if(!s||s.action==='VERİ YOK')return;const hz=$('horizon').value;box.textContent='Olasılıklar hesaplanıyor…';
 try{const rows=parse(await api(`${SPOT}/api/v3/klines?symbol=BTCUSDT&interval=${hz}&limit=1000`)),price=+(await api(`${SPOT}/api/v3/ticker/price?symbol=BTCUSDT`)).price,e=estimate(rows,hz);
  if(!(price>0)||!e)throw Error('yetersiz veri');
  const t=Date.now(),ind={};for(const[k,a]of Object.entries({h1:s.a,h4:s.b,d1:s.d,w1:s.w}))ind[k]={score:a.score,rsi:a.rsi,macd:a.macd,atr:a.atr,e20:a.e20,e50:a.e50,e200:a.e200,vol:a.volumeRatio,buyDelta:a.buyDelta};
  const rec={id:t+'-'+hz,t,hz,price,decision:s.dir===1?'AL':s.dir===-1?'SAT':'BEKLE',n:e.n,th:e.th??null,p:e.p??null,engine:ENGINE_VERSION,pc:null,calId:null,exp:e.exp??null,frames:['1h','4h','1d','1w'],ind};
  const m=rec.p&&activeOf(await logOf(hz));if(m){rec.pc=apply(rec.p,m);rec.calId=m.id}
  if(!await addOnly('p',rec))throw Error('kayıt yazılamadı');
  box.innerHTML=`<div class="decision"><strong class="${rec.decision==='AL'?'up':rec.decision==='SAT'?'down':'flat'}">${rec.decision}</strong>Tahmin süresi: ${HN[hz]} · ${money(price)}${rec.decision==='SAT'?'<br>SAT: eldeki spotu azalt; açığa satış değildir.':''}</div>`+
   (e.p?C.map(c=>`<div class="rowstat">${CN[c]}: <b>%${(rec.pc||e.p)[c]}</b>${rec.pc?' (ham %'+e.p[c]+')':''} Bu yönde ortalama değişim: ${pct(e.exp[c])}</div>`).join('')+`<div class="warning">${rec.pc?'Kalibre edildi; yine de garanti değildir. ':''}DENEYSEL: ${e.n} benzer geçmiş durumdaki sıklıktır, doğrulanmış olasılık değildir. Yatay: ±${e.th.toFixed(2)}% içi.</div>`:`<div class="warning">Yalnızca ${e.n} benzer durum var (en az 30 gerekir); olasılık üretilmedi.</div>`);
 }catch(err){box.textContent='Günlüğe kaydedilemedi: '+err.message}
 journalReport()}
let settling=false;
async function settle(){if(settling)return;settling=true;try{const done=new Set((await all('o')).map(o=>o.id));
 for(const r of await all('p')){const due=r.t+HZ[r.hz],start=Math.ceil(due/6e4)*6e4;if(done.has(r.id)||Date.now()<start+6e4)continue;
  const k=(await api(`${SPOT}/api/v3/klines?symbol=BTCUSDT&interval=1m&startTime=${start}&limit=1`))[0];
  if(k&&k[0]-due<3e5&&+k[1]>0)await addOnly('o',{id:r.id,at:+k[0],price:+k[1]})}
 await calibrate()}catch{}finally{settling=false}journalReport()}
const advisorEl=document.createElement('section');advisorEl.className='panel';advisorEl.style.marginBottom='12px';document.querySelector('.pricebar').before(advisorEl);
function advisor(r){const head='<h2>Piyasa Öngörüsü</h2>';
 if(!r){advisorEl.innerHTML=head+'<div class="small">İlk analizden sonra öngörü burada görünür.</div>';return}
 const when=`${new Date(r.t).toLocaleString('tr-TR')} · ${HN[r.hz]} için · BTC ${money(r.price)}${Date.now()>r.t+HZ[r.hz]?' · <b class="down">SÜRESİ DOLDU, yeniden analiz et</b>':''}`;
 const act={AL:'ALIM DÜŞÜNÜLEBİLİR',SAT:'SPOTU AZALTMAYI DÜŞÜN',BEKLE:'BEKLE'}[r.decision],p=r.pc||r.p;
 let body=`<div class="decision"><div class="eyebrow">Danışman görüşü</div><strong class="${r.decision==='AL'?'up':r.decision==='SAT'?'down':'flat'}">${act}</strong><div class="small">${when}</div></div>`;
 if(p){const L={up:['Çıkış (artış)','artış','#22c55e'],flat:['Yatay','yatay seyir','#eab308'],down:['Düşüş','düşüş','#ef4444']},k=Object.keys(L).sort((a,b)=>p[b]-p[a]),gap=p[k[0]]-p[k[1]];
  body+=Object.entries(L).map(([c,[name,,col]])=>`<div style="margin:8px 0">${name}: <b>%${p[c]}</b>${r.exp[c]===null?'':` · ort. ${pct(r.exp[c])} (≈ ${money(r.price*(1+r.exp[c]/100))})`}<div style="height:8px;border-radius:4px;background:${col};width:${p[c]}%"></div></div>`).join('');
  const lean=gap<10?'Belirgin bir yön yok':gap<25?'Ilımlı bir eğilim var':'Belirgin bir eğilim var',agree={up:'AL',down:'SAT',flat:'BEKLE'}[k[0]]===r.decision;
  body+=`<div class="reason">${lean}. Geçmişteki benzer durumlara göre en sık sonuç <b>%${p[k[0]]} ile ${L[k[0]][1]}</b> oldu. ${agree?'Teknik karar bu görünümle uyumlu.':'Teknik karar bu sıklıkla aynı yönde değil; temkinli ol.'}</div>`+
   `<div class="warning">${r.pc?'Kalibre edilmiş':'Deneysel, kalibre edilmemiş'} tahmin · ${r.n} benzer örnek · Yatırım tavsiyesi veya garanti değildir.</div>`}
 else body+=`<div class="warning">Benzer geçmiş örnek az (${Number(r.n)||0}); yüzde verilmiyor.</div>`;
 advisorEl.innerHTML=head+body}
async function journalReport(){const P=(await all('p')).sort((a,b)=>b.t-a.t),E=await resolved(),_=advisor(P[0]),done=new Map(E.map(r=>[r.id,r]));
 const top=r=>C.reduce((a,b)=>r.p[b]>r.p[a]?b:a),f3=n=>n.toFixed(3),rate=(k,n)=>{const z=1.96,x=k/n,d=1+z*z/n,m=(x+z*z/(2*n))/d,h=z*Math.sqrt(x*(1-x)/n+z*z/(4*n*n))/d;return `%${number(x*100)} (%95 güven aralığı %${number(Math.max(0,m-h)*100)}–${number(Math.min(1,m+h)*100)}, n=${n})`};
 const rel=(q,key)=>[0,20,40,60,80].map(l=>{const g=q.flatMap(r=>C.map(c=>({p:r[key][c],y:cls(r.chg,r.th)===c?100:0}))).filter(x=>x.p>=l&&(x.p<l+20||l===80));return g.length?`%${l}–${l+20}: tahmin %${number(average(g.map(x=>x.p)))} → gerçek %${number(average(g.map(x=>x.y)))} (${g.length})`:''}).filter(Boolean).join('<br>');
 let html=`<div>${P.length} kayıt · ${E.length} sonuçlanan · ${P.length-E.length} bekleyen (hesaba katılmaz)</div>`;
 for(const hz of Object.keys(HZ)){const e=E.filter(r=>r.hz===hz),q=e.filter(r=>r.p),ni=indep(q).length,log=await logOf(hz),cur=activeOf(log);
  html+=`<div class="rowstat"><b>${HN[hz]}</b>Kalibrasyon: ${cur?'ETKİN (λ='+cur.l+')':ni<MIN?`KAPALI · yetersiz veri ${ni}/${MIN} bağımsız sonuç`:'KAPALI · doğrulanmış iyileşme yok'}`;
  if(q.length){const c=q.filter(r=>r.pc);
   html+=`<br>Yön doğruluğu ${rate(q.filter(r=>top(r)===cls(r.chg,r.th)).length,q.length)} · bağımsız n=${ni}<br>Ort. mutlak hata ${average(q.map(r=>Math.abs(r.chg-C.reduce((s,k)=>s+r.p[k]/100*(r.exp[k]??0),0)))).toFixed(2)} puan · Brier (ham) ${f3(brier(q))}`;
   if(c.length)html+=`<br>Canlı karşılaştırma (n=${c.length}): öncesi ${f3(brier(c))} → sonrası ${f3(brier(c,'pc'))}`;
   html+=`<details><summary>Güvenilirlik (ham)</summary>${rel(q,'p')}</details>`+(c.length?`<details><summary>Güvenilirlik (kalibre)</summary>${rel(c,'pc')}</details>`:'')}
  if(e.length){let eq=1,n=0;for(const r of indep(e.filter(r=>r.decision==='AL'))){eq*=1+(r.chg-FEE)/100;n++}
   html+=`<br>Sanal getiri ${pct((eq-1)*100)} (${n} AL, %${FEE} maliyet)`;
   for(const d of ['AL','SAT','BEKLE']){const g=e.filter(r=>r.decision===d),t=g.filter(r=>Number.isFinite(r.th));html+=`<br>${d}: ${g.length}`+(g.length?` · isabet ${t.length?'%'+number(t.filter(r=>cls(r.chg,r.th)===(d==='AL'?'up':d==='SAT'?'down':'flat')).length/t.length*100):'—'} · ort. değişim ${pct(average(g.map(r=>r.chg)))}`:'')}}
  if(log.length)html+=`<details><summary>Kalibrasyon geçmişi (${log.length})</summary>${[...log].reverse().map(x=>`${new Date(x.t).toLocaleString('tr-TR')} · ${{activate:'Etkinleştirildi',reject:'Reddedildi',rollback:'Geri alındı'}[x.type]} · n=${x.n}, doğrulama ${x.nVal} · Brier ${f3(x.before)} → ${f3(x.after)}`).join('<br>')}</details>`;
  html+='</div>'}
 html+=P.slice(0,30).map(r=>{const o=done.get(r.id),p=r.pc||r.p;return `<div class="rowstat">${new Date(r.t).toLocaleString('tr-TR')} · ${HN[r.hz]} · <b>${r.decision}</b> ${money(r.price)}${p?` · ↑%${p.up} ↓%${p.down} ↔%${p.flat}${r.pc?' (kalibre)':''}`:''}<br>${o?'Gerçekleşen '+money(o.real)+' ('+pct(o.chg)+')':'Sonuç bekleniyor'}</div>`}).join('');
 $('jReport').innerHTML=html}
function saveFile(name,text,type){if(window.AndroidFiles)return AndroidFiles.save(name,type,text);const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
$('expJson').onclick=async()=>saveFile('btc-gunluk.json',JSON.stringify({v:2,p:await all('p'),o:await all('o'),c:await all('c')}),'application/json');
$('expCsv').onclick=async()=>{const O=new Map((await all('o')).map(o=>[o.id,o]));saveFile('btc-gunluk.csv','motor,kal_yukselis,kal_dusus,kal_yatay,tarih,sure,fiyat,karar,yukselis,dusus,yatay,bek_yukselis,bek_dusus,bek_yatay,gerceklesen,gostergeler\n'+(await all('p')).map(r=>[String(r.engine||'1.0').replace(/[^0-9.]/g,''),...C.map(c=>r.pc?.[c]??''),new Date(r.t).toISOString(),r.hz,r.price,r.decision,...C.map(c=>r.p?.[c]??''),...C.map(c=>r.exp?.[c]??''),O.get(r.id)?.price??'','"'+JSON.stringify(r.ind).replace(/"/g,'""')+'"'].join(',')).join('\n'),'text/csv')};
// İçe aktarılan veri güvenilmezdir: her alan doğrulanır.
const num=Number.isFinite,okQ=q=>q==null||C.every(c=>num(q[c])),okM=m=>m===null||(m&&typeof m.id==='string'&&m.l>=0&&m.l<=1&&Array.isArray(m.f)&&m.f.length===3&&m.f.every(num)&&okM(m.prev??null)),
okC=x=>x&&typeof x.id==='string'&&HZ[x.hz]&&['activate','reject','rollback'].includes(x.type)&&[x.t,x.n,x.nVal,x.before,x.after].every(num)&&okM(x.active),okP=r=>r&&okQ(r.pc)&&num(r.t)&&HZ[r.hz]&&r.id===r.t+'-'+r.hz&&r.price>0&&['AL','SAT','BEKLE'].includes(r.decision)&&(r.p===null||(r.exp&&num(r.th)&&C.every(c=>num(r.p[c])&&(r.exp[c]===null||num(r.exp[c])))));
$('impFile').onchange=async e=>{try{const d=JSON.parse(await e.target.files[0].text());let n=0;for(const r of d.p)if(okP(r)&&await addOnly('p',r))n++;for(const o of d.o)if(typeof o.id==='string'&&o.price>0&&num(o.at))await addOnly('o',{id:o.id,at:o.at,price:o.price});for(const x of d.c||[])if(okC(x))await addOnly('c',x);await calibrate();alert(n+' kayıt geri yüklendi.')}catch{alert('Dosya okunamadı.')}e.target.value='';journalReport()};
$('impBtn').onclick=()=>$('impFile').click();
journalReport();settle();setInterval(settle,60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)settle()});window.addEventListener('online',settle);
