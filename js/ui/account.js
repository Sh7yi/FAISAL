// Page "Paper account": pretend $500 accounts that trade 0.1 lot when the price is close to a big order.
// Two of them run side by side: one trades at once, one only after the order has waited for a minute.
// It is added from outside like the price studier. It only reads the orders and prices of ATLAS,
// has its own storage, and cannot reach a broker.
// The number makes sure that the phone never mixes an old and a new file.
import {Account,RULE,LIMIT,WAITS,MONEY,at,margin,money,okPts,okOz} from '../core/account.js?v=3';

const app=window.ATLAS,{$,esc,fmtQ}=app;
const key=(v,w)=>'atlas.account.v1.'+v+(w?'':'.now'),f2=x=>x.toFixed(2),px=c=>f2(c/100);
const usd=x=>(x<0?'−':x>0?'+':'')+'$'+f2(Math.abs(x)),tone=x=>x>0?'up':x<0?'dn':'dim';
const name=s=>s>0?'BUY':'SELL',col=s=>s>0?'up':'dn';
const span=ms=>{const s=Math.max(0,Math.round(ms/1000));return s<90?s+' s':Math.round(s/60)+' min'};
const WHY={target:'reached the target',stop:'hit the stop',time:'closed after 30 minutes',empty:'ran out of money'};
const lvl=c=>c===null?'none':px(c),num=v=>String(v).replace('-','−');
let all2=[],w0=(()=>{try{return +localStorage.getItem('atlas.account.view')||0}catch{return 0}})(),ac=null,venue='',engine=null,mine=false,release=null,asking=false,error='',sure=0,open=null,dirty=false,savedAt=0,drawnAt=0;

const css=document.createElement('style');
css.textContent=`.pa-top{background:var(--panel);border-radius:12px;padding:14px;margin:10px 0}.pa-top .big{margin:2px 0 10px}.pa-top .kv{grid-template-columns:repeat(4,1fr)}
.pa-open{border:1px solid var(--line);border-left:5px solid var(--side);border-radius:12px;padding:12px 14px;margin:10px 0}.pa-open h3{margin:0 0 8px;font-size:17px;display:flex;justify-content:space-between;gap:10px}.pa-open h3 span{font-family:var(--mono)}.pa-open .kv{grid-template-columns:repeat(4,1fr);gap:8px}.pa-open .kv b{font-size:14px}
.pa .tl,.pa-sheet .tl{grid-template-columns:62px 14px minmax(0,1fr) auto}.pa .tl em{white-space:normal}.pa-chart{width:100%;height:auto;display:block;background:var(--panel);border-radius:10px;margin:10px 0}
.pa-set{background:var(--panel);border-radius:12px;padding:4px 14px 12px;margin:8px 0}.pa-set input{background:var(--bg)}
.pa-pt{display:grid;grid-template-columns:minmax(0,1fr) 48px 84px 48px;gap:6px;align-items:center;margin-top:12px}.pa-pt b{font-size:15px}.pa-pt .btn{padding:0;font-size:22px;background:var(--panel2)}.pa-pt input{text-align:center;font-family:var(--mono);padding:0 4px}.pa-say{margin:5px 0 0;font-size:13px;color:var(--dim)}.pa-say.bad{color:var(--dn)}
.pa .tl em.pa-sz,.pa-sz{display:block;padding-bottom:6px;background:linear-gradient(var(--c),var(--c)) 0 100%/var(--w) 3px no-repeat,linear-gradient(var(--panel2),var(--panel2)) 0 100%/100% 3px no-repeat}.pa-by{margin-top:8px}
.pa .btn[data-sure="1"]{background:var(--dn);color:#fff}`;
document.head.append(css);

// ---------- account ----------
const read=(v,w)=>{try{return JSON.parse(localStorage.getItem(key(v,w)))}catch{return null}};
const load=v=>{all2=WAITS.map(w=>new Account(read(v,w),w));ac=all2.find(a=>a.d.wait===w0)||all2[0]};
function save(now){
  if(!mine||!all2.length||(!dirty&&!now)||(!now&&Date.now()-savedAt<5000))return;
  try{for(const a of all2)localStorage.setItem(key(venue,a.d.wait),JSON.stringify(a.d));dirty=false;savedAt=Date.now();error=''}
  catch(x){error='The phone could not save the account: '+x.message}
}
// Only one open ATLAS may trade in one account.
function own(){
  if(mine||asking||!venue)return;
  const v=venue,go=()=>{load(v);mine=true};
  if(!navigator.locks)return go();
  asking=true;
  navigator.locks.request('atlas.account.'+v,{ifAvailable:true},lock=>{if(!lock||v!==venue)return;go();return new Promise(r=>{release=r})}).catch(x=>{error=String(x)}).finally(()=>{asking=false});
}
function change(e){
  take();pend=null;save(true);release?.();release=null;mine=false;engine=e;venue=e.venue;load(venue);open=null;own();
}
// A small line of the price around a trade, kept with the trade.
function path(p){
  const H=engine.heat.a,a=Math.max(p.order.t0-15000,p.t-6e5),z=p.end+8000,i0=at(H,a),C=H.slice(i0,at(H,z+1)),k=Math.max(1,Math.ceil(C.length/110)),o=[];
  for(let i=0;i<C.length;i+=k)o.push([Math.round((C[i].t-p.t)/1000),Math.round((C[i].bb+C[i].ba)/2-p.en)]);
  const l=C.at(-1);if(l)o.push([Math.round((l.t-p.t)/1000),Math.round((l.bb+l.ba)/2-p.en)]);
  return o;
}
function trade(){
  try{
    const e=app.e;
    if(!e?.venue)return;
    if(engine!==e){change(e);return}
    if(!mine){own();if(!mine&&Date.now()-savedAt>2000){savedAt=Date.now();load(venue)}return} // only shows what the other window does
    const H=e.heat.a,l=H.at(-1);
    if(!e.liq||!l)return;
    // After a pause ATLAS marks the missing time as done when its real trades have been loaded.
    const busy=e.liq.last<l.t; // ATLAS is just building its list of orders again
    for(const a of all2)run(a,e,H,l,busy);
  }catch(x){error='The paper account stopped for a moment: '+x.message}
}
function run(a,e,H,l,busy){
    const d=a.d,tell=a===ac?m=>app.toast(m):()=>{}; // only the account you look at sends messages
    const q=d.open&&l.t-d.last>5000?e.gaps.filter(g=>g.why==='connection'&&g.to>d.last&&g.from<l.t):[];
    const got=a.step(busy?[]:e.liq.segs,H,e.trades.a,q.length>0&&q.every(g=>g.ok));
    for(const x of got){
      dirty=true;
      if(x.type==='open'){const t=x.trade;t.order.x=+times(t.order.oz).toFixed(2);tell(`Paper ${name(t.side)} 0.1 lot at ${px(t.en)} · stop ${lvl(t.sl)} · target ${lvl(t.tp)}`)}
      if(x.type==='close'){const t=x.trade;try{t.path=path(t)}catch{}d.trades.slice(30).forEach(r=>{delete r.path});tell(`Paper ${name(t.side)} ${WHY[t.why]} · ${usd(t.usd)} · account $${f2(d.balance)}`)}
    }
    if(got.length)save(true);else if(d.open){dirty=true;save()} // the last seen second is needed after a pause
}
function tick(){
  trade();
  if(app.page==='account'&&!document.hidden&&Date.now()-drawnAt>450){drawnAt=Date.now();draw()}
}
setInterval(tick,250);
document.addEventListener('visibilitychange',()=>{if(document.hidden){take();save(true)}});
addEventListener('pagehide',()=>{take();save(true)});

// ---------- how big an order is ----------
// The usual size is the middle one of all big orders of the last hour.
let usualAt=0,usualOf=null,sizes=[];
function usual(){
  if(usualOf===engine&&Date.now()-usualAt<5000)return sizes;
  const L=engine?.liq;usualAt=Date.now();usualOf=engine;
  return sizes=L?L.segs.filter(s=>s.t1>L.last-36e5).map(s=>s.qm).sort((a,b)=>a-b):[];
}
const times=q=>{const a=usual();return a.length<20?0:q/a[a.length>>1]};
const word=x=>x<.7?'smaller than usual':x<1.5?'usual size':x<2.5?'bigger than usual':'much bigger than usual';
const cost=(q,p)=>{const v=q*p;return v>=1e6?`$${(v/1e6).toFixed(1)} million`:`$${(Math.round(v/1000)*1000).toLocaleString('en')}`};
const big=(q,p,x)=>`${x?`${word(x)[0].toUpperCase()+word(x).slice(1)}, ${x.toFixed(1)}×. `:''}About ${cost(q,p)}`;
const bar=(o,p,q,x)=>`<em class="pa-sz" style="--c:var(--${col(o)});--w:${x?Math.min(100,x/3*100).toFixed(0):0}%">${big(q,p,x)}</em>`;
// Result of the trades for small, middle and large orders.
function bySize(T){
  const G=[['Under 50 oz',0,50],['50 to 100 oz',50,100],['Over 100 oz',100,1e9]].map(([n,a,z])=>[n,T.filter(t=>t.order.oz>=a&&t.order.oz<z)]);
  return `<table class="pa-by"><tr><th>Size of the order</th><th>Trades</th><th>Won</th><th>Result</th></tr>${G.map(([n,L])=>{const u=L.reduce((s,t)=>s+t.usd,0);return `<tr><td>${n}</td><td>${L.length}</td><td>${L.length?Math.round(100*L.filter(t=>t.usd>0).length/L.length)+'%':'–'}</td><td class="${tone(u)}">${L.length?usd(u):'–'}</td></tr>`}).join('')}</table>`;
}
// The order behind the open trade, as it is right now.
function nowOf(p){
  const s=engine.liq?.segs.find(s=>s.id===p.order.id);if(!s)return '';
  return s.fate==='open'&&!s.low?` It is ${fmtQ(s.q)} oz now.`:s.fate==='open'?` It is getting smaller, ${fmtQ(s.q)} oz now.`:s.fate==='out'||s.fate==='cut'?'':' It is gone now.';
}

// ---------- page ----------
function chart(p,P,live){
  if(!P||P.length<3)return '';
  // A stop or target that is far away is drawn at the edge, so that the price stays readable.
  const o=Math.round(p.order.p*100)-p.en,far=Math.max(250,...P.map(a=>Math.abs(a[1])*1.5),Math.abs(o)),cut=v=>Math.max(-far,Math.min(far,v)),S=[['Target',p.tp,'up','5 4'],['Stop',p.sl,'dn','2 4']].filter(a=>a[1]!==null).map(([n,c,k,h])=>{const v=c-p.en,w=cut(v);return{n,c,k,h,v:w,m:w===v?'':v>w?' ↑':' ↓'}}),Y=P.map(a=>a[1]).concat(S.map(a=>a.v),o),hi=Math.max(...Y)+15,lo=Math.min(...Y)-15,a=P[0][0],z=Math.max(P.at(-1)[0],a+30);
  const x=t=>8+(262)*(t-a)/(z-a),y=v=>10+150*(hi-v)/(hi-lo),x0=Math.max(8,x((p.order.t0-p.t)/1000)),xe=x(0);
  const L=[...S.map(a=>[a.v,a.n+' '+px(a.c)+a.m,`var(--${a.k})`]),[o,'Order '+f2(p.order.p),`var(--${col(p.order.side)})`],[0,name(p.side)+' '+px(p.en),'var(--ink)']].sort((m,n)=>n[0]-m[0]).map(r=>({y:y(r[0]),t:r[1],c:r[2]}));
  L.forEach((r,i)=>{r.l=i?Math.max(r.y,L[i-1].l+13):r.y});for(let i=L.length-1,m=176;i>=0;i--,m-=13)if(L[i].l>m)L[i].l=m;else break;
  return `<svg class="pa-chart" viewBox="0 0 360 186" role="img" aria-label="Price around this trade">
    ${S.map(a=>`<path d="M${xe} ${y(a.v)}H270" stroke="var(--${a.k})" stroke-dasharray="${a.h}"/>`).join('')}
    <path d="M${x0} ${y(o)}H${Math.max(xe,x0+3)}" stroke="var(--${col(p.order.side)})" stroke-width="4" stroke-linecap="round"/>
    <path d="M${P.map(([t,v])=>x(t).toFixed(1)+' '+y(v).toFixed(1)).join('L')}" fill="none" stroke="var(--ink)" stroke-width="1.6" stroke-linejoin="round"/>
    <circle cx="${xe}" cy="${y(0)}" r="5" fill="var(--blue)"/>${live?'':`<rect x="${x((p.end-p.t)/1000)-4.5}" y="${y(p.out-p.en)-4.5}" width="9" height="9" fill="var(--${p.usd>0?'up':'dn'})"/>`}
    ${L.map(r=>`<text x="276" y="${(r.l+4).toFixed(1)}" font-size="11" fill="${r.c}">${r.t}</text>`).join('')}
    <text x="8" y="180" font-size="11" fill="var(--dim)">${app.tm(p.t+a*1000,1)}</text><text x="270" y="180" text-anchor="end" font-size="11" fill="var(--dim)">${app.tm(p.t+z*1000,1)}</text></svg>`;
}
const row=t=>`<button class="tl" data-t="${t.id}"><time>${app.tm(t.t,1)}</time><i class="dm ${col(t.side)}"></i><span><b>${name(t.side)} at ${px(t.en)}</b><em>${WHY[t.why][0].toUpperCase()+WHY[t.why].slice(1)} at ${px(t.out)} after ${span(t.end-t.t)} · order ${fmtQ(t.order.oz)} oz</em></span><u class="${tone(t.usd)}">${usd(t.usd)}</u></button>`;
function curve(d){
  const A=[d.start,...d.trades.map(t=>t.balance).reverse()];if(A.length<3)return '';
  const hi=Math.max(...A),lo=Math.min(...A),x=i=>6+348*i/(A.length-1),y=v=>8+64*(hi-v)/Math.max(.01,hi-lo);
  return `<svg class="pa-chart" viewBox="0 0 360 80" role="img" aria-label="Account after each trade"><path d="M6 ${y(d.start)}H354" stroke="var(--dim)" stroke-dasharray="3 5"/><path d="M${A.map((v,i)=>x(i).toFixed(1)+' '+y(v).toFixed(1)).join('L')}" fill="none" stroke="var(--${d.balance>=d.start?'up':'dn'})" stroke-width="2"/></svg><p class="dim sm">The account after each trade. Dotted line: $${f2(d.start)}.</p>`;
}
function draw(){
  if(!$('#page .pa'))return;
  const put=(id,h)=>{const x=$('#pa-'+id);if(x&&x._h!==h){x._h=h;x.innerHTML=h}};
  if(!ac||!engine)return;
  const d=ac.d,c=engine.heat.a.at(-1),p=d.open,s=ac.sum(),w=ac.worth(c),need=c?margin(c.ba/100):0;
  put('top',`<div class="ps-bar pa-way">${all2.map(a=>`<button class="chip${a===ac?' on':''}" data-w="${a.d.wait}">${a.d.wait?'Wait 1 minute':'No waiting'} · $${f2(a.d.balance+a.worth(c))}</button>`).join('')}</div><div class="dim sm">Paper account · ${app.V().name} · ${d.wait?'orders that waited 1 minute':'trades at once'}</div><div class="big">$${f2(d.balance+w)}</div><div class="kv">${[['Result',usd(s.usd),tone(s.usd)],['Trades',s.n,''],['Won',s.won,'up'],['Lost',s.lost,'dn']].map(([n,v,k])=>`<div><span>${n}</span><b class="${k}">${v}</b></div>`).join('')}</div>`);
  const state=app.rp?'The replay is on. The account only follows the live market.':app.hold?'Real gold is closed. No new trades until it opens.':!mine?'ATLAS is open in another window. The account trades there.':engine.stale||!c?'Waiting for live orders…':ac.waiting?'Loading the price of the time ATLAS was closed…':d.balance<need?`The account is too small for 0.1 lot now. It needs $${f2(need)}. Tap “Reset the account” to start again with $500.`:p?'A trade is open. No second one is opened.':d.next?'Now! Opening a trade…':'Watching. It trades by itself when the price does it.';
  put('state',state+(error?'<br>'+esc(error):''));
  if(p&&c){
    const left=RULE.hold-(c.t-p.t);let P='';try{P=chart(p,path({...p,end:c.t}),true)}catch{}
    put('open',`<div class="pa-open" style="--side:var(--${col(p.side)})"><h3><b class="${col(p.side)}">${name(p.side)} 0.1 lot</b><span class="${tone(w)}">${usd(w)}</span></h3><div class="kv">${[['Opened at',px(p.en)],['Price now',px(p.side>0?c.bb:c.ba)],['Stop',lvl(p.sl)],['Target',lvl(p.tp)]].map(([n,v])=>`<div><span>${n}</span><b>${v}</b></div>`).join('')}</div>${P}<div class="row"><button class="btn g" id="pa-mod"${mine?'':' disabled'}>Change stop and target</button></div><p class="sm dim">A big ${p.order.side>0?'buy':'sell'} order of ${fmtQ(p.order.oz)} oz had waited ${span(p.t-p.order.t0)} at ${f2(p.order.p)} when the price came close.${nowOf(p)}</p>${bar(p.order.side,p.order.p,p.order.oz,p.order.x)}<p class="sm dim">Closes by itself in ${span(left)} at the latest.</p></div>`);
  }else put('open','');
  setup();live(c);
  const N=!p&&c&&engine.liq?ac.next(engine.liq.segs,c):[];
  put('next',p?'':`<h2>Orders it is looking at</h2>${N.length?N.map(({s,g,age})=>`<div class="tl"><time>${span(age)}</time><i class="dm ${col(s.side)}"></i><span><b>${s.side>0?'Buy':'Sell'} ${fmtQ(s.q)} oz at ${f2(s.p)}</b><em>${s.q<d.set.min?`Too small. You want at least ${d.set.min} oz`:age<d.wait?`Must wait ${span(d.wait-age)} more`:g<=.5?'Was already close, so it is not used':`Ready. ${name(-s.side)} when the price comes ${f2(g-.5)} closer`}</em>${bar(s.side,s.p,s.q,times(s.q))}</span><u>${f2(g)}</u></div>`).join('')+'<p class="dim sm">Left: how long it has waited. Right: how far away the price is. Line: how big it is. A full line is 3 times the usual size.</p>':'<p class="dim">No big order is near enough now.</p>'}`);
  put('list',d.trades.length?`<h2>Trades</h2>${curve(d)}${bySize(d.trades)}${d.trades.slice(0,60).map(row).join('')}`:'<h2>Trades</h2><p class="dim">No trade yet. In the test there were about '+(d.wait?70:600)+' a day while gold was open.</p>');
  const b=$('#pa-reset');if(b){const on=Date.now()<sure;b.textContent=on?'Tap again to start again with $500':'Reset the account';b.dataset.sure=on?1:0;b.disabled=!mine}
}
function show(){
  $('#page').innerHTML=`<div class="wrap pa"><h1>Paper account</h1><div class="pa-top" id="pa-top"></div><p id="pa-state"></p><div id="pa-open"></div>
    <h2>Stop loss and take profit, in points</h2><div class="pa-set">${pts('sl','Stop loss')}${pts('tp','Take profit')}<p class="pa-say" id="pa-say"></p></div>
    <h2>How big must the order be?</h2><div class="pa-set">${pts('min','Smallest, oz')}<div class="ps-bar">${[[0,'Any'],[50,'50 oz'],[100,'100 oz'],[150,'150 oz']].map(([v,n])=>`<button class="chip" data-min="${v}">${n}</button>`).join('')}</div></div><div id="pa-next"></div><div id="pa-list"></div>
    <h2>The rule</h2><p>The price is within 0.50 of a big order for the first time. Then it trades <b>through</b> the order: a sell order above gives BUY, a buy order below gives SELL.</p>
    <p><b>No waiting:</b> it trades at once, also when the order shows up that close. <b>Wait 1 minute:</b> only orders that have already waited for 1 minute. Both accounts trade at the same time, each with its own $500.</p>
    <p>Size 0.1 lot (10 ounces). Stop loss and take profit are the points you set above. 100 points are 1.00 in price, that is $10. Fast gold can jump over the stop, then you lose more. Closed after 30 minutes at the latest. One trade at a time. The gap between buy and sell price is paid, and $0.70 fee for each trade.</p>
    <p class="note">Pretend money only. Nothing is sent to your broker. On four recorded days, “No waiting” lost about $2.80 a trade and “Wait 1 minute” made about $0.90 a trade, both with a stop of 100 and a target of 200 points. The second was the best of about 90 that were tried, and that can be luck. ATLAS must be open to start a trade. If you leave while a trade is open, it is finished with the real prices of that time.</p>
    <div class="row"><button class="btn" id="pa-reset">Reset the account</button></div></div>`;
  $('#page').onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.id==='pa-reset'&&mine){if(Date.now()<sure){sure=0;ac.reset();save(true);app.toast('This paper account starts again with $500.')}else sure=Date.now()+4000;return draw()}
    if(b.dataset.w){take();pend=null;w0=+b.dataset.w;sure=0;ac=all2.find(a=>a.d.wait===w0)||ac;try{localStorage.setItem('atlas.account.view',w0)}catch{}return draw()}
    if(b.id==='pa-mod')return change2();
    if(b.dataset.min){box('min').value=b.dataset.min;plan(0);return take()}
    if(b.dataset.by)return by(b.dataset.k,+b.dataset.by);
    if(b.dataset.t)story(+b.dataset.t);
  };
  $('#page').oninput=e=>{const k=e.target.dataset?.pt;if(k)plan(1500)};
  $('#page').onchange=e=>{if(e.target.dataset?.pt)take()};
  take();draw();
}

// ---------- stop loss and take profit in points ----------
const pts=(k,n,u=k==='min'?'':' points')=>`<div class="pa-pt"><b>${n}</b><button class="btn" data-by="-10" data-k="${k}" aria-label="${n}: 10${u} less">−</button><input data-pt="${k}" inputmode="numeric" autocomplete="off" maxlength="6" aria-label="${n}${u&&' in'+u}"><button class="btn" data-by="10" data-k="${k}" aria-label="${n}: 10${u} more">+</button></div><p class="pa-say" data-say="${k}"></p>`;
const toNum=x=>{const t=x.trim().replace('−','-');return /^-?\d{1,5}$/.test(t)?+t:NaN};
let pend=null,timer=0; // numbers that are typed but not saved yet
const box=k=>$(`#page input[data-pt="${k}"]`);
const KEYS=['sl','tp','min'];
function tellMin(v){
  if(!okOz(v))return['Write 0 to 5000. 0 is every big order.',1];
  const a=usual(),n=a.filter(q=>q>=v).length,m=a.length>=20?` The usual size now is ${fmtQ(a[a.length>>1])} oz.`:'';
  return[v?`Only orders of at least ${v} oz.${m?` In the last hour ${n} of ${a.length} were that big.`:''}${m}`:`Every big order counts.${m}`,0];
}
const tell=(k,v)=>k==='min'?tellMin(v):!okPts(v)?[`Write ${LIMIT.min} to ${LIMIT.max}, or 0 for none.`,1]:v===0?[k==='sl'?'No stop loss. A trade can then lose a lot.':'No take profit.',0]:[`${f2(v/100)} in price: ${usd((k==='sl'?-1:1)*v/100*MONEY.oz-MONEY.fee*MONEY.oz)} with the fee`,0];
function hint(){for(const k of KEYS){const x=box(k),q=$(`#page [data-say="${k}"]`);if(!x||!q)continue;const [t,bad]=tell(k,toNum(x.value));if(q.textContent!==t)q.textContent=t;q.classList.toggle('bad',!!bad)}}
// Shows what is saved, but never while the owner is typing.
function setup(){
  if(!box('sl'))return;
  if(!pend){for(const k of KEYS){const x=box(k),v=ac.d.set[k];if(x.value!==String(v))x.value=v}hint()}
  for(const b of $('#page').querySelectorAll('[data-min]'))b.classList.toggle('on',+b.dataset.min===(pend?pend.min:ac.d.set.min));
  for(const x of $('#page').querySelectorAll('.pa-set input,.pa-set button'))x.disabled=!mine;
  const q=$('#pa-say'),t=pend?'Saving…':`Points like in MT5: 100 points are 1.00 in price, $10 with 0.1 lot. ${ac.d.open?'This is for the next trades. The open trade has its own button above.':'For the next trades of this account.'}`;
  if(q.textContent!==t)q.textContent=t;
}
function plan(ms){pend={a:ac};for(const k of KEYS)pend[k]=toNum(box(k).value);clearTimeout(timer);timer=setTimeout(take,ms);hint()}
function take(){
  clearTimeout(timer);const n=pend;if(!n)return;
  if(!mine||!all2.includes(n.a)){pend=null;return}
  if(!okPts(n.sl)||!okPts(n.tp)||!okOz(n.min)){if(!box('sl'))pend=null;return} // stays open until the number is right
  pend=null;const was=n.a.d.set;n.a.points(n.sl,n.tp);n.a.size(n.min);
  if(was.min!==n.min){save(true);app.toast(n.min?`Next trades: only orders of at least ${n.min} oz`:'Next trades: every big order')}
  if(was.sl!==n.sl||was.tp!==n.tp){save(true);app.toast(`Next trades: stop ${n.sl||'none'}, target ${n.tp||'none'}${n.sl||n.tp?' points':''}`)}
  if(box('sl'))draw();
}
function by(k,n){
  const x=box(k),v=toNum(x.value);let w=Number.isNaN(v)?ac.d.set[k]:v+n;
  if(k!=='min'&&w>0&&w<LIMIT.min)w=n<0?0:LIMIT.min; // 0 is “none”, the smallest number is 20
  x.value=Math.max(0,Math.min(k==='min'?5000:LIMIT.max,w));plan(700);
}
// The open trade: the same two numbers, counted from the price where it opened.
let mod=null;
const price=(p,k)=>mod[k]===null?null:p.en+(k==='sl'?-1:1)*p.side*mod[k];
function change2(){
  const p=ac.d.open;if(!p||!mine)return;
  mod={a:ac,id:p.id,sl:p.sl===null?null:(p.en-p.sl)*p.side,tp:p.tp===null?null:(p.tp-p.en)*p.side};
  app.sheet(`<div class="pa-sheet" id="pa-m"><h1 class="${col(p.side)}">${name(p.side)} 0.1 lot at ${px(p.en)}</h1><p id="pm-now"></p>
    <h2>Stop loss and take profit, in points</h2>
    ${pts('sl','Stop loss')}<div class="row"><button class="chip" data-set="sl" data-to="0">Stop at my price</button><button class="chip" data-set="sl" data-to="">No stop</button></div>
    ${pts('tp','Take profit')}<div class="row"><button class="chip" data-set="tp" data-to="">No target</button></div>
    <p class="dim sm">Points are counted from ${px(p.en)}, where the trade opened. A stop below 0 keeps a profit.</p><p class="pa-say bad" id="pm-bad"></p><div class="row"><button class="btn p g" id="pm-ok">Save</button></div></div>`,s=>{
    s.onclick=e=>{
      const b=e.target.closest('button');if(!b||!mod)return;
      if(b.id==='pm-ok')return send();
      const k=b.dataset.set||b.dataset.k;if(!k)return;
      if(b.dataset.set)mod[k]=b.dataset.to===''?null:+b.dataset.to;
      else mod[k]=Number.isInteger(mod[k])?Math.max(-LIMIT.max,Math.min(LIMIT.max,mod[k]+ +b.dataset.by)):ac.d.set[k]||RULE[k];
      s.querySelector(`input[data-pt="${k}"]`).value=mod[k]===null?'none':num(mod[k]);live(engine.heat.a.at(-1));
    };
    s.oninput=e=>{const k=e.target.dataset.pt;if(k){mod[k]=toNum(e.target.value);live(engine.heat.a.at(-1))}};
    for(const k of['sl','tp'])s.querySelector(`input[data-pt="${k}"]`).value=mod[k]===null?'none':num(mod[k]);
  });
  live(engine.heat.a.at(-1));
}
const BAD={gone:'This trade is already closed.',wait:'Waiting for the live price…'};
// What is wrong with the numbers in the sheet now, or ''.
function wrong(p,c){
  if(!p||p.id!==mod.id||mod.a!==ac)return BAD.gone;
  if(!c||ac.waiting||engine.stale||app.hold)return BAD.wait;
  const x=p.side>0?c.bb:c.ba,sl=price(p,'sl'),tp=price(p,'tp'),up=p.side>0;
  if(Number.isNaN(sl)||Number.isNaN(tp))return 'Write a whole number.';
  if(sl!==null&&(x-sl)*p.side<=0)return `The price is already there. The stop must be ${up?'below':'above'} ${px(x)}.`;
  if(tp!==null&&(tp-x)*p.side<=0)return `The price is already there. The target must be ${up?'above':'below'} ${px(x)}.`;
  return '';
}
function live(c){
  const m=$('#pa-m');if(!m||!mod)return;
  const p=ac.d.open,bad=wrong(p,c),T=(id,t)=>{const q=m.querySelector(id);if(q.textContent!==t)q.textContent=t};
  T('#pm-bad',bad);m.querySelector('#pm-ok').disabled=!!bad;
  if(bad===BAD.gone){const t=ac.d.trades.find(x=>x.id===mod.id);T('#pm-now',t?`It ${WHY[t.why]}: ${usd(t.usd)}.`:'');return}
  T('#pm-now',`Price now ${px(p.side>0?c.bb:c.ba)} · ${usd(ac.worth(c))}`);
  for(const k of['sl','tp']){const v=price(p,k);T(`[data-say="${k}"]`,v===null?(k==='sl'?'No stop loss. This trade can then lose a lot.':'No take profit.'):Number.isNaN(v)?'Write a whole number.':`At ${px(v)}: ${usd(money(p,v))} with the fee`)}
}
function send(){
  const p=ac.d.open,c=engine.heat.a.at(-1);
  if(!mine||wrong(p,c))return live(c);
  const no=mod.a.modify(mod.id,price(p,'sl'),price(p,'tp'),c);
  if(no){live(c);return}
  save(true);mod=null;app.close();app.toast(`Open trade changed: stop ${lvl(p.sl)}, target ${lvl(p.tp)}`);draw();
}
function story(id){
  const t=ac.d.trades.find(x=>x.id===id);if(!t)return;
  app.sheet(`<div class="pa-sheet"><h1 class="${col(t.side)}">${name(t.side)} 0.1 lot · <span class="${tone(t.usd)}">${usd(t.usd)}</span></h1>${chart(t,t.path)||''}
    <p>A big ${t.order.side>0?'buy':'sell'} order of ${fmtQ(t.order.oz)} oz had waited ${span(t.t-t.order.t0)} at ${f2(t.order.p)}. ${big(t.order.oz,t.order.p,t.order.x)}. The price came within ${f2(Math.max(0,t.away)/100)}, so it opened a ${name(t.side)} at ${px(t.en)} (${app.tm(t.t,1)}).</p>
    <p>It ${WHY[t.why]} at ${px(t.out)} after ${span(t.end-t.t)} (${app.tm(t.end,1)}). The price moved ${f2(Math.abs(t.move))} ${t.move>=0?'your way':'against you'}: ${usd(t.move*MONEY.oz)}, minus $${f2(MONEY.fee*MONEY.oz)} fee. The account was $${f2(t.balance)} after it.</p>
    <p>Stop ${lvl(t.sl)}, target ${lvl(t.tp)}.${t.was?` You changed them ${t.was.length===1?'once':t.was.length+' times'} during the trade. At first: stop ${lvl(t.was[0][1])}, target ${lvl(t.was[0][2])}.`:''}</p>
    ${t.pause?`<p class="dim sm">ATLAS was closed for a part of this trade. ${t.unseen?'The prices of that time could not be loaded, so the result is not certain.':'The real trades of that time were used.'}</p>`:''}</div>`);
}

app.pages.account={show,up(){}};
const more=app.pages.more,all=more.show;
more.show=function(){all.call(this);$('#page .tiles')?.insertAdjacentHTML('afterbegin','<button data-p="account"><b>Paper account</b><span>$500, 0.1 lot, trades by itself with pretend money</span></button>')};
if(location.hash==='#account'||app.page==='more')app.route();
app.account={get d(){return ac?.d},get both(){return all2.map(a=>a.d)},get error(){return error},get mine(){return mine}};
